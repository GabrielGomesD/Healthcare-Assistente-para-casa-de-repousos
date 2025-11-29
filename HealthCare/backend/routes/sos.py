from flask import Blueprint, jsonify, request

from ..db import execute_write, fetch_one, now_ts, safe_int

sos_bp = Blueprint("sos", __name__, url_prefix="/api/sos")


@sos_bp.post("")
def register_sos():
    # Registra um alerta SOS para um paciente e marca se ele saiu da clinica.
    data = request.get_json(silent=True) or {}
    patient_id = safe_int(data.get("patient_id"))
    message = (data.get("message") or "").strip()
    left_facility = 1 if data.get("left_facility") else 0
    if not patient_id or not fetch_one("SELECT id FROM patients WHERE id = ?", (patient_id,)):
        return jsonify({"error": "paciente inexistente"}), 404
    if not message:
        return jsonify({"error": "mensagem vazia"}), 400
    execute_write(
        "INSERT INTO sos_logs (patient_id, message, left_facility, created_at) VALUES (?, ?, ?, ?)",
        (patient_id, message, left_facility, now_ts()),
    )
    if left_facility:
        execute_write("UPDATE patients SET out_of_facility = 1 WHERE id = ?", (patient_id,))
    return jsonify({"status": "registrado"})
