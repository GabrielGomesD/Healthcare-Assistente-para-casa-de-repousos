from flask import Blueprint, jsonify, request

from ..db import (
    execute_write,
    fetch_all,
    fetch_one,
    insert_and_get_id,
    now_ts,
    room_is_valid,
    safe_int,
)
from ..db import execute_write as log_write  # reuse for sos log

patients_bp = Blueprint("patients", __name__, url_prefix="/api/patients")


@patients_bp.get("")
def list_patients():
    # Retorna todos os pacientes ordenados por id.
    rows = fetch_all("SELECT * FROM patients ORDER BY id")
    return jsonify(rows)


@patients_bp.post("")
def create_patient():
    # Cria um novo paciente com validacao basica.
    data = request.get_json(silent=True) or {}
    if not room_is_valid(data.get("room", "")):
        return jsonify({"error": "o quarto precisa ser um numero nao negativo"}), 400
    age_val = safe_int(data.get("age"))
    pid = insert_and_get_id(
        """
        INSERT INTO patients (name, age, room, notes, email, phone, race, diseases, out_of_facility, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            data.get("name", ""),
            age_val,
            data.get("room", ""),
            data.get("notes", ""),
            data.get("email", ""),
            data.get("phone", ""),
            data.get("race", ""),
            data.get("diseases", ""),
            0,
            now_ts(),
        ),
    )
    return jsonify({"status": "criado", "id": pid}), 201


@patients_bp.route("/<int:pid>", methods=["GET", "PUT", "DELETE"])
def patient_detail(pid: int):
    # Lida com leitura, atualizacao ou exclusao de um paciente.
    if request.method == "GET":
        row = fetch_one("SELECT * FROM patients WHERE id = ?", (pid,))
        if not row:
            return jsonify({"error": "nao encontrado"}), 404
        return jsonify(row)

    if request.method == "PUT":
        data = request.get_json(silent=True) or {}
        if not room_is_valid(data.get("room", "")):
            return jsonify({"error": "o quarto precisa ser um numero nao negativo"}), 400
        if not fetch_one("SELECT id FROM patients WHERE id = ?", (pid,)):
            return jsonify({"error": "nao encontrado"}), 404
        execute_write(
            """
            UPDATE patients
            SET name = ?, age = ?, room = ?, notes = ?, email = ?, phone = ?, race = ?, diseases = ?
            WHERE id = ?
            """,
            (
                data.get("name", ""),
                safe_int(data.get("age")),
                data.get("room", ""),
                data.get("notes", ""),
                data.get("email", ""),
                data.get("phone", ""),
                data.get("race", ""),
                data.get("diseases", ""),
                pid,
            ),
        )
        return jsonify({"status": "atualizado"})

    if not fetch_one("SELECT id FROM patients WHERE id = ?", (pid,)):
        return jsonify({"error": "nao encontrado"}), 404
    execute_write("DELETE FROM patients WHERE id = ?", (pid,))
    return jsonify({"status": "removido"})


@patients_bp.post("/<int:pid>/return")
def mark_patient_return(pid: int):
    # Marca retorno do paciente apos um SOS e registra o evento.
    if not fetch_one("SELECT id FROM patients WHERE id = ?", (pid,)):
        return jsonify({"error": "nao encontrado"}), 404
    execute_write("UPDATE patients SET out_of_facility = 0 WHERE id = ?", (pid,))
    log_write(
        "INSERT INTO sos_logs (patient_id, message, left_facility, created_at) VALUES (?, ?, ?, ?)",
        (pid, "Retorno confirmado a clinica", 0, now_ts()),
    )
    return jsonify({"status": "retornou"})
