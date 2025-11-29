from flask import Blueprint, jsonify, request

from ..db import (
    fetch_all,
    fetch_one,
    insert_and_get_id,
    now_ts,
    safe_int,
)

heartrates_bp = Blueprint("heartrates", __name__, url_prefix="/api/heartrates")


@heartrates_bp.get("")
def list_heartrates():
    # Lista batimentos opcionando filtrar por paciente.
    patient_id = safe_int(request.args.get("patient_id"))
    if patient_id:
        rows = fetch_all(
            "SELECT * FROM heartrates WHERE patient_id = ? ORDER BY date DESC, id DESC",
            (patient_id,),
        )
    else:
        rows = fetch_all("SELECT * FROM heartrates ORDER BY date DESC, id DESC")
    return jsonify(rows)


@heartrates_bp.post("")
def create_heartrate():
    # Insere uma medicao individual de batimento.
    data = request.get_json(silent=True) or {}
    patient_id = safe_int(data.get("patient_id"))
    if not patient_id or not fetch_one("SELECT id FROM patients WHERE id = ?", (patient_id,)):
        return jsonify({"error": "paciente inexistente"}), 404
    if safe_int(data.get("bpm")) is None:
        return jsonify({"error": "dados incompletos"}), 400
    date_val = data.get("date") or now_ts().split(" ")[0]
    nid = insert_and_get_id(
        """
        INSERT INTO heartrates (patient_id, date, bpm, time, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            patient_id,
            date_val,
            safe_int(data.get("bpm")),
            data.get("time", ""),
            data.get("notes", ""),
            now_ts(),
        ),
    )
    return jsonify({"status": "criado", "id": nid}), 201


@heartrates_bp.post("/import")
def import_heartrates():
    # Importa varias medicoes de batimento de uma so vez.
    payload = request.get_json(silent=True) or {}
    records = payload.get("records")
    default_patient = safe_int(payload.get("patient_id"))
    if not isinstance(records, list) or not records:
        return jsonify({"error": "nenhum registro para importar"}), 400

    inserted = 0
    for rec in records:
        patient_id = safe_int(rec.get("patient_id")) or default_patient
        date = rec.get("date")
        bpm = safe_int(rec.get("bpm"))
        notes = rec.get("notes", "")
        time_val = rec.get("time", "")
        if not patient_id or not date or bpm is None:
            continue
        if not fetch_one("SELECT id FROM patients WHERE id = ?", (patient_id,)):
            continue
        insert_and_get_id(
            """
            INSERT INTO heartrates (patient_id, date, bpm, time, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (patient_id, date, bpm, time_val, notes, now_ts()),
        )
        inserted += 1
    if inserted == 0:
        return jsonify({"error": "nenhum registro valido encontrado"}), 400
    return jsonify({"status": "importado", "registros": inserted})
