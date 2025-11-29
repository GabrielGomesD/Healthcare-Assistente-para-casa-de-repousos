import csv
import os
import sqlite3
import time
from typing import Any, Dict, List, Optional, Sequence, Tuple

from .config import (
    CALENDAR_CSV,
    DATA_DIR,
    DB_PATH,
    HR_CSV,
    MEDS_CSV,
    PATIENTS_CSV,
)


# Retorna a data e hora atuais no formato YYYY-MM-DD HH:MM:SS.
def now_ts() -> str:
    return time.strftime("%Y-%m-%d %H:%M:%S")


# Converte com seguranca para int ou devolve None se nao der.
def safe_int(value: Any) -> Optional[int]:
    try:
        if value in (None, ""):
            return None
        return int(value)
    except (TypeError, ValueError):
        return None


# Confere se o numero de quarto e vazio ou um inteiro nao negativo.
def room_is_valid(room_val: Any) -> bool:
    if room_val in (None, ""):
        return True
    try:
        return int(room_val) >= 0
    except Exception:
        return True


# Carrega linhas de um CSV para lista de dicionarios (ou lista vazia em erro).
def load_csv_rows(path: str) -> List[Dict[str, Any]]:
    if not os.path.exists(path):
        return []
    try:
        with open(path, newline="", encoding="utf-8") as handle:
            reader = csv.DictReader(handle)
            return [row for row in reader]
    except Exception:
        return []


# Abre uma conexao SQLite com foreign keys ligadas.
def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


# Roda um SELECT e devolve todas as linhas como dict.
def fetch_all(query: str, params: Sequence[Any] = ()) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        cur = conn.execute(query, params)
        return [dict(row) for row in cur.fetchall()]


# Roda um SELECT e devolve apenas a primeira linha ou None.
def fetch_one(query: str, params: Sequence[Any] = ()) -> Optional[Dict[str, Any]]:
    rows = fetch_all(query, params)
    return rows[0] if rows else None


# Executa um INSERT e retorna o id criado.
def insert_and_get_id(query: str, params: Sequence[Any]) -> int:
    with get_conn() as conn:
        cur = conn.execute(query, params)
        conn.commit()
        return cur.lastrowid


# Executa UPDATE/DELETE e devolve quantas linhas foram afetadas.
def execute_write(query: str, params: Sequence[Any] = ()) -> int:
    with get_conn() as conn:
        cur = conn.execute(query, params)
        conn.commit()
        return cur.rowcount


# Busca algumas linhas e a contagem total de uma tabela.
def fetch_preview(table: str, limit: int) -> Tuple[List[Dict[str, Any]], int]:
    rows = fetch_all(f"SELECT * FROM {table} ORDER BY id DESC LIMIT ?", (limit,))
    total_row = fetch_one(f"SELECT COUNT(*) AS total FROM {table}")
    return rows, (total_row["total"] if total_row else 0)


# Cria tabelas se nao existirem e popula dados iniciais.
def init_db() -> None:
    schema = """
    CREATE TABLE IF NOT EXISTS patients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        age INTEGER,
        room TEXT,
        notes TEXT,
        email TEXT,
        phone TEXT,
        race TEXT,
        diseases TEXT,
        out_of_facility INTEGER DEFAULT 0,
        created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS medications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        dosage TEXT,
        form TEXT,
        notes TEXT,
        created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS calendar (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER,
        medication_id INTEGER,
        date TEXT,
        time TEXT,
        notes TEXT,
        created_at TEXT,
        FOREIGN KEY(patient_id) REFERENCES patients(id) ON DELETE CASCADE,
        FOREIGN KEY(medication_id) REFERENCES medications(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS heartrates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER,
        date TEXT,
        bpm INTEGER,
        time TEXT,
        notes TEXT,
        created_at TEXT,
        FOREIGN KEY(patient_id) REFERENCES patients(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS sos_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER,
        message TEXT,
        left_facility INTEGER DEFAULT 0,
        created_at TEXT,
        FOREIGN KEY(patient_id) REFERENCES patients(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS collaborators (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        age INTEGER,
        cpf TEXT,
        email TEXT,
        phone TEXT,
        emergency TEXT,
        birth TEXT,
        address TEXT,
        created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS collaborator_patients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        collaborator_id INTEGER,
        patient_id INTEGER,
        created_at TEXT,
        FOREIGN KEY(collaborator_id) REFERENCES collaborators(id) ON DELETE CASCADE,
        FOREIGN KEY(patient_id) REFERENCES patients(id) ON DELETE CASCADE
    );
    """
    with get_conn() as conn:
        conn.executescript(schema)
        _ensure_column(conn, "patients", "email", "TEXT")
        _ensure_column(conn, "patients", "out_of_facility", "INTEGER DEFAULT 0")
        _ensure_column(conn, "heartrates", "time", "TEXT")
        _ensure_column(conn, "sos_logs", "left_facility", "INTEGER DEFAULT 0")
    seed_from_existing_csv()
    seed_collaborators()


# Adiciona coluna se ela ainda nao existir na tabela.
def _ensure_column(conn: sqlite3.Connection, table: str, column: str, col_type: str) -> None:
    cursor = conn.execute(f"PRAGMA table_info({table})")
    columns = [row[1] for row in cursor.fetchall()]
    if column not in columns:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_type}")
        conn.commit()


# Importa dados dos CSVs iniciais caso o banco esteja vazio.
def seed_from_existing_csv() -> None:
    with get_conn() as conn:
        cursor = conn.execute("SELECT COUNT(*) AS c FROM patients")
        if cursor.fetchone()["c"] == 0:
            for row in load_csv_rows(PATIENTS_CSV):
                conn.execute(
                    """
                    INSERT INTO patients (id, name, age, room, notes, email, phone, race, diseases, out_of_facility, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        safe_int(row.get("id")),
                        row.get("name", ""),
                        safe_int(row.get("age")),
                        row.get("room", ""),
                        row.get("notes", ""),
                        row.get("email", ""),
                        row.get("phone", ""),
                        row.get("race", ""),
                        row.get("diseases", ""),
                        safe_int(row.get("out_of_facility")) or 0,
                        row.get("created_at") or now_ts(),
                    ),
                )

        cursor = conn.execute("SELECT COUNT(*) AS c FROM medications")
        if cursor.fetchone()["c"] == 0:
            for row in load_csv_rows(MEDS_CSV):
                conn.execute(
                    """
                    INSERT INTO medications (id, name, dosage, form, notes, created_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        safe_int(row.get("id")),
                        row.get("name", ""),
                        row.get("dosage", ""),
                        row.get("form", ""),
                        row.get("notes", ""),
                        row.get("created_at") or now_ts(),
                    ),
                )

        cursor = conn.execute("SELECT COUNT(*) AS c FROM calendar")
        if cursor.fetchone()["c"] == 0:
            for row in load_csv_rows(CALENDAR_CSV):
                conn.execute(
                    """
                    INSERT INTO calendar (id, patient_id, medication_id, date, time, notes, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        safe_int(row.get("id")),
                        safe_int(row.get("patient_id")),
                        safe_int(row.get("medication_id")),
                        row.get("date", ""),
                        row.get("time", ""),
                        row.get("notes", ""),
                        row.get("created_at") or now_ts(),
                    ),
                )

        cursor = conn.execute("SELECT COUNT(*) AS c FROM heartrates")
        if cursor.fetchone()["c"] == 0:
            for row in load_csv_rows(HR_CSV):
                conn.execute(
                    """
                    INSERT INTO heartrates (id, patient_id, date, bpm, time, notes, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        safe_int(row.get("id")),
                        safe_int(row.get("patient_id")),
                        row.get("date", ""),
                        safe_int(row.get("bpm")),
                        row.get("time", ""),
                        row.get("notes", ""),
                        row.get("created_at") or now_ts(),
                    ),
                )
        conn.commit()


# Cria colaboradores e associa com pacientes se nao houver dados.
def seed_collaborators() -> None:
    with get_conn() as conn:
        cur = conn.execute("SELECT COUNT(*) AS c FROM collaborators")
        if cur.fetchone()["c"] > 0:
            return
        patients = [row["id"] for row in conn.execute("SELECT id FROM patients ORDER BY id").fetchall()]
        if not patients:
            return
        collaborators = []
        for i in range(10):
            collaborators.append(
                (
                    f"Colaborador {i+1}",
                    28 + i,
                    f"000.111.222-{i:02d}",
                    f"colab{i+1}@exemplo.com",
                    f"1199000{i:04d}",
                    f"1198000{i:04d}",
                    "",
                    f"Endereco {i+1}",
                    now_ts(),
                )
            )
        for data in collaborators:
            cid = insert_and_get_id(
                """
                INSERT INTO collaborators (name, age, cpf, email, phone, emergency, birth, address, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                data,
            )
        # atribuir 3 pacientes por colaborador
        ptr = 0
        for idx in range(len(collaborators)):
            assigned = patients[ptr : ptr + 3]
            ptr += 3
            for pid in assigned:
                conn.execute(
                    "INSERT INTO collaborator_patients (collaborator_id, patient_id, created_at) VALUES (?, ?, ?)",
                    (idx + 1, pid, now_ts()),
                )
        conn.commit()
