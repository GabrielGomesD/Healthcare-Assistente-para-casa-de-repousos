import requests
from flask import Blueprint, jsonify, request

from ..config import OPENAI_KEY
from ..db import fetch_all
from ..settings_store import get_openai_key

chat_bp = Blueprint("chat", __name__, url_prefix="/api/chat")
OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions"

SYSTEM_PROMPT = (
    "Voce e um assistente clinico para enfermagem e medicina, baseado em boas praticas. "
    "Seja muito conciso (ate 5 linhas), sem formatacao Markdown, sem bullets, sem ** ou #. "
    "Responda em portugues direto, cite cuidados, monitoramento e quando acionar médico. "
    "Nao invente medicamentos; sempre recomende confirmar prescricao e sinais vitais."
)


def _chat_completion(api_key: str, user_prompt: str) -> str:
    # Chama a API da OpenAI com prompt enriquecido e devolve o texto.
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    payload = {
        "model": "gpt-4o-mini",
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.2,
        "max_tokens": 320,
    }
    resp = requests.post(OPENAI_CHAT_URL, headers=headers, json=payload, timeout=40)
    resp.raise_for_status()
    data = resp.json()
    choices = data.get("choices") or []
    if choices and isinstance(choices[0], dict):
        content = choices[0].get("message", {}).get("content")
        if content:
            return content
    return "Nao foi possivel gerar resposta agora."


@chat_bp.post("")
def chat():
    # Recebe a pergunta, injeta contexto dos pacientes e retorna a resposta da IA.
    api_key = get_openai_key() or OPENAI_KEY
    if not api_key:
        return jsonify({"error": "OPENAI_API_KEY nao configurada"}), 500
    payload = request.get_json(silent=True) or {}
    message = (payload.get("message") or "").strip()
    if not message:
        return jsonify({"error": "mensagem vazia"}), 400
    patients = fetch_all("SELECT id, name, room, diseases, notes, out_of_facility FROM patients ORDER BY name LIMIT 30")
    sos_logs = fetch_all(
        """
        SELECT sl.patient_id, sl.message, sl.left_facility, sl.created_at, p.name
        FROM sos_logs sl
        LEFT JOIN patients p ON p.id = sl.patient_id
        ORDER BY sl.id DESC
        """
    )
    # Monta o ultimo SOS por paciente para saber o estado mais recente.
    last_sos: dict[int, dict[str, str]] = {}
    for log in sos_logs:
        pid = log.get("patient_id")
        if pid is None or pid in last_sos:
            continue
        last_sos[pid] = {
            "message": log.get("message", ""),
            "left": bool(log.get("left_facility")),
            "at": log.get("created_at", ""),
        }

    patient_parts = []
    for p in patients:
        out_flag = bool(p.get("out_of_facility"))
        location = "fora da clinica (hospital)" if out_flag else f"quarto {p.get('room')}"
        sos_info = last_sos.get(p.get("id")) or {}
        sos_txt = ""
        if sos_info:
            status_txt = "levado" if sos_info.get("left") else "retornou"
            sos_txt = f", ultimo SOS: {sos_info.get('message','')} ({status_txt} em {sos_info.get('at','')})"
        patient_parts.append(
            f"{p.get('name','Paciente')} (id {p.get('id')}, local: {location}, doencas: {p.get('diseases','-')}, notas: {p.get('notes','-')}{sos_txt})"
        )
    patient_context = "; ".join(patient_parts)

    sos_parts = []
    for log in sos_logs[:20]:
        went_out = bool(log.get("left_facility"))
        sos_parts.append(
            f"SOS {log.get('created_at','')}: {log.get('name') or log.get('patient_id')} - {log.get('message','')}; levado: {went_out}"
        )
    sos_context = "; ".join(sos_parts)

    enriched_prompt = (
        "Use as informacoes abaixo para responder, sempre mencionando o que aconteceu com o paciente no SOS mais recente. "
        "Se o paciente estiver marcado como fora da clinica, nao diga que ele esta no quarto: informe que esta fora/hospital e cite o ultimo SOS. "
        "Fale o que aconteceu com o paciente se houver SOS registrado e se retornou.\n"
        f"Pacientes: {patient_context or 'nenhum cadastrado.'}\n"
        f"SOS recentes: {sos_context or 'nenhum SOS registrado.'}\n"
        f"Pergunta: {message}"
    )
    try:
        reply = _chat_completion(api_key, enriched_prompt)
        return jsonify({"reply": reply})
    except requests.RequestException as exc:
        return jsonify({"error": "falha na API", "detail": str(exc)}), 502
