import csv
import io
import os

from flask import Blueprint, jsonify, send_file

from ..config import DATA_DIR
from ..db import fetch_all

downloads_bp = Blueprint("downloads", __name__)


@downloads_bp.route("/download/<string:name>")
def download_csv(name: str):
    # Monta CSV em memoria para baixar tabelas principais.
    mapping = {
        "patients": ("patients", ["id", "name", "age", "room", "notes", "email", "phone", "race", "diseases", "created_at"]),
        "medications": ("medications", ["id", "name", "dosage", "form", "notes", "created_at"]),
        "calendar": ("calendar", ["id", "patient_id", "medication_id", "date", "time", "notes", "created_at"]),
        "heartrates": ("heartrates", ["id", "patient_id", "date", "time", "bpm", "notes", "created_at"]),
    }
    if name not in mapping:
        return jsonify({"error": "invalido"}), 400
    table, headers = mapping[name]
    rows = fetch_all(f"SELECT {', '.join(headers)} FROM {table} ORDER BY id")
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(headers)
    for row in rows:
        writer.writerow([row.get(col, "") for col in headers])
    mem = io.BytesIO(output.getvalue().encode("utf-8"))
    mem.seek(0)
    return send_file(mem, as_attachment=True, download_name=f"{name}.csv", mimetype="text/csv")


@downloads_bp.route("/download_report/<path:filename>")
def download_report(filename: str):
    # Envia arquivos de relatorio gerados pela IA.
    path = os.path.join(DATA_DIR, filename)
    if not os.path.exists(path):
        return jsonify({"error": "nao encontrado"}), 404
    return send_file(path, as_attachment=True, download_name=filename)
