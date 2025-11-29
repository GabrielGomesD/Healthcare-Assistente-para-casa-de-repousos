from flask import Blueprint, jsonify, request

from ..db import execute_write, fetch_all, fetch_one, insert_and_get_id, now_ts

meds_bp = Blueprint("medications", __name__, url_prefix="/api/medications")


@meds_bp.get("")
def list_medications():
    # Devolve todas as medicacoes cadastradas.
    rows = fetch_all("SELECT * FROM medications ORDER BY id")
    return jsonify(rows)


@meds_bp.post("")
def create_medication():
    # Cria uma nova medicacao com os campos basicos.
    data = request.get_json(silent=True) or {}
    mid = insert_and_get_id(
        """
        INSERT INTO medications (name, dosage, form, notes, created_at)
        VALUES (?, ?, ?, ?, ?)
        """,
        (
            data.get("name", ""),
            data.get("dosage", ""),
            data.get("form", ""),
            data.get("notes", ""),
            now_ts(),
        ),
    )
    return jsonify({"status": "criado", "id": mid}), 201


@meds_bp.route("/<int:mid>", methods=["PUT", "DELETE"])
def medication_detail(mid: int):
    # Atualiza ou remove uma medicacao existente.
    if not fetch_one("SELECT id FROM medications WHERE id = ?", (mid,)):
        return jsonify({"error": "nao encontrado"}), 404

    if request.method == "PUT":
        data = request.get_json(silent=True) or {}
        execute_write(
            """
            UPDATE medications
            SET name = ?, dosage = ?, form = ?, notes = ?
            WHERE id = ?
            """,
            (
                data.get("name", ""),
                data.get("dosage", ""),
                data.get("form", ""),
                data.get("notes", ""),
                mid,
            ),
        )
        return jsonify({"status": "atualizado"})

    execute_write("DELETE FROM medications WHERE id = ?", (mid,))
    return jsonify({"status": "removido"})
