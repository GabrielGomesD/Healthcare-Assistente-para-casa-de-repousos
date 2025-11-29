// Pacientes: cadastro, listagem e edição dos dados clínicos.
import { apiDelete, apiGet, apiPost, apiPut } from "../lib/api.js";
import { el, clear } from "../lib/dom.js";
import { emit } from "../lib/events.js";

export function renderPatients({ root }) {
  // Chama a listagem principal de pacientes.
  showList(root);
}

function showList(root) {
  // Monta card de listagem e botao de cadastro.
  clear(root);
  const card = el("div", { class: "card" });
  card.appendChild(el("h2", {}, "Pacientes"));
  card.appendChild(el("p", { class: "sub" }, "Cadastre pacientes e edite as fichas quando necessário."));
  const openModalBtn = el("button", { class: "ghost-btn" }, "Cadastrar paciente");
  openModalBtn.addEventListener("click", () => openPatientModal(root, listHolder));

  const listHolder = el("div", { id: "patients-list" }, "Carregando...");
  card.appendChild(openModalBtn);
  card.appendChild(listHolder);
  root.appendChild(card);
  populateList(listHolder, root);
}

function openPatientModal(root, listHolder) {
  // Abre modal para cadastrar um novo paciente.
  const overlay = el("div", { class: "sos-overlay" });
  const modal = el("div", { class: "sos-modal wide-modal" });
  modal.innerHTML = `
    <div class="sos-header">
      <h3>Novo paciente</h3>
      <button class="ghost-btn" id="patient-close">Fechar</button>
    </div>
    <form id="patient-form" class="patient-modal-form">
      <input name="name" placeholder="Nome" required />
      <input name="age" placeholder="Idade" type="number" min="0" />
      <input name="room" placeholder="Quarto (número)" type="number" min="0" />
      <input name="email" placeholder="E-mail para contato" type="email" />
      <input name="phone" placeholder="Telefone para contato" />
      <input name="race" placeholder="Origem / raça" />
      <input name="diseases" placeholder="Doenças principais" />
      <input name="notes" placeholder="Observações" />
      <div class="form-actions">
        <button type="submit">Cadastrar</button>
        <button type="button" class="ghost-btn" id="patient-cancel">Cancelar</button>
      </div>
      <div class="form-status" id="patient-status"></div>
    </form>
  `;
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const form = modal.querySelector("#patient-form");
  const status = modal.querySelector("#patient-status");
  const close = () => overlay.remove();

  modal.querySelector("#patient-close").addEventListener("click", close);
  modal.querySelector("#patient-cancel").addEventListener("click", close);
  overlay.addEventListener("click", (ev) => {
    if (ev.target === overlay) close();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fd = new FormData(form);
    const room = fd.get("room");
    if (room && Number(room) < 0) {
      status.innerText = "Número do quarto não pode ser negativo.";
      return;
    }
    const payload = Object.fromEntries(fd.entries());
    if (!payload.name) {
      status.innerText = "Informe o nome do paciente.";
      return;
    }
    try {
      await apiPost("/api/patients", payload);
      emit("data-change", { entity: "patients" });
      await populateList(listHolder, root);
      close();
    } catch (err) {
      status.innerText = "Erro ao cadastrar: " + err.message;
    }
  });
}

async function populateList(container, root) {
  // Busca pacientes e renderiza a tabela principal.
  container.innerHTML = "Carregando...";
  try {
    const patients = await apiGet("/api/patients");
    if (!patients.length) {
      container.innerHTML = "<p>Nenhum paciente cadastrado.</p>";
      return;
    }
    const sorted = [...patients].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    const table = document.createElement("table");
    table.className = "table";
    table.innerHTML = `
      <thead><tr><th>Nome</th><th>Idade</th><th>Quarto</th><th>E-mail</th><th>Observações</th><th>Ações</th></tr></thead>
      <tbody></tbody>
    `;
    const tbody = table.querySelector("tbody");
    sorted.forEach((p) => {
      const outFlag = Boolean(Number(p.out_of_facility));
      const tr = document.createElement("tr");
      const status = p.out_of_facility ? " (fora - SOS)" : "";
      tr.innerHTML = `
        <td>${p.name || ""}${status}</td>
        <td>${p.age || ""}</td>
        <td>${p.room || ""}</td>
        <td>${p.email || ""}</td>
        <td>${p.notes || ""}</td>
        <td>
          <button class="btn-detail" data-id="${p.id}">Dados</button>
          ${outFlag ? `<button class="btn-return" data-id="${p.id}">Marcar retorno</button>` : ""}
          <button class="btn-delete" data-id="${p.id}">Excluir</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
    container.innerHTML = "";
    container.appendChild(table);

    container.querySelectorAll(".btn-detail").forEach((btn) =>
      btn.addEventListener("click", () => showDetail(root, btn.dataset.id)),
    );
    container.querySelectorAll(".btn-delete").forEach((btn) =>
      btn.addEventListener("click", async () => {
        if (!confirm("Deseja realmente excluir este paciente?")) return;
        try {
          await apiDelete(`/api/patients/${btn.dataset.id}`);
          emit("data-change", { entity: "patients" });
          await populateList(container, root);
        } catch (err) {
          alert("Erro ao excluir: " + err.message);
        }
      }),
    );
    container.querySelectorAll(".btn-return").forEach((btn) =>
      btn.addEventListener("click", async () => {
        try {
          await apiPost(`/api/patients/${btn.dataset.id}/return`);
          emit("data-change", { entity: "patients" });
          await populateList(container, root);
        } catch (err) {
          alert("Erro ao marcar retorno: " + err.message);
        }
      }),
    );
  } catch (err) {
    container.innerHTML = "Erro ao carregar pacientes.";
    console.error(err);
  }
}

async function showDetail(root, id) {
  // Exibe detalhes e formulario de edicao de um paciente.
  clear(root);
  root.innerText = "Carregando...";
  try {
    const patient = await apiGet(`/api/patients/${id}`);
    if (!patient) {
      root.innerText = "Paciente não encontrado.";
      return;
    }
    const card = el("div", { class: "card patient-detail-card" });
    if (patient.out_of_facility) {
      const banner = el("div", { class: "sub" }, "Paciente fora da clínica (marcado em SOS).");
      const backBtn = el("button", { class: "ghost-btn" }, "Marcar retorno à clínica");
      backBtn.addEventListener("click", async () => {
        try {
          await apiPost(`/api/patients/${id}/return`);
          emit("data-change", { entity: "patients" });
          showDetail(root, id);
        } catch (err) {
          alert("Erro ao marcar retorno: " + err.message);
        }
      });
      card.appendChild(el("div", { class: "detail-actions" }, [banner, backBtn]));
    }
    const backBtn = el("button", { class: "ghost-btn" }, "Voltar para lista");
    backBtn.addEventListener("click", () => showList(root));

    card.appendChild(el("div", { class: "detail-actions" }, [backBtn]));
    card.appendChild(el("h2", {}, patient.name || "Paciente"));

    const infoGrid = el("div", { class: "patient-detail-grid" });
    [
      ["Idade", "age"],
      ["Quarto", "room"],
      ["E-mail", "email"],
      ["Telefone", "phone"],
      ["Origem", "race"],
      ["Doenças", "diseases"],
    ].forEach(([label, key]) => {
      infoGrid.appendChild(
        el("div", { class: "info-box" }, `<span>${label}</span><strong data-field="${key}">${patient[key] || "-"}</strong>`),
      );
    });
    card.appendChild(infoGrid);

    const notes = el(
      "div",
      { class: "patient-notes" },
      `
      <h4>Observações</h4>
      <p class="notes-body">${patient.notes || "Sem observações registradas."}</p>
    `,
    );
    card.appendChild(notes);

    const form = el(
      "form",
      { class: "patient-detail-form" },
      `
      <label>Nome<input name="name" required value="${patient.name || ""}" /></label>
      <label>Idade<input name="age" type="number" value="${patient.age || ""}" /></label>
      <label>Quarto<input name="room" type="number" min="0" value="${patient.room || ""}" /></label>
      <label>E-mail<input name="email" type="email" value="${patient.email || ""}" /></label>
      <label>Telefone<input name="phone" value="${patient.phone || ""}" /></label>
      <label>Origem<input name="race" value="${patient.race || ""}" /></label>
      <label>Doenças<input name="diseases" value="${patient.diseases || ""}" /></label>
      <label>Notas<textarea name="notes" rows="3">${patient.notes || ""}</textarea></label>
      <div class="patient-detail-actions">
        <button type="submit">Salvar alterações</button>
        <button type="button" class="ghost-btn" id="detail-back">Voltar</button>
      </div>
    `,
    );
    const status = el("div", { class: "form-status" });
    form.appendChild(status);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const fd = new FormData(form);
      const room = fd.get("room");
      if (room && Number(room) < 0) {
        status.innerText = "Número do quarto não pode ser negativo.";
        return;
      }
      const payload = Object.fromEntries(fd.entries());
      try {
        await apiPut(`/api/patients/${id}`, payload);
        emit("data-change", { entity: "patients" });
        status.innerText = "Dados atualizados.";
        showDetail(root, id);
      } catch (err) {
        status.innerText = "Erro ao salvar: " + err.message;
      }
    });
    form.querySelector("#detail-back").addEventListener("click", () => showList(root));

    card.appendChild(form);
    root.innerHTML = "";
    root.appendChild(card);
  } catch (err) {
    root.innerText = "Erro ao carregar paciente.";
  }
}
