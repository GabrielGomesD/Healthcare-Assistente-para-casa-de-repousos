// Calendário: agenda medicações e visualiza por mês.
import { apiGet, apiPost } from "../lib/api.js";
import { clear, el } from "../lib/dom.js";
import { emit } from "../lib/events.js";

const calState = {
  year: new Date().getFullYear(),
  month: new Date().getMonth(),
  countsByDate: {},
  raw: [],
};

export function renderCalendar({ root }) {
  // Constrói tela de agendamento com formulario e grade mensal.
  clear(root);
  const wrapper = el("div", { class: "calendar-wrapper" });

  const formCard = el("div", { class: "card", style: "flex:1;margin-right:12px;" });
  formCard.appendChild(el("h3", {}, "Agendar medicações e tarefas"));
  const form = el(
    "form",
    { id: "cal-form" },
    `
    <select name="patient_id" id="cal-patient"></select>
    <select name="medication_id" id="cal-med"></select>
    <input name="date" id="cal-date" type="date" required />
    <input name="time" id="cal-time" type="time" list="time-slots" required />
    <datalist id="time-slots">${buildTimeOptions().map((t) => `<option value="${t}"></option>`).join("")}</datalist>
    <input name="notes" placeholder="Observações (opcional)" />
    <button type="submit">Agendar</button>
  `,
  );
  formCard.appendChild(form);
  const bulkBtn = el("button", { type: "button", class: "ghost-btn", style: "margin-top:8px;" }, "Agendar mês (todos)");
  const bulkStatus = el("div", { class: "form-status", style: "margin-top:6px;" });
  formCard.appendChild(bulkBtn);
  formCard.appendChild(bulkStatus);

  const ctrlCard = el(
    "div",
    { class: "card", style: "width:320px;display:flex;flex-direction:column;align-items:flex-end;" },
    `
    <div style="width:100%;display:flex;justify-content:space-between;align-items:center;">
      <strong id="cal-month-title"></strong>
      <div>
        <button type="button" id="cal-prev">‹</button>
        <button type="button" id="cal-next">›</button>
      </div>
    </div>
    <small style="margin-top:8px;color:var(--muted);">Clique em um dia para ver os eventos</small>
  `,
  );

  const top = el("div", { class: "calendar-top" }, [formCard, ctrlCard]);
  wrapper.appendChild(top);

  const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const gridPanel = el("div", { class: "grid-panel" }, [
    el("div", { class: "calendar-weekdays" }, weekdays.map((d) => el("div", {}, d))),
    el("div", { class: "calendar-grid", id: "calendar-grid" }),
  ]);

  const sidePanel = el(
    "div",
    { class: "side-panel" },
    `
    <div class="card">
      <h4 id="selected-day-title">Eventos do dia</h4>
      <div id="selected-day-list"><p class="empty-state">Selecione um dia no calendário</p></div>
    </div>
  `,
  );

  const large = el("div", { class: "calendar-large" }, [gridPanel, sidePanel]);
  wrapper.appendChild(large);
  root.appendChild(wrapper);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fd = new FormData(form);
    const medValue = fd.get("medication_id");
    const isTask = String(medValue || "").startsWith("task:");
    let notes = fd.get("notes") || "";
    let medId = Number(medValue) || null;
    if (isTask) {
      const taskId = String(medValue).replace("task:", "");
      let label = taskId;
      try {
        const tasks = await apiGet("/api/tasks");
        const found = (tasks || []).find((t) => String(t.id) === taskId);
        if (found?.name) label = found.name;
      } catch (err) {
        /* silencioso */
      }
      notes = notes ? `${label} - ${notes}` : label;
      medId = null;
    }
    const payload = {
      patient_id: Number(fd.get("patient_id")),
      medication_id: medId,
      date: fd.get("date"),
      time: fd.get("time"),
      notes,
    };
    try {
      await apiPost("/api/calendar", payload);
      emit("data-change", { entity: "calendar" });
      form.reset();
      await loadCalendarGrid();
      loadCalendarListForDate(payload.date);
    } catch (err) {
      alert("Erro ao agendar: " + err.message);
    }
  });
  bulkBtn.addEventListener("click", () => seedMonthSchedules(bulkStatus));

  document.getElementById("cal-prev").addEventListener("click", () => {
    if (calState.month === 0) {
      calState.month = 11;
      calState.year -= 1;
    } else {
      calState.month -= 1;
    }
    loadCalendarGrid();
  });
  document.getElementById("cal-next").addEventListener("click", () => {
    if (calState.month === 11) {
      calState.month = 0;
      calState.year += 1;
    } else {
      calState.month += 1;
    }
    loadCalendarGrid();
  });

  populateSelects();
  loadCalendarGrid();
}

async function populateSelects() {
  // Preenche selects de pacientes, medicacoes e tarefas.
  try {
    const [patients, meds, tasks] = await Promise.all([apiGet("/api/patients"), apiGet("/api/medications"), apiGet("/api/tasks")]);
    const patientSelect = document.getElementById("cal-patient");
    const medSelect = document.getElementById("cal-med");
    const dateInput = document.getElementById("cal-date");
    const timeInput = document.getElementById("cal-time");
    patientSelect.innerHTML = "";
    medSelect.innerHTML = "";
    if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);
    if (timeInput) timeInput.value = "08:00";
    const pSorted = [...patients].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    if (!pSorted.length) {
      patientSelect.appendChild(new Option("Cadastre pacientes primeiro", "", true, true));
      patientSelect.disabled = true;
    } else {
      patientSelect.disabled = false;
      patientSelect.appendChild(new Option("Selecione um paciente", "", true, true));
      pSorted.forEach((p) => {
        const label = `${p.name}${p.room ? ` (Q:${p.room})` : ""}`;
        patientSelect.appendChild(new Option(label, p.id));
      });
    }
    medSelect.appendChild(new Option("Medicação ou tarefa", "", true, true));
    const mSorted = [...meds].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    mSorted.forEach((m) => {
      const label = `${m.name}${m.dosage ? ` - ${m.dosage}` : ""}`;
      medSelect.appendChild(new Option(label, m.id));
    });
    // tarefas vindas do backend
    const taskGroup = document.createElement("optgroup");
    taskGroup.label = "Tarefas diárias";
    (tasks || []).forEach((task) => {
      const opt = new Option(task.name || task.id, `task:${task.id}`, false, false);
      taskGroup.appendChild(opt);
    });
    medSelect.appendChild(taskGroup);
  } catch (err) {
    console.error("Erro ao carregar listas", err);
  }
}

async function loadCalendarGrid() {
  // Desenha calendario mensal e marca dias com eventos.
  const grid = document.getElementById("calendar-grid");
  const title = document.getElementById("cal-month-title");
  if (!grid || !title) return;
  grid.innerHTML = "Carregando...";
  try {
    const events = await apiGet("/api/calendar");
    calState.raw = Array.isArray(events) ? events : [];
    calState.countsByDate = calState.raw.reduce((acc, item) => {
      if (!item.date) return acc;
      if (!acc[item.date]) acc[item.date] = [];
      acc[item.date].push(item);
      return acc;
    }, {});

    const year = calState.year;
    const month = calState.month;
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const firstWeekday = firstDay.getDay();
    const totalBoxes = Math.ceil((firstWeekday + lastDay.getDate()) / 7) * 7;
    const cursor = new Date(year, month, 1 - firstWeekday);
    title.innerText = firstDay.toLocaleString("pt-BR", { month: "long", year: "numeric" });

    grid.innerHTML = "";
    for (let i = 0; i < totalBoxes; i += 1) {
      const day = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + i);
      const iso = day.toISOString().slice(0, 10);
      const isCurrentMonth = day.getMonth() === month;
      const dayBox = el("div", { class: `calendar-day ${isCurrentMonth ? "" : "inactive"}`, "data-date": iso }, [
        el("div", { class: "date" }, day.getDate().toString()),
      ]);
      const eventsByDay = calState.countsByDate[iso] || [];
      if (eventsByDay.length) {
        dayBox.appendChild(el("div", { class: "count-badge" }, String(eventsByDay.length)));
        const preview = el("div", { class: "events-list" });
        eventsByDay.slice(0, 2).forEach((evt) => {
          preview.appendChild(
            el("div", { class: "event-item" }, `${evt.patient_name || evt.patient_id} - ${evt.med_name || "Medicação"}`),
          );
        });
        dayBox.appendChild(preview);
      }
      dayBox.addEventListener("click", () => loadCalendarListForDate(iso));
      if (isCurrentMonth && iso === new Date().toISOString().slice(0, 10)) {
        dayBox.classList.add("today");
      }
      grid.appendChild(dayBox);
    }
    loadCalendarListForDate(new Date(year, month, new Date().getDate()).toISOString().slice(0, 10));
  } catch (err) {
    grid.innerHTML = '<p class="empty-state">Erro ao carregar calendário.</p>';
  }
}

function loadCalendarListForDate(dateStr) {
  // Lista eventos do dia clicado na lateral.
  const title = document.getElementById("selected-day-title");
  const list = document.getElementById("selected-day-list");
  if (!title || !list) return;
  const events = calState.countsByDate[dateStr] || [];
  const date = dateStr ? new Date(dateStr) : null;
  title.innerText = date
    ? date.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })
    : "Eventos do dia";
  if (!events.length) {
    list.innerHTML = '<p class="empty-state">Nenhum evento neste dia.</p>';
    return;
  }
  list.innerHTML = "";
  events.forEach((evt) => {
    const med = `${evt.med_name || "Medicação"}${evt.med_dosage ? ` (${evt.med_dosage})` : ""}`;
    list.appendChild(
      el(
        "div",
        { class: "event-card" },
        `
        <strong>${evt.patient_name || evt.patient_id || "Paciente"}</strong>
        <p>${med}</p>
        <small>${evt.time || "--:--"} - ${evt.notes || ""}</small>
      `,
      ),
    );
  });
}

function buildTimeOptions() {
  // Cria slots padrao de horario de meia em meia hora.
  const slots = [];
  for (let h = 0; h < 24; h += 1) {
    slots.push(`${String(h).padStart(2, "0")}:00`);
    slots.push(`${String(h).padStart(2, "0")}:30`);
  }
  return slots;
}

async function seedMonthSchedules(statusNode) {
  // Gera agenda do mes corrente com tarefas e medicacoes ciclicas.
  try {
    statusNode.innerText = "Gerando agenda...";
    const [patients, meds] = await Promise.all([apiGet("/api/patients"), apiGet("/api/medications")]);
    if (!patients.length) {
      statusNode.innerText = "Cadastre pacientes primeiro.";
      return;
    }
    const medsCycle = meds.length ? meds : [];
    const tasks = ["Banho", "Caminhada", "Fisioterapia", "Psicologo", "Refeicao"];
    const today = new Date();
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    const posts = [];
    patients.slice(0, 15).forEach((p, idxP) => {
      for (let d = today.getDate(); d <= end.getDate(); d += 1) {
        const dateStr = new Date(today.getFullYear(), today.getMonth(), d).toISOString().slice(0, 10);
        // tarefa
        const taskLabel = tasks[(d + idxP) % tasks.length];
        posts.push({
          patient_id: p.id,
          medication_id: null,
          date: dateStr,
          time: "08:00",
          notes: taskLabel,
        });
        // medicacao (se houver)
        if (medsCycle.length) {
          const med = medsCycle[(d + idxP) % medsCycle.length];
          posts.push({
            patient_id: p.id,
            medication_id: med.id,
            date: dateStr,
            time: "09:00",
            notes: med.notes || "",
          });
        }
      }
    });
    for (const payload of posts) {
      try {
        await apiPost("/api/calendar", payload);
      } catch (err) {
        console.error("Falha ao agendar", payload, err);
      }
    }
    statusNode.innerText = "Agenda do mês criada.";
    emit("data-change", { entity: "calendar" });
    await loadCalendarGrid();
  } catch (err) {
    statusNode.innerText = "Erro ao gerar agenda.";
  }
}
