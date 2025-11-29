from flask import Blueprint, jsonify, request

from ..settings_store import load_settings, save_settings

settings_bp = Blueprint("settings", __name__, url_prefix="/api/settings")


@settings_bp.get("")
def get_settings():
    # Devolve as configuracoes salvas (ou defaults).
    data = load_settings()
    return jsonify(data)


@settings_bp.post("")
def update_settings():
    # Atualiza apenas os campos permitidos das configuracoes.
    payload = request.get_json(silent=True) or {}
    allowed = {}
    if "openai_api_key" in payload:
        allowed["openai_api_key"] = str(payload.get("openai_api_key") or "")
    if "general_report_prompt" in payload:
        allowed["general_report_prompt"] = str(payload.get("general_report_prompt") or "")
    if "heartrate_report_prompt" in payload:
        allowed["heartrate_report_prompt"] = str(payload.get("heartrate_report_prompt") or "")
    result = save_settings(allowed)
    return jsonify({"status": "saved", "settings": result})
