from typing import Any

EMERGENCY_SYMPTOMS = {
    # Cardiovascular
    "chest pain",
    "severe chest pain",
    "chest pressure",
    "chest tightness",
    "chest heaviness",
    "crushing chest pain",
    "heart attack",
    "pain radiating to left arm",
    "pain radiating to jaw",

    # Respiratory
    "difficulty breathing",
    "severe difficulty breathing",
    "shortness of breath",
    "severe shortness of breath",
    "cannot breathe",
    "can't breathe",
    "unable to breathe",
    "struggling to breathe",
    "gasping for air",
    "suffocating",
    "blue lips",
    "choking",
    "stridor",

    # Neurological & Stroke
    "loss of consciousness",
    "unconsciousness",
    "unconscious",
    "passed out",
    "fainted",
    "fainting",
    "blackout",
    "unresponsive",
    "seizure",
    "convulsion",
    "convulsions",
    "sudden weakness",
    "sudden numbness",
    "facial drooping",
    "face drooping",
    "slurred speech",
    "difficulty speaking",
    "unable to speak",
    "sudden confusion",
    "thunderclap headache",
    "worst headache of my life",
    "stiff neck with high fever",

    # Hemorrhage & Bleeding
    "severe bleeding",
    "heavy bleeding",
    "uncontrollable bleeding",
    "bleeding won't stop",
    "vomiting blood",
    "throwing up blood",
    "coughing up blood",
    "coughing blood",
    "black tarry stool",

    # Anaphylaxis & Severe Allergic Reaction
    "severe allergic reaction",
    "anaphylaxis",
    "swelling of throat",
    "throat closing",
    "swelling of tongue",
    "tongue swelling",

    # Acute Abdomen
    "severe abdominal pain",
    "severe stomach pain",
    "unbearable abdominal pain",
    "unbearable stomach pain",
    "rigid abdomen",
    "board-like abdomen",

    # Sepsis & Systemic
    "sepsis",
    "septic shock",

    # Toxicology / Poisoning
    "swallowed poison",
    "drug overdose",
    "accidental overdose",
    "carbon monoxide",

    # Crisis & Imminent Harm
    "want to kill myself",
    "suicide plan",
    "suicidal",
}


def normalize_answer(value: Any) -> str:
    if value is None:
        return ""

    if isinstance(value, str):
        return value.strip().lower()

    return str(value).strip().lower()


def find_emergency_symptoms(answers: dict[str, Any]) -> list[str]:
    found: list[str] = []

    for _, value in answers.items():
        if isinstance(value, list):
            for item in value:
                text = normalize_answer(item)
                for symptom in EMERGENCY_SYMPTOMS:
                    if symptom in text and symptom not in found:
                        found.append(symptom)
        else:
            text = normalize_answer(value)
            for symptom in EMERGENCY_SYMPTOMS:
                if symptom in text and symptom not in found:
                    found.append(symptom)

    return found


def evaluate_safety(answers: dict[str, Any]) -> dict[str, Any]:
    emergency_symptoms = find_emergency_symptoms(answers)

    if emergency_symptoms:
        return {
            "is_emergency": True,
            "risk_band": "emergency",
            "triggers": emergency_symptoms,
        }

    return {
        "is_emergency": False,
        "risk_band": None,
        "triggers": [],
    }
