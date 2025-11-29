import csv
import os
from typing import List, Dict, Any

from flask import Blueprint, jsonify, request

from ..config import TASKS_CSV, DATA_DIR
from ..db import safe_int

tasks_bp = Blueprint("tasks", __name__, url_prefix="/api/tasks")


def ensure_file():
    # Garante que o CSV de tarefas exista, criando dados iniciais.
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(TASKS_CSV):
        seed = [
            {"id": 1, "name": "Banho", "notes": "Tarefa diária de higiene"},
            {"id": 2, "name": "Caminhada", "notes": "Exercício leve"},
            {"id": 3, "name": "Fisioterapia", "notes": "Sessão orientada"},
            {"id": 4, "name": "Psicologo", "notes": "Apoio emocional"},
            {"id": 5, "name": "Refeicao", "notes": "Horário de alimentação"},
        ]
        write_tasks(seed)


def read_tasks() -> List[Dict[str, Any]]:
    # Le todas as tarefas do CSV.
    ensure_file()
    rows: List[Dict[str, Any]] = []
    with open(TASKS_CSV, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rows.append(row)
    return rows


def write_tasks(rows: List[Dict[str, Any]]):
    # Sobrescreve o CSV de tarefas com as linhas informadas.
    fieldnames = ["id", "name", "notes"]
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(TASKS_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for row in rows:
            writer.writerow({k: row.get(k, "") for k in fieldnames})


@tasks_bp.get("")
def list_tasks():
    # Retorna todas as tarefas ordenadas por nome.
    rows = read_tasks()
    rows_sorted = sorted(rows, key=lambda r: (r.get("name") or "").lower())
    return jsonify(rows_sorted)


@tasks_bp.post("")
def create_task():
    # Cria uma nova tarefa simples.
    data = request.get_json(silent=True) or {}
    if not data.get("name"):
        return jsonify({"error": "nome obrigatório"}), 400
    rows = read_tasks()
    max_id = max([safe_int(r.get("id")) or 0 for r in rows], default=0)
    new_id = max_id + 1
    data["id"] = new_id
    rows.append({"id": new_id, "name": data.get("name", ""), "notes": data.get("notes", "")})
    write_tasks(rows)
    return jsonify({"status": "criado", "id": new_id}), 201


@tasks_bp.put("/<int:tid>")
def update_task(tid: int):
    # Atualiza nome ou notas de uma tarefa existente.
    data = request.get_json(silent=True) or {}
    rows = read_tasks()
    found = False
    for row in rows:
        if safe_int(row.get("id")) == tid:
            found = True
            if "name" in data:
                row["name"] = data.get("name", "")
            if "notes" in data:
                row["notes"] = data.get("notes", "")
            break
    if not found:
        return jsonify({"error": "não encontrado"}), 404
    write_tasks(rows)
    return jsonify({"status": "atualizado"})


@tasks_bp.delete("/<int:tid>")
def delete_task(tid: int):
    # Remove uma tarefa pelo id.
    rows = read_tasks()
    new_rows = [r for r in rows if safe_int(r.get("id")) != tid]
    if len(new_rows) == len(rows):
        return jsonify({"error": "não encontrado"}), 404
    write_tasks(new_rows)
    return jsonify({"status": "removido"})
