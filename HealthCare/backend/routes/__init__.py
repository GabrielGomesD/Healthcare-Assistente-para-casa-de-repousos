from flask import Flask

from .calendar import calendar_bp
from .downloads import downloads_bp
from .heartrates import heartrates_bp
from .medications import meds_bp
from .patients import patients_bp
from .reports import reports_bp
from .chat import chat_bp
from .sos import sos_bp
from .settings import settings_bp
from .spa import spa_bp
from .collaborators import collabs_bp
from .tasks import tasks_bp


# Adiciona todos os blueprints na aplicacao Flask.
def register_blueprints(app: Flask) -> None:
    app.register_blueprint(patients_bp)
    app.register_blueprint(meds_bp)
    app.register_blueprint(calendar_bp)
    app.register_blueprint(heartrates_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(chat_bp)
    app.register_blueprint(sos_bp)
    app.register_blueprint(downloads_bp)
    app.register_blueprint(settings_bp)
    app.register_blueprint(collabs_bp)
    app.register_blueprint(tasks_bp)
    app.register_blueprint(spa_bp)
