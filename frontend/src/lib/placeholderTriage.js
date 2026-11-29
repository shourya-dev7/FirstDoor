/**
 * PLACEHOLDER TRIAGE RULES — STRUCTURAL AND CLINICAL FALLBACK.
 *
 * Provides deterministic client-side triage and safety gating.
 *
 * Two properties must survive:
 *   1. FirstDoor does not diagnose and never names a medication.
 *   2. The red-flag check runs first and nothing downstream can override it.
 */

export const DURATION_OPTIONS = [
  { id: "under-24h", label: "Less than 24 hours", score: 1 },
  { id: "1-3-days", label: "One to three days", score: 2 },
  { id: "4d-2w", label: "Four days to two weeks", score: 3 },
  { id: "over-2w", label: "More than two weeks", score: 4 },
];

export const SEVERITY_OPTIONS = [
  { id: "mild", label: "Mild — I can carry on as usual", score: 1 },
  { id: "moderate", label: "Moderate — it is interfering with my day", score: 3 },
  { id: "severe", label: "Severe — I cannot do my usual activities", score: 5 },
];

export const AGE_OPTIONS = [
  { id: "under-18", label: "Under 18", score: 2 },
  { id: "18-39", label: "18 to 39", score: 0 },
  { id: "40-64", label: "40 to 64", score: 1 },
  { id: "65-plus", label: "65 or older", score: 3 },
];

export const RED_FLAGS = [
  { id: "chest", label: "Chest pain or pressure lasting more than a few minutes" },
  { id: "breathing", label: "Difficulty breathing, or breathlessness at rest" },
  { id: "stroke", label: "Sudden weakness, numbness, or trouble speaking" },
  { id: "bleeding", label: "Bleeding that will not stop, or vomiting blood" },
  { id: "conscious", label: "Fainting, confusion, or unresponsiveness" },
];

export const NONE_OF_THESE = {
  id: "none",
  label: "None of these apply",
};

export const DEFAULT_HOSPITALS = [
  {
    id: "hospital_001",
    name: "Apollo Hospitals",
    city: "Chennai",
    specialties: [
      "General Medicine",
      "Cardiology",
      "Neurology",
      "Pulmonology",
      "Emergency Medicine",
    ],
    emergency_available: true,
  },
  {
    id: "hospital_002",
    name: "Fortis Malar Hospital",
    city: "Chennai",
    specialties: [
      "General Medicine",
      "Cardiology",
      "Pulmonology",
      "Emergency Medicine",
    ],
    emergency_available: true,
  },
  {
    id: "hospital_003",
    name: "Care Multispecialty Hospital",
    city: "Chennai",
    specialties: [
      "General Medicine",
      "Psychiatry",
      "Endocrinology",
      "Dermatology",
      "Emergency Medicine",
    ],
    emergency_available: true,
  },
];

const QUESTION_LABELS = {
  symptom: "What you described",
  duration: "How long it has been going on",
  severity: "How much it is affecting you",
  ageBand: "Age band",
  redFlag: "Emergency warning sign",
};

const DRIVER_TEXT_LIMIT = 100;

function forDisplay(text) {
  const clean = String(text ?? "").trim().replace(/\s+/g, " ");
  return clean.length > DRIVER_TEXT_LIMIT
    ? `${clean.slice(0, DRIVER_TEXT_LIMIT - 1)}…`
    : clean;
}

function lookup(options, id) {
  return options.find((o) => o.id === id) ?? null;
}

const KEYWORD_RED_FLAGS = [
  {
    id: "chest",
    label: "Chest pain, pressure, or tightness",
    patterns: [
      /chest\s*pain/i,
      /chest\s*pressure/i,
      /chest\s*tightness/i,
      /chest\s*discomfort/i,
      /chest\s*heaviness/i,
      /crushing\s*chest/i,
      /tight\s*chest/i,
      /elephant\s*on\s*(my\s*)?chest/i,
      /heart\s*attack/i,
      /angina/i,
      /pain\s*(in|in\s*my|spreading\s*to|radiating)\s*(chest|left\s*arm|jaw|neck)/i,
    ],
  },
  {
    id: "breathing",
    label: "Difficulty breathing or breathlessness at rest",
    patterns: [
      /difficult(y|ies)?\s*(breath|breathing)/i,
      /can't\s*breath/i,
      /cannot\s*breath/i,
      /short(ness)?\s*of\s*breath/i,
      /breathless/i,
      /struggling\s*to\s*breath/i,
      /trouble\s*breath/i,
      /fighting\s*for\s*breath/i,
      /gasping\s*for\s*air/i,
      /suffocat/i,
      /blue\s*lips/i,
      /cyanosis/i,
      /choking/i,
      /stridor/i,
    ],
  },
  {
    id: "stroke",
    label: "Sudden weakness, numbness, or trouble speaking",
    patterns: [
      /sudden\s*weakness/i,
      /sudden\s*numbness/i,
      /slurred?\s*speech/i,
      /can't\s*(speak|talk)/i,
      /cannot\s*(speak|talk)/i,
      /trouble\s*(speaking|talking)/i,
      /face\s*droop/i,
      /facial\s*droop/i,
      /arm\s*weakness/i,
      /one\s*side\s*of\s*(my\s*)?body/i,
      /stroke/i,
      /mini\s*stroke/i,
      /tia/i,
      /sudden\s*blindness/i,
      /sudden\s*vision\s*loss/i,
      /double\s*vision/i,
    ],
  },
  {
    id: "bleeding",
    label: "Severe bleeding, vomiting blood, or internal bleeding",
    patterns: [
      /vomiting\s*blood/i,
      /throwing\s*up\s*blood/i,
      /blood\s*(in\s*vomit|from\s*mouth)/i,
      /cough(ing)?\s*(up\s*)?blood/i,
      /hemoptysis/i,
      /hematemesis/i,
      /black\s*tarry\s*stool/i,
      /melena/i,
      /won't\s*stop\s*bleed/i,
      /bleed(ing)?\s*(that\s*)?(won't|will\s*not|doesn't|does\s*not)\s*stop/i,
      /heavy\s*bleed/i,
      /uncontroll\w*\s*bleed/i,
      /arterial\s*bleed/i,
      /spurting\s*blood/i,
      /hemorrhag/i,
    ],
  },
  {
    id: "conscious",
    label: "Fainting, confusion, seizure, or unresponsiveness",
    patterns: [
      /faint(ed|ing)?/i,
      /pass(ed)?\s*out/i,
      /lost\s*consciousness/i,
      /unresponsive/i,
      /confused(ly)?/i,
      /confusion/i,
      /seizure/i,
      /convuls/i,
      /blackout/i,
      /blacked\s*out/i,
      /collapsed/i,
      /comatose/i,
    ],
  },
  {
    id: "anaphylaxis",
    label: "Severe allergic reaction, tongue or throat swelling",
    patterns: [
      /anaphylax/i,
      /allergic\s*reaction.*(breath|throat|tongue|swelling)/i,
      /throat\s*swell/i,
      /throat\s*closing/i,
      /tongue\s*swell/i,
      /swollen\s*tongue/i,
      /swollen\s*throat/i,
      /epipen/i,
    ],
  },
  {
    id: "severe_headache",
    label: "Explosive thunderclap headache or stiff neck with high fever",
    patterns: [
      /thunderclap\s*headache/i,
      /worst\s*headache\s*(of\s*my\s*life|ever)/i,
      /exploding\s*headache/i,
      /stiff\s*neck.*(fever|high\s*temp)/i,
      /fever.*stiff\s*neck/i,
      /non-blanching\s*rash/i,
      /purple\s*rash.*fever/i,
    ],
  },
  {
    id: "severe_abdominal",
    label: "Severe or rigid acute abdominal pain",
    patterns: [
      /unbearable\s*(abdominal|stomach|belly)\s*pain/i,
      /severe\s*(abdominal|stomach|belly)\s*pain/i,
      /agonizing\s*(abdominal|stomach|belly)\s*pain/i,
      /rigid\s*abdomen/i,
      /board-?like\s*(abdomen|stomach)/i,
    ],
  },
  {
    id: "poisoning",
    label: "Suspected poisoning, chemical ingestion, or overdose",
    patterns: [
      /swallowed\s*poison/i,
      /drank\s*poison/i,
      /ingested\s*poison/i,
      /drug\s*overdose/i,
      /overdosed/i,
      /swallowed\s*bleach/i,
      /chemical\s*ingestion/i,
      /carbon\s*monoxide/i,
    ],
  },
  {
    id: "crisis",
    label: "Imminent self-harm or suicidal thoughts",
    patterns: [
      /want\s*to\s*kill\s*myself/i,
      /going\s*to\s*kill\s*myself/i,
      /suicide\s*plan/i,
      /want\s*to\s*end\s*my\s*life/i,
      /commit\s*suicide/i,
      /intend\s*to\s*die/i,
    ],
  },
];

function detectKeywordRedFlags(symptomText) {
  const text = String(symptomText ?? "");
  const matched = [];
  for (const item of KEYWORD_RED_FLAGS) {
    const hits = item.patterns.some((re) => re.test(text));
    if (hits) {
      const existing = RED_FLAGS.find((f) => f.id === item.id);
      const flag = existing || { id: item.id, label: item.label };
      if (!matched.some((m) => m.id === flag.id)) {
        matched.push(flag);
      }
    }
  }
  return matched;
}

const BAND_CONTENT = {
  urgent: {
    headline: "Get seen within 48 hours.",
    referrals: [
      {
        specialty: "General Medicine",
        rank: 1,
        rationale: "First point of contact for an in-person assessment within two days.",
      },
      {
        specialty: "Urgent care clinic",
        rank: 2,
        rationale: "If no general medicine appointment is available inside 48 hours.",
      },
    ],
    roadmap: [
      {
        stage: "Today",
        actions: [
          "Write down when the symptoms started and what makes them better or worse",
          "Go to an emergency department if any of the warning signs appear",
        ],
      },
      {
        stage: "Within 48 hours",
        actions: [
          "Book the appointment rather than waiting to see if it settles",
          "Bring a list of anything you are already taking",
        ],
      },
      {
        stage: "At the consultation",
        actions: [
          "Describe the timeline first, then the symptoms",
          "Ask what would need to change for you to come back sooner",
        ],
      },
    ],
  },
  soon: {
    headline: "Book an appointment this week.",
    referrals: [
      {
        specialty: "General Medicine",
        rank: 1,
        rationale: "Best placed to examine you and decide whether a specialist is needed.",
      },
      {
        specialty: "Specialist referral",
        rank: 2,
        rationale: "Routed by general medicine once you have been examined.",
      },
    ],
    roadmap: [
      {
        stage: "Now",
        actions: [
          "Keep a short daily note of the symptoms and how they change",
          "Go to an emergency department if any of the warning signs appear",
        ],
      },
      {
        stage: "This week",
        actions: [
          "Book a general medicine appointment",
          "Bring the symptom notes with you",
        ],
      },
      {
        stage: "At the consultation",
        actions: [
          "Ask whether a specialist referral is needed",
          "Ask what should prompt you to return earlier",
        ],
      },
    ],
  },
  routine: {
    headline: "This can be handled as a routine visit.",
    referrals: [
      {
        specialty: "General Medicine",
        rank: 1,
        rationale: "A routine appointment is enough unless the symptoms change.",
      },
    ],
    roadmap: [
      {
        stage: "Now",
        actions: [
          "Rest and keep an eye on whether anything changes",
          "Go to an emergency department if any of the warning signs appear",
        ],
      },
      {
        stage: "Over the next week",
        actions: [
          "Book a routine appointment if the symptoms have not settled",
          "Note anything new so you can describe it accurately",
        ],
      },
    ],
  },
};

const EMERGENCY_HEADLINE = "Go to an emergency department now.";

const URGENT_AT = 9;
const SOON_AT = 6;

export function computeTriage({ symptom, duration, severity, ageBand, redFlags = [] }) {
  const described = forDisplay(symptom);

  // 1. RED-FLAG CHECKBOX GATE
  const ticked = RED_FLAGS.filter((flag) => redFlags.includes(flag.id));
  if (ticked.length > 0) {
    return {
      risk_band: "emergency",
      headline: EMERGENCY_HEADLINE,
      drivers: [
        ...ticked.map((flag) => ({
          question_id: QUESTION_LABELS.redFlag,
          answer: flag.label,
        })),
        { question_id: QUESTION_LABELS.symptom, answer: described },
      ],
      referrals: [
        {
          specialty: "Emergency Medicine",
          rank: 1,
          rationale: "Immediate assessment and emergency stabilization required.",
        },
      ],
      roadmap: [
        {
          stage: "Immediate Emergency Actions",
          actions: [
            "Call local emergency services (112 / 911 / 102) immediately",
            "Do not drive yourself — have an ambulance or family member transport you",
            "Rest quietly and avoid exertion while waiting for emergency assistance",
          ],
        },
      ],
      hospitals: DEFAULT_HOSPITALS.filter((h) => h.emergency_available),
    };
  }

  // 2. RED-FLAG KEYWORD GATE
  const keywordMatches = detectKeywordRedFlags(symptom);
  if (keywordMatches.length > 0) {
    return {
      risk_band: "emergency",
      headline: EMERGENCY_HEADLINE,
      drivers: [
        ...keywordMatches.map((flag) => ({
          question_id: QUESTION_LABELS.redFlag,
          answer: flag.label,
        })),
        { question_id: QUESTION_LABELS.symptom, answer: described },
      ],
      referrals: [
        {
          specialty: "Emergency Medicine",
          rank: 1,
          rationale: "Immediate clinical evaluation required for red-flag presentation.",
        },
      ],
      roadmap: [
        {
          stage: "Immediate Emergency Actions",
          actions: [
            "Call local emergency services (112 / 911 / 102) immediately",
            "Do not drive yourself — have an ambulance or family member transport you",
            "Rest quietly and avoid exertion while waiting for emergency assistance",
          ],
        },
      ],
      hospitals: DEFAULT_HOSPITALS.filter((h) => h.emergency_available),
    };
  }

  // 3. SCORING PASS
  const durationOption = lookup(DURATION_OPTIONS, duration);
  const severityOption = lookup(SEVERITY_OPTIONS, severity);
  const ageOption = lookup(AGE_OPTIONS, ageBand);

  const score =
    (durationOption?.score ?? 0) +
    (severityOption?.score ?? 0) +
    (ageOption?.score ?? 0);

  let risk_band = "routine";
  if (score >= URGENT_AT) risk_band = "urgent";
  else if (score >= SOON_AT) risk_band = "soon";

  const content = BAND_CONTENT[risk_band];

  return {
    risk_band,
    headline: content.headline,
    drivers: [
      { question_id: QUESTION_LABELS.symptom, answer: described },
      { question_id: QUESTION_LABELS.duration, answer: durationOption?.label ?? "Not answered" },
      { question_id: QUESTION_LABELS.severity, answer: severityOption?.label ?? "Not answered" },
      { question_id: QUESTION_LABELS.ageBand, answer: ageOption?.label ?? "Not answered" },
      { question_id: QUESTION_LABELS.redFlag, answer: NONE_OF_THESE.label },
    ],
    referrals: content.referrals,
    roadmap: content.roadmap,
    hospitals: DEFAULT_HOSPITALS,
  };
}
