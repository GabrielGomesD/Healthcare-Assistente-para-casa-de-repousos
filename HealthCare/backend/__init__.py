# Flask app factory export for `flask --app backend`.
from .app import create_app, app

__all__ = ["create_app", "app"]
