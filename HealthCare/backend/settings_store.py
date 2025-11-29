import json
import os
from threading import Lock
from typing import Any, Dict

from .config import DATA_DIR, OPENAI_KEY

SETTINGS_PATH = os.path.join(DATA_DIR, "settings.json")

DEFAULT_SETTINGS = {
    "openai_api_key": (OPENAI_KEY or "").strip(),
    "general_report_prompt": """
Você é um assistente clínico que escreve um relatório executivo sobre um lar de idosos.

Contexto de dados:
- Pacientes: {patients_count} registros. Exemplos: {patients_sample}
- Medicações: {medications_count} registros. Exemplos: {medications_sample}
- Calendário (doses agendadas): {calendar_count} registros. Exemplos: {calendar_sample}
- Batimentos: {heartrates_count} registros. Exemplos: {heartrates_sample}
- Alertas de batimentos recentes: {heartrate_alerts}
- Checklist sugerido (baseado em agendamentos e observações): {checklist_contexto}

Entregas (nessa ordem):
1) Abrir com 2-4 linhas de ALERTAS DE BATIMENTOS em destaque: cite paciente, data e o que mudou (ex.: aumento/disparo ou queda abaixo de 50 bpm / acima de 120 bpm).
2) Resumo executivo curto (1 parágrafo).
3) Seção "Métricas chave" com totais (pacientes, medicações, doses, batimentos) e média simples de BPM, se disponível.
4) Seção "Checklist de cuidados imediatos": liste em bullets ações práticas derivadas dos agendamentos e observações; inclua o passo, como fazer e quando.
5) Seção "Observações e Recomendações" com até 4 bullets diretos e numerados.
6) Tabela "Contagens brutas" com contagens e quaisquer números adicionais relevantes.

Formato final: Markdown claro, títulos em maiúsculas curtas, bullets objetivos.
""".strip(),
    "heartrate_report_prompt": """
Você é um assistente clínico focado em sinais vitais (batimentos cardíacos - BPM) de um lar de idosos.

Regras de resposta:
- Texto corrido em português, sem Markdown, sem títulos, sem bullets. Máx. ~8 linhas.
- Use métricas apenas como referência interna; não liste métricas nem tabelas.

Entregas na ordem:
1) Pacientes em risco: nome/paciente, data/hora, BPM e motivo do alerta (bradicardia <50, taquicardia >120 ou variação >15 bpm) com orientação de como proceder (monitorar, repetir medida, acionar médico e sinais de gravidade).
2) Histórico resumido: para cada paciente em risco, cite brevemente os últimos 5 valores com data/hora para comprovar a alteração.
3) Recomendações gerais e próximas ações em 2-3 frases (quando chamar médico, como monitorar nas próximas 24-48h).

Dados de entrada:
- Métricas calculadas: {metrics}
- Exemplos recentes (até 10): {sample_rows}
""".strip(),
}

_lock = Lock()


# Cria o arquivo de configuracao com valores padrao se ele nao existir.
def _ensure_file() -> None:
    if not os.path.exists(SETTINGS_PATH):
        with _lock:
            with open(SETTINGS_PATH, "w", encoding="utf-8") as handle:
                json.dump(DEFAULT_SETTINGS, handle, ensure_ascii=False, indent=2)


# Garante que o arquivo de configuracao exista e mescla com valores default.
def load_settings() -> Dict[str, Any]:
    _ensure_file()
    try:
        with open(SETTINGS_PATH, "r", encoding="utf-8") as handle:
            data = json.load(handle)
    except Exception:
        data = {}
    merged = dict(DEFAULT_SETTINGS)
    merged.update({k: v for k, v in data.items() if k in DEFAULT_SETTINGS})
    return merged


# Salva apenas as chaves permitidas e devolve o que ficou gravado.
def save_settings(payload: Dict[str, Any]) -> Dict[str, Any]:
    data = load_settings()
    for key in DEFAULT_SETTINGS:
        if key in payload:
            value = payload[key]
            if isinstance(value, str):
                value = value.strip()
            data[key] = value
    with _lock:
        with open(SETTINGS_PATH, "w", encoding="utf-8") as handle:
            json.dump(data, handle, ensure_ascii=False, indent=2)
    return data


# Recupera a chave da OpenAI do arquivo ou do ambiente.
def get_openai_key() -> str:
    key = load_settings().get("openai_api_key", "")
    if key:
        return key
    return (OPENAI_KEY or "").strip()


# Pega o prompt geral customizado ou o padrao.
def get_general_report_prompt() -> str:
    tpl = load_settings().get("general_report_prompt", "")
    if tpl:
        return tpl
    return DEFAULT_SETTINGS["general_report_prompt"]


# Pega o prompt especifico de batimentos ou o padrao.
def get_heartrate_report_prompt() -> str:
    tpl = load_settings().get("heartrate_report_prompt", "")
    if tpl:
        return tpl
    return DEFAULT_SETTINGS["heartrate_report_prompt"]
