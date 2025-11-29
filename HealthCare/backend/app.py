import sys
from pathlib import Path

from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv
load_dotenv()


BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent

if not __package__:
    if str(PROJECT_ROOT) not in sys.path:
        sys.path.insert(0, str(PROJECT_ROOT))
    from backend.config import STATIC_DIR, TEMPLATES_DIR  # type: ignore
    from backend.db import init_db  # type: ignore
    from backend.routes import register_blueprints  # type: ignore
else:
    from .config import STATIC_DIR, TEMPLATES_DIR
    from .db import init_db
    from .routes import register_blueprints


# Monta a aplicacao Flask, ativa CORS e registra todas as rotas.
def create_app() -> Flask:
    app = Flask(__name__, template_folder=TEMPLATES_DIR, static_folder=STATIC_DIR)
    CORS(app)
    register_blueprints(app)
    return app


init_db()
app = create_app()


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
