import os
from collections import defaultdict
from typing import Any, Dict, List, Optional

import pandas as pd
import requests
from flask import Blueprint, jsonify

from ..config import DATA_DIR
from ..db import fetch_all, fetch_preview, now_ts, safe_int
from ..settings_store import get_general_report_prompt, get_heartrate_report_prompt, get_openai_key

reports_bp = Blueprint("reports", __name__, url_prefix="/api/report")
OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions"


class OpenAIRequestError(RuntimeError):
    def __init__(self, user_message: str, detail: Optional[str] = None):
        # Guarda mensagem amigavel e detalhe tecnico da chamada OpenAI.
        super().__init__(user_message)
        self.detail = detail or user_message


def _extract_choice_content(payload: Optional[Dict[str, Any]]) -> str:
    # Extrai o texto de resposta do primeiro choice retornado pela API.
    if not isinstance(payload, dict):
        return ""
    choices = payload.get("choices")
    if not isinstance(choices, list) or not choices:
        return ""
    first = choices[0]
    if isinstance(first, dict):
        message = first.get("message")
        if isinstance(message, dict):
            content = message.get("content")
            if isinstance(content, str):
                return content
        text_value = first.get("text")
        if isinstance(text_value, str):
            return text_value
    return ""


def _format_openai_error(status: int, data: Optional[Dict[str, Any]], raw_text: str) -> OpenAIRequestError:
    # Converte erros da API da OpenAI em mensagens mais claras.
    message = ""
    code = ""
    if isinstance(data, dict):
        error_block = data.get("error")
        if isinstance(error_block, dict):
            message = str(error_block.get("message") or "").strip()
            code = str(error_block.get("code") or "").strip()
    if not message:
        message = (raw_text or "").strip()
    if not message:
        message = f"HTTP {status}"

    lower = message.lower()
    if status == 401:
        user_msg = "Chave da OpenAI inválida ou sem permissão. Atualize-a nas Configurações."
    elif status == 429 and ("quota" in lower or code == "insufficient_quota"):
        user_msg = "Limite de créditos/uso da OpenAI atingido. Verifique o plano ou informe outra chave em Configurações."
    elif 500 <= status < 600:
        user_msg = "Serviço da OpenAI indisponível. Tente novamente em instantes."
    else:
        user_msg = f"OpenAI retornou erro (HTTP {status})."

    detail = message
    return OpenAIRequestError(user_msg, detail)


def _request_openai_chat_completion(
    api_key: str,
    *,
    system_prompt: str,
    user_prompt: str,
    temperature: float,
    max_tokens: int,
) -> str:
    # Faz uma chamada a API de chat da OpenAI e devolve apenas o texto.
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    payload = {
        "model": "gpt-4o-mini",
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    try:
        resp = requests.post(OPENAI_CHAT_URL, headers=headers, json=payload, timeout=60)
    except requests.RequestException as exc:
        raise OpenAIRequestError("Não foi possível conectar-se à API da OpenAI.", str(exc)) from exc

    try:
        data = resp.json()
    except ValueError:
        data = None

    if resp.status_code >= 400:
        raise _format_openai_error(resp.status_code, data, resp.text)

    content = _extract_choice_content(data)
    if not content:
        raise OpenAIRequestError("Resposta vazia da API da OpenAI.", str(data))
    return content


def _build_patient_map(rows: List[Dict[str, Any]]) -> Dict[int, Dict[str, Any]]:
    # Cria mapa de pacientes por id para acesso rapido.
    mapped: Dict[int, Dict[str, Any]] = {}
    for row in rows:
        pid = safe_int(row.get("id"))
        if pid is None:
            continue
        mapped[pid] = row
    return mapped


def _build_medication_map(rows: List[Dict[str, Any]]) -> Dict[int, Dict[str, Any]]:
    # Cria mapa de medicacoes por id para acesso rapido.
    mapped: Dict[int, Dict[str, Any]] = {}
    for row in rows:
        mid = safe_int(row.get("id"))
        if mid is None:
            continue
        mapped[mid] = row
    return mapped


# Gera texto curto com alertas de batimentos fora do padrao.
def _summarize_heartrate_alerts(
    hr_rows: List[Dict[str, Any]], patient_map: Dict[int, Dict[str, Any]], limit: int = 6
) -> str:
    grouped: Dict[int, List[Dict[str, Any]]] = defaultdict(list)
    for row in hr_rows:
        pid = safe_int(row.get("patient_id"))
        bpm_val = safe_int(row.get("bpm"))
        if pid is None or bpm_val is None:
            continue
        grouped[pid].append(row)

    highlights: List[str] = []
    for pid, entries in grouped.items():
        entries_sorted = sorted(entries, key=lambda r: ((r.get("date") or ""), (r.get("created_at") or "")))
        latest = entries_sorted[-1]
        previous = entries_sorted[-2] if len(entries_sorted) > 1 else None
        latest_bpm = safe_int(latest.get("bpm"))
        prev_bpm = safe_int(previous.get("bpm")) if previous else None
        if latest_bpm is None:
            continue

        status = ""
        if latest_bpm < 50:
            status = "queda acentuada (risco de bradicardia)"
        elif latest_bpm > 120:
            status = "pico alto (possível taquicardia)"
        elif prev_bpm is not None and abs(latest_bpm - prev_bpm) >= 15:
            status = f"variação de {abs(latest_bpm - prev_bpm)} bpm versus última medida"

        if not status:
            continue

        patient = patient_map.get(pid) or {}
        label = patient.get("name") or f"Paciente {pid}"
        date_label = latest.get("date") or latest.get("created_at") or "data não informada"
        note = latest.get("notes", "")
        highlights.append(f"- {label} ({date_label}): {latest_bpm} bpm, {status}. Nota: {note or 'sem observação registrada.'}")

    if not highlights:
        return "Nenhum alerta relevante identificado nos batimentos recentes."
    return "\n".join(highlights[:limit])


# Monta bullets do checklist a partir do calendario.
def _build_checklist_context(
    calendar_rows: List[Dict[str, Any]], patient_map: Dict[int, Dict[str, Any]], med_map: Dict[int, Dict[str, Any]], limit: int = 12
) -> str:
    if not calendar_rows:
        return "Sem agendamentos ou observações recentes."
    ordered = sorted(calendar_rows, key=lambda r: ((r.get("date") or ""), (r.get("time") or "")))
    lines: List[str] = []
    for row in ordered[:limit]:
        pid = safe_int(row.get("patient_id"))
        mid = safe_int(row.get("medication_id"))
        patient = patient_map.get(pid) or {}
        medication = med_map.get(mid) or {}
        patient_name = patient.get("name") or (f"Paciente {pid}" if pid is not None else "Paciente")
        med_name = medication.get("name") or "Medicação não informada"
        note = row.get("notes") or patient.get("notes") or "Sem observações adicionais."
        date_label = row.get("date") or "Data pendente"
        time_label = row.get("time") or "Horário não definido"
        lines.append(f"- {date_label} às {time_label}: {patient_name} -> {med_name}. Observações: {note}")
    return "\n".join(lines)


@reports_bp.post("/generate")
def generate_report():
    # Gera o relatorio geral chamando a API da OpenAI.
    api_key = get_openai_key()
    if not api_key:
        return jsonify({"error": "OPENAI_API_KEY não configurada"}), 500

    def preview(table: str, limit: int):
        return fetch_preview(table, limit)

    p_rows, p_count = preview("patients", 50)
    m_rows, m_count = preview("medications", 50)
    c_rows, c_count = preview("calendar", 120)
    h_rows, h_count = preview("heartrates", 300)

    patient_map = _build_patient_map(p_rows)
    med_map = _build_medication_map(m_rows)
    heartrate_alerts = _summarize_heartrate_alerts(h_rows, patient_map)
    checklist_contexto = _build_checklist_context(c_rows, patient_map, med_map)

    prompt_template = get_general_report_prompt()
    prompt_context = defaultdict(
        str,
        {
            "patients_count": p_count,
            "patients_sample": p_rows[:5],
            "medications_count": m_count,
            "medications_sample": m_rows[:5],
            "calendar_count": c_count,
            "calendar_sample": c_rows[:8],
            "heartrates_count": h_count,
            "heartrates_sample": h_rows[:8],
            "heartrate_alerts": heartrate_alerts,
            "checklist_contexto": checklist_contexto,
        },
    )
    prompt = prompt_template.format_map(prompt_context)

    try:
        content = _request_openai_chat_completion(
            api_key,
            system_prompt="Você é um assistente clínico organizado e direto.",
            user_prompt=prompt,
            temperature=0.2,
            max_tokens=1000,
        )
    except OpenAIRequestError as exc:
        return jsonify({"error": str(exc), "detail": exc.detail}), 502

    filename = f"report_{int(pd.Timestamp.now().timestamp())}.md"
    path = os.path.join(DATA_DIR, filename)
    with open(path, "w", encoding="utf-8") as handle:
        handle.write(content)

    return jsonify({"report": content, "download": f"/download_report/{filename}"})


@reports_bp.post("/heartrate-analysis")
def heartrate_analysis():
    # Monta relatorio especifico de batimentos via OpenAI.
    api_key = get_openai_key()
    if not api_key:
        return jsonify({"error": "OPENAI_API_KEY não configurada"}), 500

    hr_rows = fetch_all("SELECT * FROM heartrates")
    patient_rows = fetch_all("SELECT id, name FROM patients")

    hr_df = pd.DataFrame(hr_rows) if hr_rows else pd.DataFrame(columns=["id", "patient_id", "date", "bpm", "notes", "created_at"])
    patients_df = pd.DataFrame(patient_rows) if patient_rows else pd.DataFrame(columns=["id", "name"])

    metrics: Dict[str, Any] = {}
    try:
        if hr_df.empty:
            metrics = {"count": 0}
        else:
            hr_df["bpm"] = pd.to_numeric(hr_df["bpm"], errors="coerce")
            total = int(len(hr_df))
            avg_bpm = float(hr_df["bpm"].mean(skipna=True)) if not hr_df["bpm"].dropna().empty else None
            min_bpm = float(hr_df["bpm"].min(skipna=True)) if not hr_df["bpm"].dropna().empty else None
            max_bpm = float(hr_df["bpm"].max(skipna=True)) if not hr_df["bpm"].dropna().empty else None

            per_patient = hr_df.groupby("patient_id")["bpm"].agg(["mean", "count"]).reset_index().sort_values("count", ascending=False)
            per_patient["mean"] = per_patient["mean"].round(1)
            top_patients: List[Dict[str, Any]] = []
            for _, row in per_patient.head(10).iterrows():
                pid = safe_int(row["patient_id"])
                if pid is None:
                    continue
                name_match = patients_df[patients_df["id"] == pid]["name"]
                top_patients.append(
                    {
                        "patient_id": pid,
                        "name": name_match.values[0] if not name_match.empty else str(pid),
                        "avg_bpm": float(row["mean"]),
                        "records": int(row["count"]),
                    }
                )

            anomalies = []
            hr_valid = hr_df.dropna(subset=["bpm"])
            for _, r in hr_valid.iterrows():
                bpm_val = float(r["bpm"])
                if bpm_val < 50 or bpm_val > 120:
                    pid = safe_int(r.get("patient_id"))
                    pname = "desconhecido"
                    if pid is not None:
                        name_match = patients_df[patients_df["id"] == pid]["name"]
                        pname = name_match.values[0] if not name_match.empty else str(pid)
                    anomalies.append(
                        {
                            "id": int(r.get("id", -1)),
                            "patient_id": pid,
                            "patient_name": pname,
                            "date": r.get("date"),
                            "bpm": bpm_val,
                            "notes": r.get("notes", ""),
                        }
                    )

            metrics = {
                "count": total,
                "avg_bpm": round(avg_bpm, 1) if avg_bpm is not None else None,
                "min_bpm": min_bpm,
                "max_bpm": max_bpm,
                "top_patients_by_records": top_patients,
                "anomalies_count": len(anomalies),
                "anomalies_sample": anomalies[:20],
            }
    except Exception as exc:
        return jsonify({"error": "erro ao calcular metricas", "detail": str(exc)}), 500

    sample_rows = hr_df.sort_values(by="date", ascending=False).head(10).to_dict(orient="records") if not hr_df.empty else []
    prompt_template = get_heartrate_report_prompt()
    prompt_context = {
        "metrics": metrics,
        "sample_rows": sample_rows,
    }
    prompt = prompt_template.format_map(prompt_context)

    try:
        analysis_text = _request_openai_chat_completion(
            api_key,
            system_prompt="Você é um assistente clínico prestativo.",
            user_prompt=prompt,
            temperature=0.1,
            max_tokens=420,
        )
    except OpenAIRequestError as exc:
        return jsonify({"error": str(exc), "detail": exc.detail}), 502

    filename = f"heartrate_analysis_{int(pd.Timestamp.now().timestamp())}.md"
    path = os.path.join(DATA_DIR, filename)
    with open(path, "w", encoding="utf-8") as handle:
        handle.write("# Análise de Medições Cardíacas\n\n")
        handle.write(f"Gerado em: {now_ts()}\n\n")
        handle.write("## métricas (bruto)\n\n```\n")
        handle.write(str(metrics))
        handle.write("\n```\n\n## Análise (IA)\n\n")
        handle.write(analysis_text)

    return jsonify({"analysis": analysis_text, "metrics": metrics, "download": f"/download_report/{filename}"})
