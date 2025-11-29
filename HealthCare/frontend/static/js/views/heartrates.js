// Batimentos: registrar medicoes e navegar por dia com relatorio no topo.
import { apiGet, apiPost } from "../lib/api.js";
import { clear, el } from "../lib/dom.js";
import { emit } from "../lib/events.js";

export function renderHeartrates({ root }) {
  // Monta tela de batimentos com formulario, relatorio e navegacao por dia.
  clear(root);
  const state = { currentDate: new Date().toISOString().slice(0, 10) };

  const patientCard = el("div", { class: "card" });
  patientCard.appendChild(el("h2", {}, "Batimentos por paciente"));
  patientCard.appendChild(
    el("p", { class: "sub" }, "Clique em um paciente para abrir o grafico completo do historico de BPM."),
  );
  const patientGrid = el("div", { class: "hr-patient-grid", id: "hr-patient-grid" }, "Carregando pacientes...");
  patientCard.appendChild(patientGrid);

  const formCard = el("div", { class: "card" });
  formCard.appendChild(el("h2", {}, "Sinais vitais"));

  const toolsCard = el("div", { class: "card hr-tools-card" });
  toolsCard.innerHTML = `
    <h3>Relatorio de IA</h3>
    <p>Gere o relatorio de batimentos usando o prompt configurado.</p>
  `;
  const reportBtn = el("button", { type: "button", class: "secondary" }, "Gerar relatorio de batimentos");
  const reportOutput = el("div", { class: "report-output", id: "report-heartrate-output" });
  toolsCard.appendChild(reportBtn);
  toolsCard.appendChild(reportOutput);

  const form = el("form", { id: "hr-form" });
  const select = el("select", { name: "patient_id", id: "hr-patient", required: true });
  const timeInput = el("input", { name: "time", type: "time", required: true });
  const bpmInput = el("input", { name: "bpm", type: "number", placeholder: "BPM", required: true });
  const notesInput = el("input", { name: "notes", placeholder: "Observacoes" });
  const actionsRow = el("div", { class: "hr-actions-row" });
  const submitBtn = el("button", { type: "submit" }, "Registrar");
  const fileInput = el("input", { type: "file", id: "hr-file", accept: ".csv,.json,.txt" });
  const importBtn = el("button", { type: "button", id: "btn-import-hr" }, "Importar arquivo");
  const importWrap = el("div", { class: "hr-import-inline" }, [fileInput, importBtn]);
  actionsRow.appendChild(submitBtn);
  actionsRow.appendChild(importWrap);
  form.appendChild(select);
  form.appendChild(timeInput);
  form.appendChild(bpmInput);
  form.appendChild(notesInput);
  form.appendChild(actionsRow);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fd = new FormData(form);
    try {
      await apiPost("/api/heartrates", {
        patient_id: Number(fd.get("patient_id")),
        bpm: Number(fd.get("bpm")),
        time: fd.get("time"),
        notes: fd.get("notes"),
      });
      emit("data-change", { entity: "heartrates" });
      form.reset();
      await loadHRRecords(listHolder, state.currentDate);
      await loadPatientGrid(patientGrid);
    } catch (err) {
      alert("Erro ao registrar: " + err.message);
    }
  });

  const dayNav = el("div", { class: "hr-day-nav" }, `
    <div class="day-label">Dia: <strong id="hr-day-label">${new Date(state.currentDate).toLocaleDateString("pt-BR")}</strong></div>
    <div class="day-actions">
      <button type="button" id="hr-prev-day" class="ghost-btn">Dia anterior</button>
      <button type="button" id="hr-next-day" class="ghost-btn">Proximo dia</button>
      <button type="button" id="hr-today" class="ghost-btn">Hoje</button>
    </div>
  `);

  const listHolder = el("div", { id: "hr-list" }, "Carregando...");

  formCard.appendChild(toolsCard);
  formCard.appendChild(form);
  formCard.appendChild(dayNav);
  formCard.appendChild(listHolder);

  importBtn.addEventListener("click", async () => {
    if (!fileInput.files?.length) {
      reportOutput.innerText = "Selecione um arquivo.";
      return;
    }
    importBtn.disabled = true;
    importBtn.innerText = "Importando...";
    reportOutput.innerText = "";
    try {
      await importHeartrateFile(fileInput.files[0]);
      emit("data-change", { entity: "heartrates" });
      fileInput.value = "";
      await loadHRRecords(listHolder, state.currentDate);
      await loadPatientGrid(patientGrid);
      reportOutput.innerText = "Importacao concluida.";
    } catch (err) {
      reportOutput.innerText = "Erro ao importar: " + err.message;
    } finally {
      importBtn.disabled = false;
      importBtn.innerText = "Importar arquivo";
    }
  });

  reportBtn.addEventListener("click", async () => {
    reportBtn.disabled = true;
    reportBtn.innerText = "Gerando...";
    reportOutput.innerText = "";
    try {
      await triggerHeartrateReport(reportOutput);
    } catch (err) {
      reportOutput.innerText = "Erro: " + err.message;
    } finally {
      reportBtn.disabled = false;
      reportBtn.innerText = "Gerar relatorio de batimentos";
    }
  });

  const updateLabel = () => {
    const label = dayNav.querySelector("#hr-day-label");
    if (label) label.textContent = new Date(state.currentDate).toLocaleDateString("pt-BR");
  };
  const shiftDay = (delta) => {
    const cur = new Date(state.currentDate);
    cur.setDate(cur.getDate() + delta);
    state.currentDate = cur.toISOString().slice(0, 10);
    updateLabel();
    loadHRRecords(listHolder, state.currentDate);
  };
  dayNav.querySelector("#hr-prev-day").addEventListener("click", () => shiftDay(-1));
  dayNav.querySelector("#hr-next-day").addEventListener("click", () => shiftDay(1));
  dayNav.querySelector("#hr-today").addEventListener("click", () => {
    state.currentDate = new Date().toISOString().slice(0, 10);
    updateLabel();
    loadHRRecords(listHolder, state.currentDate);
  });

  root.appendChild(patientCard);
  root.appendChild(formCard);
  populateHRPatientSelect();
  loadHRRecords(listHolder, state.currentDate);
  loadPatientGrid(patientGrid);
}

async function populateHRPatientSelect() {
  // Preenche select de pacientes para registrar nova medicao.
  const select = document.getElementById("hr-patient");
  if (!select) return;
  select.innerHTML = '<option value="">Carregando...</option>';
  try {
    const patients = await apiGet("/api/patients");
    select.innerHTML = "";
    const sorted = [...patients].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    if (!sorted.length) {
      select.appendChild(new Option("Cadastre pacientes", "", true, true));
      select.disabled = true;
      return;
    }
    select.disabled = false;
    select.appendChild(new Option("Selecione um paciente", "", true, true));
    sorted.forEach((p) => {
      const label = `${p.name}${p.room ? ` (Q:${p.room})` : ""}`;
      select.appendChild(new Option(label, p.id));
    });
  } catch (err) {
    select.innerHTML = "";
    select.appendChild(new Option("Erro ao carregar pacientes", "", true, true));
    select.disabled = true;
  }
}

async function loadHRRecords(container, dateFilter) {
  // Lista medicoes filtradas pelo dia selecionado.
  container.innerHTML = "Carregando...";
  try {
    const rows = await apiGet("/api/heartrates");
    const filtered = dateFilter ? rows.filter((r) => r.date === dateFilter) : rows;
    if (!filtered.length) {
      container.innerHTML = "<p>Nenhum registro para este dia.</p>";
      return;
    }
    const patients = await apiGet("/api/patients");
    const pMap = Object.fromEntries(patients.map((p) => [p.id, `${p.name}${p.room ? ` (Q:${p.room})` : ""}`]));
    let html = '<table class="table"><thead><tr><th>Paciente</th><th>Data</th><th>Hora</th><th>BPM</th><th>Notas</th></tr></thead><tbody>';
    filtered.forEach((r) => {
      const dateLabel = r.date ? new Date(r.date).toLocaleDateString("pt-BR") : r.date;
      html += `<tr><td>${pMap[r.patient_id] || r.patient_id}</td><td>${dateLabel}</td><td>${r.time || ""}</td><td>${r.bpm}</td><td>${r.notes || ""}</td></tr>`;
    });
    html += "</tbody></table>";
    container.innerHTML = html;
  } catch (err) {
    container.innerText = "Erro ao carregar registros.";
  }
}

async function loadPatientGrid(container) {
  // Exibe cards por paciente com ultimo batimento registrado.
  if (!container) return;
  container.innerHTML = "Carregando pacientes...";
  try {
    const [patients, heartrates] = await Promise.all([apiGet("/api/patients"), apiGet("/api/heartrates")]);
    if (!patients.length) {
      container.innerHTML = "<p>Nenhum paciente cadastrado.</p>";
      return;
    }
    const grouped = heartrates.reduce((acc, hr) => {
      const pid = hr.patient_id;
      if (!acc[pid]) acc[pid] = [];
      acc[pid].push(hr);
      return acc;
    }, {});
    const sorted = [...patients].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    container.innerHTML = "";
    sorted.forEach((patient) => {
      const history = grouped[patient.id] || [];
      const last = getLatestHr(history);
      const meta = last ? `${last.bpm} bpm em ${formatHrLabel(last)}` : "Sem batimentos registrados";
      const card = el("button", { type: "button", class: "hr-patient-card" }, [
        el("div", { class: "hr-patient-name" }, patient.name || "Paciente"),
        el("div", { class: "hr-patient-meta" }, meta),
      ]);
      if (patient.out_of_facility) card.classList.add("is-away");
      card.addEventListener("click", () => openPatientChart(patient));
      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = "<p>Erro ao carregar pacientes.</p>";
  }
}

function getLatestHr(list) {
  // Retorna a leitura mais recente de uma lista de batimentos.
  if (!Array.isArray(list) || !list.length) return null;
  const sorted = [...list].sort((a, b) => (getHrTimestamp(a) || 0) - (getHrTimestamp(b) || 0));
  return sorted[sorted.length - 1];
}

function getHrTimestamp(hr) {
  // Converte linha de batimento em timestamp numerico.
  const iso = hr.date ? `${hr.date}T${hr.time || "00:00"}` : hr.created_at;
  const ts = Date.parse(iso || "");
  return Number.isNaN(ts) ? null : ts;
}

async function openPatientChart(patient) {
  // Abre modal com grafico e tabela de historico do paciente.
  const overlay = el("div", { class: "hr-chart-overlay" });
  const modal = el("div", { class: "hr-chart-modal" });
  const header = el("div", { class: "hr-chart-header" }, [
    el("div", {}, [
      el("h3", {}, `Historico de ${patient.name || "Paciente"}`),
      el("div", { class: "sub" }, "Linha do tempo completa dos batimentos."),
    ]),
  ]);
  const closeBtn = el("button", { type: "button", class: "ghost-btn hr-chart-close" }, "Fechar");
  header.appendChild(closeBtn);
  const filters = el("div", { class: "hr-chart-filters" }, [
    el("button", { type: "button", class: "ghost-btn active", "data-range": "day" }, "Dia"),
    el("button", { type: "button", class: "ghost-btn", "data-range": "week" }, "Semana"),
    el("button", { type: "button", class: "ghost-btn", "data-range": "month" }, "Mes"),
  ]);
  const canvas = el("canvas", { class: "hr-chart-canvas", width: 780, height: 360 });
  const info = el("div", { class: "sub" }, "Carregando historico...");
  const hoverInfo = el("div", { class: "hr-chart-tooltip" }, "Passe o mouse para ver BPM e data.");
  const listHolder = el("div", { class: "hr-chart-list" });
  modal.appendChild(header);
  modal.appendChild(filters);
  modal.appendChild(canvas);
  modal.appendChild(info);
  modal.appendChild(hoverInfo);
  modal.appendChild(listHolder);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const close = () => overlay.remove();
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (ev) => {
    if (ev.target === overlay) close();
  });

  try {
    const rows = await apiGet(`/api/heartrates?patient_id=${patient.id}`);
    const normalized = normalizeHeartrates(rows);
    if (!normalized.length) {
      info.innerText = "Nenhum registro de batimento para este paciente.";
      return;
    }
    let currentRange = "day";
    const updateRangeButtons = () => {
      filters.querySelectorAll("button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.range === currentRange);
      });
    };
    const renderView = () => {
      const filtered = filterHeartrates(normalized, currentRange);
      if (!filtered.length) {
        info.innerText = "Sem registros neste periodo.";
        canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
        hoverInfo.innerText = "Sem pontos para mostrar.";
        listHolder.innerHTML = "";
        return;
      }
      info.innerText = `${filtered.length} registros (${labelRange(currentRange)}) de ${formatHrLabel(
        filtered[0],
      )} ate ${formatHrLabel(filtered[filtered.length - 1])}.`;
      const { coords } = renderLineChart(canvas, filtered);
      listHolder.innerHTML = renderHistoryTable(filtered);
      attachHoverTooltip(canvas, filtered, coords, hoverInfo);
    };
    filters.querySelectorAll("button").forEach((btn) =>
      btn.addEventListener("click", () => {
        currentRange = btn.dataset.range;
        updateRangeButtons();
        renderView();
      }),
    );
    updateRangeButtons();
    renderView();
  } catch (err) {
    info.innerText = "Erro ao carregar historico.";
  }
}

function normalizeHeartrates(rows) {
  // Normaliza lista de batimentos adicionando timestamp ordenavel.
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => {
      const ts = getHrTimestamp(row);
      if (ts === null) return null;
      return { ...row, ts };
    })
    .filter(Boolean)
    .sort((a, b) => a.ts - b.ts);
}

function renderLineChart(canvas, points) {
  // Desenha linha de batimentos no canvas e devolve coordenadas.
  const ctx = canvas.getContext("2d");
  if (!ctx) return { coords: [] };
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  if (!points.length) return { coords: [] };
  const padding = 50;
  const minBpm = Math.min(...points.map((p) => p.bpm));
  const maxBpm = Math.max(...points.map((p) => p.bpm));
  const bpmRange = Math.max(10, maxBpm - minBpm || 1);
  const minTs = points[0].ts;
  const maxTs = points[points.length - 1].ts;
  const timeRange = Math.max(1, maxTs - minTs);

  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding, padding / 2);
  ctx.lineTo(padding, height - padding);
  ctx.lineTo(width - padding / 2, height - padding);
  ctx.stroke();

  const toX = (ts) => padding + ((ts - minTs) / timeRange) * (width - padding * 1.6);
  const toY = (bpm) => height - padding - ((bpm - minBpm) / bpmRange) * (height - padding * 1.6);
  const coords = points.map((p) => ({ x: toX(p.ts), y: toY(p.bpm) }));

  ctx.strokeStyle = "#4cc9f0";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  coords.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();

  ctx.fillStyle = "#80ffea";
  coords.forEach((pt) => {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = "#e8edf7";
  ctx.font = "12px 'Space Grotesk', 'Manrope', sans-serif";
  ctx.textAlign = "center";
  coords.forEach((pt, idx) => {
    ctx.fillText(points[idx].bpm, pt.x, pt.y - 10);
  });

  ctx.fillStyle = "#c8d5ef";
  ctx.font = "12px 'Space Grotesk', 'Manrope', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`${maxBpm} bpm`, padding + 6, padding - 10);
  ctx.fillText(`${minBpm} bpm`, padding + 6, height - padding + 20);
  ctx.textAlign = "center";
  ctx.fillText(formatHrLabel(points[0]), padding, height - padding + 36);
  ctx.fillText(formatHrLabel(points[points.length - 1]), width - padding / 2, height - padding + 36);

  return { coords };
}

function formatHrLabel(hr) {
  // Formata data/hora do batimento para exibicao curta.
  if (!hr) return "";
  const date = hr.date ? new Date(`${hr.date}T${hr.time || "00:00"}`) : hr.created_at ? new Date(hr.created_at) : null;
  if (!date || Number.isNaN(date.getTime())) return hr.date || "";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function renderHistoryTable(points) {
  // Monta tabela resumida com ultimos registros.
  if (!points.length) return "";
  const latestFirst = [...points].sort((a, b) => b.ts - a.ts).slice(0, 10);
  let html = '<table class="table compact"><thead><tr><th>Data</th><th>Hora</th><th>BPM</th><th>Notas</th></tr></thead><tbody>';
  latestFirst.forEach((row) => {
    const dateLabel = row.date ? new Date(row.date).toLocaleDateString("pt-BR") : "";
    html += `<tr><td>${dateLabel}</td><td>${row.time || "-"}</td><td>${row.bpm}</td><td>${row.notes || ""}</td></tr>`;
  });
  html += "</tbody></table>";
  return html;
}

function filterHeartrates(list, range) {
  // Filtra pontos por dia, semana ou mes a partir do fim.
  if (!Array.isArray(list) || !list.length) return [];
  const lastTs = list[list.length - 1].ts;
  const dayMs = 24 * 60 * 60 * 1000;
  const span = range === "day" ? dayMs : range === "week" ? 7 * dayMs : range === "month" ? 30 * dayMs : null;
  if (!span) return list;
  const start = lastTs - span;
  return list.filter((item) => item.ts >= start);
}

function labelRange(range) {
  // Descreve o periodo escolhido para o grafico.
  if (range === "day") return "dia";
  if (range === "week") return "semana";
  if (range === "month") return "mes";
  return "periodo";
}

function attachHoverTooltip(canvas, points, coords, target) {
  // Atualiza tooltip conforme mouse percorre o grafico.
  if (!canvas || !points.length || !coords.length || !target) return;
  const handleMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    let nearestIdx = 0;
    let nearestDist = Infinity;
    coords.forEach((pt, idx) => {
      const dist = Math.abs(pt.x - x);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = idx;
      }
    });
    const point = points[nearestIdx];
    target.innerText = `BPM: ${point.bpm} | Data: ${formatHrLabel(point)}`;
  };
  const handleLeave = () => {
    target.innerText = "Passe o mouse para ver BPM e data.";
  };
  canvas.onmousemove = handleMove;
  canvas.onmouseleave = handleLeave;
}

async function importHeartrateFile(file) {
  // Lê arquivo CSV/JSON e envia os registros para o backend.
  const text = await file.text();
  let records = [];
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".json")) {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) records = parsed;
    else if (Array.isArray(parsed.records)) records = parsed.records;
  } else {
    records = parseHeartrateCsv(text);
  }
  if (!records.length) throw new Error("Nenhum registro valido encontrado.");
  const resp = await fetch("/api/heartrates/import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ records }),
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error || "Falha ao importar.");
  return data;
}

function parseHeartrateCsv(text) {
  // Converte texto CSV simples em objetos de batimento.
  if (!text) return [];
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (rows.length <= 1) return [];
  const headers = rows[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = (key) => headers.indexOf(key);
  const patientIdx = idx("patient_id");
  const dateIdx = idx("date");
  const timeIdx = idx("time");
  const bpmIdx = idx("bpm");
  const notesIdx = idx("notes");
  const items = [];
  for (let i = 1; i < rows.length; i += 1) {
    const cells = rows[i].split(",").map((c) => c.trim());
    const patientId = patientIdx >= 0 ? Number(cells[patientIdx]) : NaN;
    const date = dateIdx >= 0 ? cells[dateIdx] : "";
    const time = timeIdx >= 0 ? cells[timeIdx] : "";
    const bpm = bpmIdx >= 0 ? Number(cells[bpmIdx]) : NaN;
    const notes = notesIdx >= 0 ? cells[notesIdx] : "";
    if (Number.isNaN(patientId) || !date || Number.isNaN(bpm)) continue;
    items.push({ patient_id: patientId, date, time, bpm, notes });
  }
  return items;
}

async function triggerHeartrateReport(target) {
  // Pede ao backend um relatorio de batimentos feito pela IA.
  const resp = await fetch("/api/report/heartrate-analysis", { method: "POST" });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error || "Falha ao gerar relatorio.");
  if (target) {
    target.innerHTML = "";
    target.appendChild(el("pre", { class: "ia-report" }, data.analysis || "Relatorio gerado."));
    if (data.download) {
      target.appendChild(el("a", { href: data.download, download: "heartrate-report.md" }, "Baixar arquivo .md"));
    }
  }
  return data;
}
