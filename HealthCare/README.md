# HealthCare - guia rapido para iniciantes

Este projeto tem duas partes trabalhando juntas:
- **Backend (pasta `backend/`)**: servidor web feito com Flask (Python). Ele guarda os dados, cria as rotas de API e chama a IA da OpenAI quando precisa de relatorios.
- **Frontend (pasta `frontend/`)**: uma SPA (single page application) feita em HTML, CSS e JavaScript puro. Tudo roda no navegador e conversa com o backend via chamadas HTTP.

Todas as funcoes do codigo receberam comentarios curtos explicando o que fazem.

## Como rodar passo a passo
1. Instale o Python 3.10+ se ainda nao tiver.
2. Entre na pasta do projeto (`HealthCare`) e, se quiser, crie o ambiente virtual:  
   `python -m venv .venv` e ative (no Windows: `.venv\\Scripts\\activate`).
3. Instale dependencias do backend: `pip install -r requirements.txt`.
4. Crie um arquivo `.env` na raiz (ja existe um exemplo) e, se for usar IA, preencha `OPENAI_API_KEY=suachave`.
5. Rode o backend com `start_app.bat` ou `python -m flask run` a partir da pasta do projeto.
6. Acesse no navegador: http://localhost:5000

Sem chave da OpenAI o sistema funciona, mas os relatorios e o chat de IA vao avisar que falta a chave.

## O que cada arquivo importante faz
### Backend (Python/Flask)
- `backend/app.py`: cria a aplicacao Flask, habilita CORS, registra todas as rotas e inicializa o banco.
- `backend/config.py`: centraliza caminhos de pastas, localizacao do banco SQLite e leitura do `.env`.
- `backend/db.py`: conexao com SQLite, funcoes de consulta/escrita e criacao das tabelas (pacientes, medicamentos, agenda, batimentos, SOS, colaboradores). Tambem faz seed inicial a partir de CSV.
- `backend/settings_store.py`: le e salva configuracoes simples (chave da OpenAI e prompts) em `backend/data/settings.json`.
- `backend/routes/`: pasta com os blueprints (grupos de rotas):
  - `patients.py`: CRUD de pacientes e marcacao de retorno apos SOS.
  - `medications.py`: CRUD de medicamentos.
  - `calendar.py`: agenda de doses/tarefas por paciente.
  - `heartrates.py`: registros de batimentos, inclusive importacao em lote.
  - `reports.py`: gera relatorios com a IA (geral e batimentos) e salva em `backend/data`.
  - `chat.py`: chat clinico simples usando OpenAI.
  - `downloads.py`: exporta CSVs e permite baixar relatorios gerados.
  - `settings.py`: leitura e gravacao das configuracoes.
  - `sos.py`: recebe alertas SOS e marca paciente como fora da clinica se necessario.
  - `collaborators.py`: CRUD de colaboradores guardados em CSV.
  - `tasks.py`: CRUD de tarefas diárias (CSV) usadas no calendario.
  - `spa.py`: entrega o HTML base da SPA para qualquer rota do site.
- `backend/data/`: banco SQLite (`app.db`), CSVs de exemplo e relatorios gerados pela IA.

### Frontend (SPA)
- `frontend/templates/index.html`: pagina HTML base carregada pelo Flask.
- `frontend/static/css/styles.css`: estilos do site (tema claro/escuro, cards, tabelas).
- `frontend/static/js/app.js`: ponto de entrada da SPA. Define rotas de tela, controla o modal SOS e o chat.
- `frontend/static/js/lib/`: helpers de DOM (`dom.js`), eventos (`events.js`) e chamadas HTTP (`api.js`).
- `frontend/static/js/views/`: cada arquivo e uma tela:
  - `dashboard.js`: estatisticas, agenda do dia, ultimos batimentos e escala de cuidadores.
  - `patients.js`: cadastro, listagem e edicao de pacientes.
  - `medications.js`: cadastro de medicacoes e adicao rapida de tarefas ao calendario.
  - `calendar.js`: visualizacao mensal com criacao de eventos/doses.
  - `heartrates.js`: registro de batimentos, importacao de arquivos e relatorio de IA.
  - `reports.js`: botoes para gerar relatorios de IA.
  - `settings.js`: configuracoes de IA, colaboradores e tema.

## Fluxo resumido de uso
1. Cadastre pacientes em Pacientes.
2. Cadastre medicacoes e crie tarefas/agenda em Medicacoes ou Calendario.
3. Registre batimentos em Batimentos (pode importar CSV/JSON).
4. Gere relatorios em Relatorios (precisa da chave OpenAI).
5. Ajuste prompts/tema/colaboradores em Configuracoes.
6. Use o botao SOS para registrar alertas rapidos e abrir e-mail/WhatsApp.

## Observacoes rapidas
- Os dados principais ficam no SQLite (`backend/data/app.db`). CSVs sao usados como semente inicial e para exportar/importar listas simples.
- O front comunica com o back por endpoints `/api/...` ja prontos (comentados nos arquivos).
- Se algo travar por cache do navegador, faca um hard refresh (Ctrl+F5).
