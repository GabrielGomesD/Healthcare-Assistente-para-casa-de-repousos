from flask import Blueprint, render_template

spa_bp = Blueprint("spa", __name__)


@spa_bp.route("/", defaults={"path": ""})
@spa_bp.route("/<path:path>")
def index(path):
    # Entrega o HTML base da SPA para qualquer rota.
    return render_template("index.html")
