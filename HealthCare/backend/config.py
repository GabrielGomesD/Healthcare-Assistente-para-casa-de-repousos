import os
from dotenv import load_dotenv

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BACKEND_DIR)
FRONTEND_DIR = os.path.join(PROJECT_ROOT, "frontend")
TEMPLATES_DIR = os.path.join(FRONTEND_DIR, "templates")
STATIC_DIR = os.path.join(FRONTEND_DIR, "static")
DATA_DIR = os.path.join(BACKEND_DIR, "data")
DB_PATH = os.path.join(DATA_DIR, "app.db")

PATIENTS_CSV = os.path.join(DATA_DIR, "patients.csv")
MEDS_CSV = os.path.join(DATA_DIR, "medications.csv")
CALENDAR_CSV = os.path.join(DATA_DIR, "calendar.csv")
HR_CSV = os.path.join(DATA_DIR, "heartrates.csv")
COLLAB_CSV = os.path.join(DATA_DIR, "collaborators.csv")
TASKS_CSV = os.path.join(DATA_DIR, "tasks.csv")

load_dotenv(os.path.join(PROJECT_ROOT, ".env"))
# Accept both the new OPENAI_API_KEY and the legacy OPENAI_KEY env names.
OPENAI_KEY = os.getenv("OPENAI_API_KEY") or os.getenv("OPENAI_KEY")

os.makedirs(DATA_DIR, exist_ok=True)
