import os

from google import genai
from dotenv import load_dotenv


# =========================================================
# LOAD ENVIRONMENT VARIABLES
# =========================================================

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV_FILE = os.path.join(BASE_DIR, ".env")

load_dotenv(ENV_FILE)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

# =========================================================
# GEMINI CLIENT (OPTIONAL / GRACEFUL FALLBACK)
# =========================================================

client = None
if GEMINI_API_KEY:
    try:
        client = genai.Client(
            api_key=GEMINI_API_KEY
        )
    except Exception as exc:
        print(f"Notice: Could not initialize Gemini client: {exc}")
else:
    print("Notice: GEMINI_API_KEY not set. Operating with deterministic clinical decision-support rules.")


# =========================================================
# GEMINI MEDICAL EXPLANATION
# =========================================================

def generate_medical_explanation(
    age,
    symptoms,
    severity,
    duration,
    medical_history,
    risk_level,
    risk_score,
    specialty,
    possible_conditions,
    recommended_tests,
):
    if not client:
        conditions_str = ", ".join(possible_conditions) if possible_conditions else "No specific condition identified"
        tests_str = ", ".join(recommended_tests) if recommended_tests else "Standard physical examination"
        return (
            f"Based on the reported presentation ({', '.join(symptoms) if isinstance(symptoms, list) else symptoms}) "
            f"with severity level {severity}/10 over {duration}, this assessment indicates a {risk_level} risk band. "
            f"The primary specialist pathway is {specialty}. Considerations for clinician discussion include: {conditions_str}. "
            f"Relevant investigations that may be discussed include: {tests_str}. "
            f"This is not a medical diagnosis. Please consult a qualified healthcare professional."
        )

    prompt = f"""
You are an AI assistant supporting a prototype medical
risk-assessment application called FirstDoor.

IMPORTANT:
- Do not diagnose the patient.
- Do not claim certainty.
- Do not prescribe medication.
- Do not replace a healthcare professional.
- Base your response only on the information provided.
- Clearly state that this is a prototype assessment.

Patient information:

Age: {age}

Symptoms:
{symptoms}

Severity:
{severity}/10

Duration:
{duration}

Medical history:
{medical_history}

Prototype risk level:
{risk_level}

Prototype risk score:
{risk_score}/100

Suggested specialty:
{specialty}

Possible conditions from the knowledge base:
{possible_conditions}

Recommended tests from the knowledge base:
{recommended_tests}

Write a short, clear explanation for the user.
IMPORTANT:
- Use the patient's duration exactly as provided above.
- Do not change, reinterpret, shorten, or invent the symptom duration.
- If the duration is "2 days", describe it as "2 days", not "under 24 hours".
- Do not make assumptions about information that was not provided.
Explain:
1. What the reported symptoms may indicate in general.
2. Why the prototype assigned this risk level.
3. Why the suggested specialty may be relevant.
4. Why the listed tests may be considered by a healthcare professional.
5. When the patient should seek medical attention.

Do not introduce a new diagnosis that is not supported
by the supplied information.

End with:
"This is not a medical diagnosis. Please consult a qualified healthcare professional."
"""

    try:
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
        )

        if not response or not response.text:
            return (
                f"Assessment complete. Risk evaluated as {risk_level} with primary specialty pathway {specialty}. "
                f"Please consult a qualified healthcare professional."
            )

        return response.text.strip()

    except Exception as exc:
        print("GEMINI API ERROR:", repr(exc))
        return (
            f"Clinical assessment generated. Evaluated as {risk_level} risk with recommended specialty: {specialty}. "
            f"Please consult a qualified healthcare professional."
        )
