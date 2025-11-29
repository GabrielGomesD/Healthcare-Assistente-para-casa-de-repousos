from flask import Blueprint, jsonify, request

from ..db import (
    fetch_all,
    fetch_one,
    insert_and_get_id,
    now_ts,
    safe_int,
)

calendar_bp = Blueprint("calendar", __name__, url_prefix="/api/calendar")


@calendar_bp.get("")
def list_calendar():
    # Lista agenda juntando infos de paciente e medicacao.
    query = """
    SELECT c.*,
           p.name AS patient_name, p.room AS patient_room,
           m.name AS med_name, m.dosage AS med_dosage, m.form AS med_form, m.notes AS med_notes
    FROM calendar c
    LEFT JOIN patients p ON p.id = c.patient_id
    LEFT JOIN medications m ON m.id = c.medication_id
    ORDER BY c.date ASC, c.time ASC
    """
    rows = fetch_all(query)
    return jsonify(rows)


@calendar_bp.post("")
def create_calendar_entry():
    # Cria um novo evento de calendario para um paciente.
    data = request.get_json(silent=True) or {}
    patient_id = safe_int(data.get("patient_id"))
    med_id = safe_int(data.get("medication_id"))
    date = data.get("date")
    time_slot = data.get("time")
    if not patient_id or not date or not time_slot:
        return jsonify({"error": "dados incompletos"}), 400
    if not fetch_one("SELECT id FROM patients WHERE id = ?", (patient_id,)):
        return jsonify({"error": "paciente inexistente"}), 404
    if med_id and not fetch_one("SELECT id FROM medications WHERE id = ?", (med_id,)):
        return jsonify({"error": "medicação inexistente"}), 404
    nid = insert_and_get_id(
        """
        INSERT INTO calendar (patient_id, medication_id, date, time, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (patient_id, med_id, date, time_slot, data.get("notes", ""), now_ts()),
    )
    return jsonify({"status": "criado", "id": nid}), 201
