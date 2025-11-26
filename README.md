# 🏥 Healthcare-Assistente-para-Casas-de-Repouso

Sistema inteligente para apoio à gestão de pacientes, medicações, sinais vitais e emergências.

---

## 📌 Descrição do Projeto

O **Healthcare Assistente para Casas de Repouso** é uma plataforma digital inteligente que centraliza o cuidado aos idosos, integrando gestão de pacientes, controle de medicações, monitoramento de batimentos cardíacos e geração de relatórios clínicos via IA.  
Seu objetivo é aumentar a segurança, reduzir erros e otimizar o trabalho da equipe de enfermagem e cuidadores.

---

## 🚀 Funcionalidades Principais

### 📊 **Dashboard Completo**
- Pacientes ativos  
- Eventos e doses agendadas para o dia  
- Medições de sinais vitais  
- Alertas SOS ativos  
- Medicações recentes  
- Agenda diária automatizada  

### 📅 **Calendário de Medicações**
- Agendamento de doses  
- Associação paciente + medicamento + horário  
- Visualização diária e semanal  

### 🧑‍⚕️ **Gestão de Pacientes**
- Cadastro  
- Edição  
- Exclusão  
- Organização automática e busca rápida  

### ❤️ **Módulo de Batimentos Cardíacos**
- Registro manual  
- Importação de arquivo com múltiplas medições  
- Histórico por paciência  

### 💊 **Controle de Medicações**
- Cadastro de medicamentos  
- Integração com calendário e relatórios  

### 🚨 **SOS Emergência**
- Modal de acionamento rápido  
- Envio automático por e-mail ou WhatsApp  
- Registro do evento no backend  
- Histórico para relatórios  

### 🤖 **Relatórios com Inteligência Artificial**
- Relatório clínico geral  
- Relatório focado em sinais vitais  
- Prompts totalmente configuráveis  
- Geração baseada em dados reais do sistema  

### ⚙️ **Configurações**
- Inserção da chave OpenAI  
- Personalização dos prompts utilizados nos relatórios  

---

## 🧩 Arquitetura do Sistema

### **Frontend**
- HTML5, CSS3, JavaScript puro  
- SPA (Single Page Application)  
- Roteamento interno (`app.js`)  
- Manipulação dinâmica do DOM  
- Chat com IA integrado  

### **Backend**
- Python + Flask  
- APIs REST para todas as entidades  
- Geração de relatórios com OpenAI API  
- Armazenamento em arquivos JSON  
- `settings_store.py` com gerenciamento thread-safe  

---

## 🔧 Tecnologias Utilizadas

- **Frontend:** HTML, CSS, JavaScript  
- **Backend:** Python, Flask  
- **Armazenamento:** JSON Files  
- **IA:** OpenAI API  
- **Ferramentas de apoio:** Fetch API, LocalStorage  

---
