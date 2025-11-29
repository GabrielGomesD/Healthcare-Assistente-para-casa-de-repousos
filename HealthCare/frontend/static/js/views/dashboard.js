// Dashboard: estat?sticas gerais, agenda do dia e ?ltimos batimentos.
import { apiGet } from "../lib/api.js";
import { el, clear } from "../lib/dom.js";
import { on } from "../lib/events.js";

let subscriptions = [];
let caregiverCard = null;
let todoFilter = "";

export function renderDashboard({ root }) {
  // Monta a tela inicial com cards, agenda e ?ltimos batimentos.
  clear(root);
  const header = el("div", { class: "dashboard-header" }, [
    el("div", { class: "dashboard-left" }, [
      el("h1", { class: "dashboard-title" }, "Bem-vindo(a)"),
      el("div", { class: "dashboard-sub", id: "today-sub" }),
    ]),
  ]);

  const statsRow = el("div", { class: "stats-row" }, [
    createStatCard("Pacientes ativos", "card-blue", "patients"),
    createStatCard("Eventos de hoje", "card-green", "events"),
    createStatCard("Medições de hoje", "card-purple", "heartrates"),
    createStatCard("Pacientes fora", "card-orange", "out"),
  ]);

  const panels = el("div", { class: "panels" }, [
    el("div", { class: "panel" }, [
      el("h3", {}, "To do Diário"),
      el("div", { class: "sub" }, "Agenda do dia atual"),
      buildTodoFilter(),
      el("div", { id: "upcoming-events" }),
    ]),
    el("div", { class: "panel" }, [
      el("h3", {}, "Medições recentes"),
      el("div", { class: "sub" }, "Últimos registros de batimentos"),
      el("div", { id: "recent-hr" }),
    ]),
  ]);

  root.appendChild(header);
  root.appendChild(statsRow);
  root.appendChild(panels);
  caregiverCard = renderCaregiverBoard();
  root.appendChild(caregiverCard);

  setTodaySubtitle();
  loadDashboardStats();
  loadUpcomingEvents();
  loadRecentHR();
  refreshCaregiverBoard();

  cleanupSubscriptions();
  subscriptions.push(
    on("data-change", () => {
      loadDashboardStats();
      loadUpcomingEvents();
      loadRecentHR();
      refreshCaregiverBoard();
    }),
  );
  subscriptions.push(on("sos-trigger", () => loadDashboardStats()));

  return () => {
    cleanupSubscriptions();
  };
}

function buildTodoFilter() {
  // Cria filtro por colaborador para a lista de tarefas do dia.
  const wrapper = el("div", { class: "filter-row" });
  const select = el("select", { id: "todo-collab-filter" });
  select.appendChild(new Option("Todos os colaboradores", "", true, true));
  loadCollaborators()
    .then((collabs) => {
      const sorted = Array.isArray(collabs)
        ? [...collabs].sort((a, b) => (a.name || "").localeCompare(b.name || ""))
        : [];
      sorted.forEach((c) => select.appendChild(new Option(c.name || c.id || "Colaborador", c.id || c.name || "")));
    })
    .catch(() => {
      /* silencioso */
    });
  select.addEventListener("change", () => {
    todoFilter = select.value || "";
    loadUpcomingEvents();
  });
  wrapper.appendChild(select);
  return wrapper;
}

function createStatCard(label, cssClass, key) {
  // Cria um card pequeno de estatistica.
  return el("div", { class: `stat-card ${cssClass}`, "data-key": key }, [
    el("div", { class: "label" }, label),
    el("div", { class: "value" }, "-"),
  ]);
}

function setTodaySubtitle() {
  // Mostra data de hoje no subtitulo.
  const elSub = document.getElementById("today-sub");
  if (!elSub) return;
  elSub.innerText = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

async function loadDashboardStats() {
  // Carrega contagens gerais (pacientes, eventos, batimentos do dia).
  try {
    const [patients, calendar, heartrates] = await Promise.all([
      apiGet("/api/patients"),
      apiGet("/api/calendar"),
      apiGet("/api/heartrates"),
    ]);
    const today = new Date().toISOString().slice(0, 10);
    const todayEvents = (calendar || []).filter((item) => item.date === today);
    const todayHr = (heartrates || []).filter((item) => item.date === today);
    const patientsOut = (patients || []).filter((p) => Number(p.out_of_facility)).length;
    setStatValue("patients", patients.length);
    setStatValue("events", todayEvents.length);
    setStatValue("heartrates", todayHr.length);
    setStatValue("out", patientsOut);
  } catch (err) {
    console.error("Erro ao carregar estatísticas", err);
  }
}

async function loadUpcomingEvents() {
  // Preenche a lista de tarefas/eventos do dia atual.
  const container = document.getElementById("upcoming-events");
  if (!container) return;
  container.innerText = "Carregando...";
  try {
    const [events, patients, meds] = await Promise.all([
      apiGet("/api/calendar"),
      apiGet("/api/patients"),
      apiGet("/api/medications"),
    ]);
    const today = new Date().toISOString().slice(0, 10);
    const todaysEvents = (events || []).filter((item) => item.date === today);
    if (!todaysEvents.length) {
      container.innerHTML = '<div class="empty-state">Nada marcado para hoje.</div>';
      return;
    }
    const pMap = Object.fromEntries(patients.map((p) => [p.id, p.name]));
    const mMap = Object.fromEntries(
      meds.map((m) => [
        m.id,
        `${m.name}${m.dosage ? ` - ${m.dosage}` : ""}${m.form ? ` (${m.form})` : ""}`,
      ]),
    );
    const assignments = loadCaregiverAssignments();
    const collabs = loadCollaborators();
    const normalize = (c) => (c && typeof c === "object" ? { id: c.id, name: c.name } : { id: c, name: c });
    const filterValue = todoFilter;
    const ordered = [...todaysEvents].sort((a, b) => (a.time || "").localeCompare(b.time || ""));
    container.innerHTML = "";
    const doneMap = JSON.parse(localStorage.getItem("todo_done") || "{}");
    ordered.forEach((event) => {
      const assignedRaw = getAssignmentsFor(assignments, event.patient_id);
      const assigned = assignedRaw.map(normalize);
      if (filterValue) {
        const match = assigned.some((c) => {
          const idMatch = c.id !== undefined && normalizeName(String(c.id)) === normalizeName(filterValue);
          const nameMatch = c.name !== undefined && normalizeName(String(c.name)) === normalizeName(filterValue);
          return idMatch || nameMatch;
        });
        if (!match) return;
      }
      const medName =
        mMap[event.medication_id] ||
        (event.med_name
          ? `${event.med_name}${event.med_dosage ? ` - ${event.med_dosage}` : ""}${event.med_form ? ` (${event.med_form})` : ""}`
          : "Medicação");
      const patientName = pMap[event.patient_id] || event.patient_name || event.patient_id;
      const time = event.time ? ` às ${event.time}` : " - horário não definido";
      const dateLabel = event.date ? new Date(event.date).toLocaleDateString("pt-BR") : event.date;
      const key = `cal-${event.id}`;
      const isDone = Boolean(doneMap[key]);
      const names = assigned.length ? assigned.map((c) => c.name || c.id).join(", ") : "Sem cuidador atribuído";
      container.appendChild(
        el(
          "label",
          { class: "event-item todo-item" },
          `
          <input type="checkbox" data-key="${key}" ${isDone ? "checked" : ""} />
          <div class="todo-body">
            <strong>${medName}</strong>
            <div class="muted">${dateLabel}${time}</div>
            <div class="muted">Paciente: ${patientName}</div>
            <div class="muted">Cuidadores: ${names}</div>
          </div>
        `,
        ),
      );
    });
    container.querySelectorAll("input[type='checkbox']").forEach((chk) =>
      chk.addEventListener("change", () => {
        const map = JSON.parse(localStorage.getItem("todo_done") || "{}");
        if (chk.checked) map[chk.dataset.key] = true;
        else delete map[chk.dataset.key];
        localStorage.setItem("todo_done", JSON.stringify(map));
      }),
    );
  } catch (err) {
    console.error("Erro ao carregar eventos", err);
    container.innerHTML = '<div class="empty-state">Erro ao carregar eventos.</div>';
  }
}

async function loadRecentHR() {
  // Renderiza tabela com as ultimas Medições de batimentos.
  const container = document.getElementById("recent-hr");
  if (!container) return;
  container.innerText = "Carregando...";
  try {
    const [rows, patients] = await Promise.all([apiGet("/api/heartrates"), apiGet("/api/patients")]);
    if (!rows.length) {
      container.innerHTML = '<div class="empty-state">Nenhuma medição registrada.</div>';
      return;
    }
    const pMap = Object.fromEntries(patients.map((p) => [p.id, p.name]));
    const ordered = [...rows].sort((a, b) =>
      ((b.date || "") + (b.created_at || "")).localeCompare((a.date || "") + (a.created_at || "")),
    );
    let markup =
      '<table class="table"><thead><tr><th>Paciente</th><th>Horario</th><th>Data</th><th>BPM</th></tr></thead><tbody>';
    ordered.slice(0, 6).forEach((hr) => {
      const dateLabel = hr.date ? new Date(hr.date).toLocaleDateString("pt-BR") : hr.date;
      markup += `<tr><td>${pMap[hr.patient_id] || hr.patient_id}</td><td>${hr.time || "-"}</td><td>${dateLabel}</td><td>${hr.bpm}</td></tr>`;
    });
    markup += "</tbody></table>";
    container.innerHTML = markup;
  } catch (err) {
    console.error("Erro ao carregar medições", err);
    container.innerHTML = '<div class="empty-state">Erro ao carregar medições.</div>';
  }
}

function setStatValue(key, value) {
  // Atualiza apenas o numero exibido no card de estatistica.
  const card = document.querySelector(`.stat-card[data-key="${key}"] .value`);
  if (card) card.innerText = value;
}

function cleanupSubscriptions() {
  // Cancela listeners registrados na tela para evitar vazamento.
  subscriptions.forEach((fn) => {
    if (typeof fn === "function") fn();
  });
  subscriptions = [];
}

function renderCaregiverBoard() {
  // Cria card da escala de cuidadores.
  const card = el("div", { class: "card caregiver-card" });
  card.appendChild(el("h3", {}, "Escala de cuidadores"));
  card.appendChild(
    el("div", { class: "sub" }, "Selecione colaboradores para cada paciente. Cadastre colaboradores em Configurações."),
  );
  const list = el("div", { id: "caregiver-list" }, "Carregando...");
  card.appendChild(list);
  return card;
}

async function refreshCaregiverBoard() {
  // Recarrega a tabela de cuidadores quando dados mudam.
  if (!caregiverCard) return;
  await renderCaregiverList(caregiverCard);
}

function loadCaregiverAssignments() {
  // Lê atribuicoes de cuidadores salvas no localStorage.
  try {
    const raw = localStorage.getItem("care_assignments_v2");
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    return {};
  }
}

function saveCaregiverAssignments(data) {
  // Salva atribuicoes de cuidadores no localStorage.
  localStorage.setItem("care_assignments_v2", JSON.stringify(data));
}

function getAssignmentsFor(assignments, pid) {
  // Recupera atribuições considerando chaves string ou número.
  const direct = assignments[pid];
  if (Array.isArray(direct)) return direct;
  const keyed = assignments[String(pid)];
  if (Array.isArray(keyed)) return keyed;
  return [];
}

const collabCache = { data: null };

async function loadCollaborators() {
  // Busca colaboradores (cacheado) para preencher seletores.
  if (collabCache.data) return collabCache.data;
  try {
    const list = await apiGet("/api/collaborators");
    collabCache.data = Array.isArray(list) ? list : [];
    return collabCache.data;
  } catch (err) {
    return [];
  }
}

async function renderCaregiverList(card) {
  // Monta tabela com pacientes e cuidadores atribuidos.
  const container = card.querySelector("#caregiver-list");
  if (!container) return;
  container.innerHTML = "Carregando...";
  try {
    const [patients, calendar, collaborators] = await Promise.all([
      apiGet("/api/patients"),
      apiGet("/api/calendar"),
      loadCollaborators(),
    ]);
    const assignments = loadCaregiverAssignments();
    if (!patients.length) {
      container.innerHTML = '<div class="empty-state">Cadastre pacientes primeiro.</div>';
      return;
    }
    if (!collaborators.length) {
      container.innerHTML =
        '<div class="empty-state">Cadastre colaboradores em Configurações para montar a escala.</div>';
      return;
    }
    const normCollab = (c) =>
      c && typeof c === "object" ? { id: c.id, name: c.name } : { id: c, name: c ? String(c) : "" };
    const onlyExisting = (arr = []) =>
      (arr || [])
        .map(normCollab)
        .filter((item) =>
          collaborators.some((c) =>
            c.id && item.id ? c.id === item.id : (c.name || "").toLowerCase() === (item.name || "").toLowerCase(),
          ),
        );

    const today = new Date().toISOString().slice(0, 10);
    const calendarByPatient = {};
    (calendar || []).forEach((evt) => {
      if (evt.date !== today) return;
      if (!calendarByPatient[evt.patient_id]) calendarByPatient[evt.patient_id] = [];
      const med = evt.med_name || evt.medication || evt.medication_id || "";
      const label = [evt.notes, med, evt.time].filter(Boolean).join(' - ') || 'Tarefa do dia';
      calendarByPatient[evt.patient_id].push(fixBrokenText(label));
    });

    // limitar a 15 pacientes para enxugar a escala
    const table = document.createElement("table");
    table.className = "table";
    table.innerHTML =
      "<thead><tr><th>Paciente</th><th>Observacoes</th><th>Tarefa diária</th><th>Selecionar</th></tr></thead><tbody></tbody>";
    const tbody = table.querySelector("tbody");
    const sorted = [...patients].sort((a, b) => (a.name || "").localeCompare(b.name || "")).slice(0, 15);
    sorted.forEach((p, idx) => {
      const tr = document.createElement("tr");
      const selectedRaw = getAssignmentsFor(assignments, p.id);
      const selected = onlyExisting(selectedRaw);
      if (selectedRaw.length !== selected.length) {
        const map = loadCaregiverAssignments();
        map[String(p.id)] = selected;
        saveCaregiverAssignments(map);
      }
      const selector = buildCollaboratorSelector(p.id, selected, collaborators, (vals, updateLabel) => {
        const filtered = onlyExisting(vals);
        const map = loadCaregiverAssignments();
        map[String(p.id)] = filtered;
        saveCaregiverAssignments(map);
        updateLabel(buildNames(filtered));
      });
      const tasksToday = calendarByPatient[p.id] || [];
      const taskRaw = tasksToday.length ? tasksToday.join(" || ") : "Sem tarefa no calend?rio hoje.";
      const task = fixBrokenText(taskRaw);
      tr.innerHTML = `
        <td>${p.name}${p.room ? ` (Q:${p.room})` : ""}</td>
        <td>${p.notes || "Sem observações"}</td>
        <td>${task}</td>
      `;
      const tdSelect = document.createElement("td");
      tdSelect.appendChild(selector);
      tr.appendChild(tdSelect);
      tbody.appendChild(tr);
    });
    container.innerHTML = "";
    container.appendChild(table);
  } catch (err) {
    container.innerHTML = '<div class="empty-state">Erro ao carregar cuidadores.</div>';
  }
}

function buildCollaboratorSelector(pid, selected, collaborators, onChange) {
  // Cria seletor multiplo de colaboradores para um paciente.
  const wrapper = el("div", { class: "care-selector" });
  const display = el("div", { class: "care-display" }, buildNames(selected) || "Selecione o colaborador");
  const panel = el("div", { class: "care-options hidden" });
  collaborators.forEach((collab) => {
    const label = collab.name || collab;
    const checkbox = el("input", { type: "checkbox" });
    checkbox.checked = selected.some((s) => (s.id ? s.id === collab.id : s === label));
    const option = el("label", { class: "care-option" });
    option.appendChild(checkbox);
    option.appendChild(el("span", {}, label));
    checkbox.addEventListener("change", () => {
      const values = selected.filter(() => true);
      const exists = values.some((s) => (s.id ? s.id === collab.id : s === label));
      if (checkbox.checked && !exists) values.push(collab);
      if (!checkbox.checked) {
        const idx = values.findIndex((s) => (s.id ? s.id === collab.id : s === label));
        if (idx >= 0) values.splice(idx, 1);
      }
      const arr = values;
      onChange(arr, (text) => {
        display.innerText = text;
      });
    });
    panel.appendChild(option);
  });
  const toggle = () => {
    panel.classList.remove("hidden");
    const onDocClick = (ev) => {
      if (!wrapper.contains(ev.target)) {
        panel.classList.add("hidden");
        document.removeEventListener("click", onDocClick);
      }
    };
    setTimeout(() => document.addEventListener("click", onDocClick), 0);
  };
  display.addEventListener("click", (ev) => {
    ev.stopPropagation();
    toggle();
  });
  wrapper.appendChild(display);
  wrapper.appendChild(panel);
  return wrapper;
}

function buildNames(list = []) {
  // Une nomes selecionados em uma string curta.
  return list.map((s) => (s.name ? s.name : s)).map((n) => n).join(", ");
}

function fixBrokenText(text = "") {
  // Corrige caracteres corrompidos e aplica acentos b?sicos.
  let cleaned = String(text).replace(/\uFFFD/g, "");
  const map = [
    [/Diur.?tico/gi, "Diur\u00e9tico"],
    [/Hipertens.?o/gi, "Hipertens\u00e3o"],
    [/Medicac.?o/gi, "Medica\u00e7\u00e3o"],
    [/Refeic.?o/gi, "Refei\u00e7\u00e3o"],
    [/Observac.?es/gi, "Observa\u00e7\u00f5es"],
    [/Cardiac.?o/gi, "Card\u00edaco"],
    [/Calendario/gi, "Calend\u00e1rio"],
  ];
  map.forEach(([pattern, replacement]) => {
    cleaned = cleaned.replace(pattern, replacement);
  });
  cleaned = cleaned.replace(/\?/g, "");
  return cleaned;
}

function normalizeName(value = "") {
  // Normaliza nomes para compara??o (remove acentos e caixa).
  return fixBrokenText(String(value))
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

