// Rotina principal da SPA: troca telas, lida com SOS e chat.
import { renderCalendar } from "./views/calendar.js";
import { renderDashboard } from "./views/dashboard.js";
import { renderHeartrates } from "./views/heartrates.js";
import { renderMedications } from "./views/medications.js";
import { renderPatients } from "./views/patients.js";
import { renderSettings, applyTheme } from "./views/settings.js";
import { emit } from "./lib/events.js";

const view = document.getElementById("view");
const routes = {
  dashboard: renderDashboard,
  patients: renderPatients,
  medications: renderMedications,
  calendar: renderCalendar,
  heartrates: renderHeartrates,
  settings: renderSettings,
};

applyTheme(localStorage.getItem("theme") || "dark");

let currentCleanup = null;

// Troca a view conforme a rota escolhida.
function navigate(route) {
  const render = routes[route] || routes.dashboard;
  if (currentCleanup) {
    currentCleanup();
    currentCleanup = null;
  }
  currentCleanup = render({ root: view });
}

document.querySelectorAll(".top-nav a").forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    document.querySelectorAll(".top-nav a").forEach((item) => item.classList.remove("active"));
    link.classList.add("active");
    navigate(link.dataset.route);
  });
});

// Dropdown para baixar dados em CSV.
const downloadBtn = document.getElementById("btn-download-report");
if (downloadBtn) {
  const holder = downloadBtn.parentElement;
  const menu = document.createElement("div");
  menu.className = "download-menu-panel hidden";
  const options = [
    { key: "patients", label: "Pacientes" },
    { key: "medications", label: "Medicações" },
    { key: "calendar", label: "Calendário" },
    { key: "heartrates", label: "Batimentos" },
  ];
  options.forEach(({ key, label }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.target = key;
    btn.textContent = label;
    menu.appendChild(btn);
  });
  holder.appendChild(menu);

  downloadBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    menu.classList.toggle("hidden");
  });
  menu.addEventListener("click", (event) => {
    const target = event.target.dataset?.target;
    if (!target) return;
    window.location.href = `/download/${target}`;
    menu.classList.add("hidden");
  });
  document.addEventListener("click", (event) => {
    if (!holder.contains(event.target)) menu.classList.add("hidden");
  });
}

navigate("dashboard");

// SOS modal setup
const sosBtn = document.getElementById("btn-sos");
const sosOverlay = document.getElementById("sos-overlay");
const sosClose = document.getElementById("sos-close");
const sosPatient = document.getElementById("sos-patient");
const sosNotes = document.getElementById("sos-notes");
const sosLeft = document.getElementById("sos-left");
const sosStatus = document.getElementById("sos-status");
const sosWhatsapp = document.getElementById("sos-whatsapp");

// Busca lista de pacientes para preencher o modal de SOS.
async function loadSosPatients() {
  if (!sosPatient) return [];
  sosPatient.innerHTML = '<option value="">Carregando...</option>';
  try {
    const resp = await fetch("/api/patients");
    const data = await resp.json();
    sosPatient.innerHTML = "";
    if (!Array.isArray(data) || !data.length) {
      sosPatient.innerHTML = '<option value="">Cadastre pacientes primeiro</option>';
      sosPatient.disabled = true;
      return [];
    }
    sosPatient.disabled = false;
    sosPatient.appendChild(new Option("Selecione o paciente", "", true, true));
    const sorted = [...data].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    sorted.forEach((p) => {
      const label = `${p.name}${p.room ? ` (Q:${p.room})` : ""}`;
      sosPatient.appendChild(new Option(label, p.id));
    });
    return sorted;
  } catch (err) {
    sosPatient.innerHTML = '<option value="">Erro ao carregar</option>';
    sosPatient.disabled = true;
    return [];
  }
}

let sosCache = [];

// Abre modal de SOS e atualiza a lista local.
function openSos() {
  sosStatus.innerText = "";
  sosNotes.value = "";
  sosOverlay.classList.remove("hidden");
  loadSosPatients().then((list) => {
    sosCache = list;
  });
}

// Chat widget
const chatToggle = document.getElementById("chat-toggle");
const chatWidget = document.getElementById("chat-widget");
const chatClose = document.getElementById("chat-close");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-text");
const chatMessages = document.getElementById("chat-messages");

// Adiciona mensagem no widget de chat.
function appendChat(role, text) {
  const msg = document.createElement("div");
  msg.className = `chat-msg ${role}`;
  msg.textContent = text;
  chatMessages.appendChild(msg);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Envia mensagem do chat para o backend e mostra o retorno.
async function sendChat(text) {
  appendChat("user", text);
  appendChat("assistant", "Pensando...");
  const placeholder = chatMessages.lastChild;
  try {
    const context = buildChatContext();
    const resp = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, context }),
    });
    const data = await resp.json();
    placeholder.textContent = data.reply || "Nao foi possivel gerar resposta.";
  } catch (err) {
    placeholder.textContent = "Erro ao consultar assistente.";
  }
}

if (chatToggle && chatWidget) {
  const openChat = () => chatWidget.classList.remove("hidden");
  const closeChat = () => chatWidget.classList.add("hidden");
  chatToggle.addEventListener("click", openChat);
  chatClose.addEventListener("click", closeChat);
  chatForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    chatInput.value = "";
    sendChat(text);
  });

  // mostrar chatbot apenas no dashboard
  const setChatVisibility = (route) => {
    if (route === "dashboard") {
      chatToggle.classList.remove("hidden");
    } else {
      chatToggle.classList.add("hidden");
      chatWidget.classList.add("hidden");
    }
  };
  const origNavigate = navigate;
  navigate = (route) => {
    setChatVisibility(route);
    origNavigate(route);
  };
  setChatVisibility("dashboard");
}

// Esconde o modal SOS.
function closeSos() {
  sosOverlay.classList.add("hidden");
}

// Mantem apenas digitos de uma string (telefone).
function sanitizeDigits(text = "") {
  return String(text).replace(/\D+/g, "");
}

// Monta texto padrao para email/WhatsApp de SOS.
function buildMessage() {
  const pid = Number(sosPatient.value);
  const patient = sosCache.find((p) => Number(p.id) === pid);
  const name = patient?.name || "Paciente";
  const note = sosNotes.value || "Sem observacao adicional.";
  const subject = `Alerta SOS - ${name}`;
  const body = `Alerta SOS para ${name}.\n\nOcorrido: ${note}\n\nPor favor, entrar em contato imediatamente.`;
  return { patient, subject, body };
}

// Abre cliente de email com mensagem pronta e registra SOS.
function sendEmail() {
  const { patient, subject, body } = buildMessage();
  const to = patient?.phone ? `${patient.phone}` : "";
  const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.open(mailto, "_blank");
  sosStatus.innerText = "Link de e-mail aberto. Ajuste o destinatario se necessario.";
  logSos();
}

// Abre conversa no WhatsApp com mensagem pronta e registra SOS.
function sendWhatsapp() {
  const { patient, body } = buildMessage();
  const phone = sanitizeDigits(patient?.phone || "");
  const url = `https://wa.me/${phone || ""}?text=${encodeURIComponent(body)}`;
  window.open(url, "_blank");
  sosStatus.innerText = "WhatsApp aberto. Confirme o numero antes de enviar.";
  logSos();
}

if (sosBtn && sosOverlay) {
  sosBtn.addEventListener("click", openSos);
  sosClose.addEventListener("click", closeSos);
  sosOverlay.addEventListener("click", (ev) => {
    if (ev.target === sosOverlay) closeSos();
  });
  sosWhatsapp.addEventListener("click", (ev) => {
    ev.preventDefault();
    sendWhatsapp();
  });
}

// Grava SOS no backend para ficar disponivel ao chat/IA.
async function logSos() {
  const pid = Number(sosPatient.value);
  const note = sosNotes.value || "Sem observacao";
  if (pid) {
    try {
      const resp = await fetch("/api/sos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patient_id: pid, message: note, left_facility: Boolean(sosLeft?.checked) }),
      });
      if (resp.ok) {
        emit("data-change", { entity: "patients" });
        emit("sos-trigger");
      }
    } catch (err) {
      console.error("Erro ao registrar SOS", err);
    }
  }
}

// Resgata atribuicoes e colaboradores salvos no browser para enriquecer o chat.
function buildChatContext() {
  try {
    const assignments = JSON.parse(localStorage.getItem("care_assignments_v2") || "{}");
    const collaborators = JSON.parse(localStorage.getItem("collaborators") || "[]");
    return { assignments, collaborators };
  } catch (err) {
    return {};
  }
}
