import csv
import os
from typing import List, Dict, Any

from flask import Blueprint, jsonify, request

from ..config import COLLAB_CSV, DATA_DIR

collabs_bp = Blueprint("collaborators", __name__, url_prefix="/api/collaborators")


def ensure_file():
    # Garante o arquivo CSV de colaboradores; cria apenas o header se faltar.
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(COLLAB_CSV):
        write_collabs([])


def read_collabs() -> List[Dict[str, Any]]:
    # Lê todos os colaboradores do CSV.
    ensure_file()
    rows: List[Dict[str, Any]] = []
    with open(COLLAB_CSV, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rows.append(row)
    return rows


def write_collabs(rows: List[Dict[str, Any]]):
    # Escreve a lista inteira de colaboradores no CSV.
    fieldnames = ["id", "name", "age", "cpf", "email", "phone", "emergency", "birth", "address", "notes"]
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(COLLAB_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for row in rows:
            writer.writerow({k: row.get(k, "") for k in fieldnames})


@collabs_bp.get("")
def list_collaborators():
    # Retorna colaboradores ordenados por nome.
    rows = read_collabs()
    rows_sorted = sorted(rows, key=lambda r: (r.get("name") or "").lower())
    return jsonify(rows_sorted)


@collabs_bp.post("")
def create_collaborator():
    # Cria um novo colaborador basico no CSV.
    data = request.get_json(silent=True) or {}
    if not data.get("name"):
        return jsonify({"error": "nome obrigatorio"}), 400
    rows = read_collabs()
    max_id = max([int(r.get("id", 0) or 0) for r in rows], default=0)
    new_id = max_id + 1
    data["id"] = new_id
    rows.append({k: data.get(k, "") for k in ["id", "name", "age", "cpf", "email", "phone", "emergency", "birth", "address", "notes"]})
    write_collabs(rows)
    return jsonify({"status": "criado", "id": new_id}), 201


@collabs_bp.put("/<int:cid>")
def update_collaborator(cid: int):
    # Atualiza os campos existentes de um colaborador.
    data = request.get_json(silent=True) or {}
    rows = read_collabs()
    found = False
    for row in rows:
        if int(row.get("id", 0) or 0) == cid:
            found = True
            for key in ["name", "age", "cpf", "email", "phone", "emergency", "birth", "address", "notes"]:
                if key in data:
                    row[key] = data.get(key, "")
            break
    if not found:
        return jsonify({"error": "nao encontrado"}), 404
    write_collabs(rows)
    return jsonify({"status": "atualizado"})


@collabs_bp.delete("/<int:cid>")
def delete_collaborator(cid: int):
    # Remove um colaborador do CSV.
    rows = read_collabs()
    new_rows = [r for r in rows if int(r.get("id", 0) or 0) != cid]
    if len(new_rows) == len(rows):
        return jsonify({"error": "nao encontrado"}), 404
    write_collabs(new_rows)
    return jsonify({"status": "removido"})
