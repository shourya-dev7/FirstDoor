/**
 * Backend transport for the physical triage path.
 * Connects the frontend to FirstDoor's clinical services:
 * - Decision Engine
 * - Clinical Risk Engine
 * - Specialty Routing Engine
 * - Hospital Referral Service
 */

import { AGE_OPTIONS, DEFAULT_HOSPITALS, NONE_OF_THESE } from "./placeholderTriage.js";

const REMOTE_BACKEND_URL = "https://firstdoor.onrender.com/api/assess";
const REMOTE_HEALTH_URL = "https://firstdoor.onrender.com/health";
const LOCAL_BACKEND_URL = "http://localhost:8000/api/assess";
const LOCAL_IP_BACKEND_URL = "http://127.0.0.1:8000/api/assess";

// Timeout for remote Render backend cold starts
const BACKEND_TIMEOUT_MS = 45000;

/**
 * Fire-and-forget ping to wake the Render backend out of its cold-start sleep.
 */
export async function warmBackend() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(REMOTE_HEALTH_URL, {
      method: "GET",
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

const API_SEVERITY = {
  mild: 3,
  moderate: 6,
  severe: 9,
};

function mapRiskLevel(riskLevel) {
  const level = String(riskLevel || "").toUpperCase();

  if (level === "EMERGENCY" || level === "CRITICAL") {
    return "emergency";
  }

  if (level === "HIGH") {
    return "urgent";
  }

  if (level === "MODERATE" || level === "MEDIUM") {
    return "soon";
  }

  return "routine";
}

function convertBackendResult(result, symptom) {
  if (!result || typeof result !== "object") {
    return null;
  }

  const risk_band = mapRiskLevel(result.risk_level || result.risk_band);

  // Only rows that add information. Urgency is already the headline, so it
  // is not repeated here, and there are no filler rows when a value is absent.
  const drivers = [];

  if (result.risk_score !== undefined && result.risk_score !== null) {
    drivers.push({
      question_id: "Risk score",
      answer: `${result.risk_score}/100`,
    });
  }

  if (Array.isArray(result.red_flags) && result.red_flags.length > 0) {
    result.red_flags.forEach((flag) => {
      drivers.push({
        question_id: "Red flag",
        answer: String(flag),
      });
    });
  }

  // 1. SPECIALTY REFERRALS (from routing_engine.py)
  let referrals = [];
  if (Array.isArray(result.referrals) && result.referrals.length > 0) {
    referrals = result.referrals.map((r, idx) => ({
      specialty: r.specialty || "General Medicine",
      rank: r.rank || idx + 1,
      rationale: r.rationale || "Suggested based on reported clinical presentation.",
    }));
  } else if (result.specialty) {
    referrals = [
      {
        specialty: result.specialty,
        rank: 1,
        rationale: "Suggested based on clinical pathway routing.",
      },
    ];
  }

  // 2. CLINICAL ROADMAP (from decision_engine.py)
  const roadmap = [];
  if (Array.isArray(result.roadmap) && result.roadmap.length > 0) {
    result.roadmap.forEach((stage) => {
      roadmap.push({
        stage: stage.stage,
        actions: Array.isArray(stage.actions)
          ? stage.actions.map(String)
          : [String(stage.actions)],
      });
    });
  }

  // result.possible_conditions is deliberately not rendered: FirstDoor answers
  // only how urgent and which specialist, and never names a condition.

  if (
    Array.isArray(result.recommended_tests) &&
    result.recommended_tests.length > 0
  ) {
    roadmap.push({
      stage: "Clinical investigations to consider",
      actions: result.recommended_tests.map(String),
    });
  }

  if (result.ai_explanation) {
    roadmap.push({
      stage: "Clinical rationale & explanation",
      actions: [String(result.ai_explanation)],
    });
  }

  // 3. HOSPITALS (from hospitals.py)
  const hospitals =
    Array.isArray(result.hospitals) && result.hospitals.length > 0
      ? result.hospitals
      : DEFAULT_HOSPITALS;

  return {
    risk_band,
    headline: result.urgency || "Your assessment has been completed.",
    drivers,
    referrals,
    roadmap,
    hospitals,
    crisis_support: null,
    symptom,
  };
}

/**
 * Combine the person's own answers (local) with the backend's drivers.
 * Local rows come first; remote rows are added unless they are exact
 * duplicates. If the backend matched a red flag, the local "None of these
 * apply" row is dropped so the two never appear side by side.
 */
export function mergeDrivers(localDrivers, remoteDrivers) {
  const local = Array.isArray(localDrivers) ? localDrivers : [];
  const remote = Array.isArray(remoteDrivers) ? remoteDrivers : [];

  const remoteHasRedFlag = remote.some((d) => d?.question_id === "Red flag");
  const keptLocal = remoteHasRedFlag
    ? local.filter((d) => d?.answer !== NONE_OF_THESE.label)
    : local;

  const isSame = (a, b) =>
    a?.question_id === b?.question_id && a?.answer === b?.answer;

  const extraRemote = remote.filter(
    (rd, i) =>
      !local.some((ld) => isSame(ld, rd)) &&
      !remote.slice(0, i).some((prev) => isSame(prev, rd))
  );

  return [...keptLocal, ...extraRemote];
}

export function isRenderableResult(value) {
  return Boolean(
    value &&
      typeof value === "object" &&
      typeof value.risk_band === "string" &&
      Array.isArray(value.drivers) &&
      Array.isArray(value.referrals) &&
      Array.isArray(value.roadmap)
  );
}

export async function fetchBackendTriage({
  symptom,
  duration,
  severity,
  ageBand,
  redFlags,
}) {
  const severityNumber = API_SEVERITY[severity];

  if (!severityNumber) return null;

  const ageLabel =
    AGE_OPTIONS.find((o) => o.id === ageBand)?.label ?? "";

  const ageMatch = ageLabel.match(/\d+/);

  const age = ageMatch
    ? Number(ageMatch[0])
    : 30;

  const payload = JSON.stringify({
    age,
    symptoms: [symptom.trim()],
    severity: severityNumber,
    duration,
    medical_history: [],
    red_flags: redFlags,
  });

  // Check if we are in local development
  const isLocalHost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1");

  const endpointsToTry = isLocalHost
    ? [LOCAL_BACKEND_URL, LOCAL_IP_BACKEND_URL]
    : [REMOTE_BACKEND_URL];

  for (const targetUrl of endpointsToTry) {
    const isLocal = targetUrl === LOCAL_BACKEND_URL || targetUrl === LOCAL_IP_BACKEND_URL;
    const timeout = isLocal ? 3000 : BACKEND_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(targetUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: payload,
      });

      clearTimeout(timer);

      if (response.ok) {
        const result = await response.json();
        const converted = convertBackendResult(result, symptom);

        if (isRenderableResult(converted)) {
          return converted;
        }
      }
    } catch (error) {
      clearTimeout(timer);
      console.warn(
        `FirstDoor: backend triage attempt failed at ${targetUrl}:`,
        error
      );
    }
  }

  return null;
}
