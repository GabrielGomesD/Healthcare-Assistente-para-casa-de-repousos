// Tela de medicamentos: listar, cadastrar, editar e remover de forma simples.
import { apiDelete, apiGet, apiPost, apiPut } from "../lib/api.js";
import { clear, el } from "../lib/dom.js";
import { emit } from "../lib/events.js";

export function renderMedications({ root }) {
  // Monta tela de medicacoes e formulario de tarefas diarias.
  clear(root);

  // Card principal da pagina.
  const card = el("div", { class: "card" });
  card.appendChild(el("h2", {}, "Medicações e tarefas"));
  card.appendChild(el("p", { class: "sub" }, "Cadastre medicações e acompanhe as tarefas diárias agendadas."));

  // Formulario para incluir ou editar medicacao.
  const form = el(
    "form",
    { id: "med-form", class: "med-form" },
    `
    <input name="name" placeholder="Nome da medicação" required />
    <input name="dosage" placeholder="Dosagem (ex: 500mg)" />
    <select name="form" required>
      <option value="">Selecione a forma farmaceutica</option>
      <option value="Comprimido">Comprimido</option>
      <option value="Cápsula">Capsula</option>
      <option value="Solução oral (liquido)">Solução oral (liquido)</option>
      <option value="Gotas">Gotas</option>
      <option value="Comprimido revestido">Comprimido revestido</option>
    </select>
    <input name="notes" placeholder="Observações" />
    <div class="form-actions">
      <button type="submit" id="med-submit">Cadastrar</button>
      <button type="button" id="med-cancel" class="ghost-btn" style="display:none;">Cancelar edição</button>
    </div>
  `,
  );
  const status = el("div", { id: "med-form-status", class: "form-status" });
  form.appendChild(status);
  card.appendChild(form);

  // Area onde a tabela de medicacoes sera exibida.
  const listHolder = el("div", { id: "meds-list" }, "Carregando...");
  card.appendChild(listHolder);
  root.appendChild(card);

  const tasksCard = el("div", { class: "card" });
  tasksCard.appendChild(el("h2", {}, "Cadastrar tarefa diária"));
  tasksCard.appendChild(el("p", { class: "sub" }, "Salve tarefas genericas para usar depois no calendario."));
  const taskForm = el(
    "form",
    { id: "task-form", class: "med-form" },
    `
    <input name="name" placeholder="Nome da tarefa (ex: Banho, Caminhada)" required />
    <input name="notes" placeholder="Observacoes (opcional)" />
    <div class="form-actions">
      <button type="submit">Salvar tarefa</button>
    </div>
  `,
  );
  const taskStatus = el("div", { class: "form-status" });
  taskForm.appendChild(taskStatus);
  tasksCard.appendChild(taskForm);
  root.appendChild(tasksCard);

  
  // Estado para saber se estamos editando ou criando.
  const state = { editId: null };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    await submitMedication(form, state, listHolder);
  });

  form.querySelector("#med-cancel").addEventListener("click", () =>
    resetMedicationForm(form, state, "Edição cancelada."),
  );

  resetMedicationForm(form, state, "");
  loadMedications(listHolder, form, state);
  setupTaskForm(taskForm, taskStatus);
}

// Busca medicacoes e monta tabela.
async function loadMedications(container, form, state) {
  // Carrega lista de medicacoes e cria tabela de acoes.
  container.innerHTML = "Carregando...";
  try {
    const meds = await apiGet("/api/medications");
    const sorted = [...meds].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    if (!sorted.length) {
      container.innerHTML = "<p>Nenhuma medicação cadastrada.</p>";
      return;
    }
    const table = document.createElement("table");
    table.className = "table";
    table.innerHTML = `
      <thead><tr><th>Nome</th><th>Dosagem</th><th>Forma farmaceutica</th><th>Observações</th><th>Ações</th></tr></thead>
      <tbody></tbody>
    `;
    const tbody = table.querySelector("tbody");
    sorted.forEach((m) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${m.name || ""}</td>
        <td>${m.dosage || ""}</td>
        <td>${m.form || ""}</td>
        <td>${m.notes || ""}</td>
        <td>
          <button class="btn-edit-med" data-id="${m.id}">Editar</button>
          <button class="btn-delete-med" data-id="${m.id}">Excluir</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
    container.innerHTML = "";
    container.appendChild(table);

    // Botoes de excluir.
    container.querySelectorAll(".btn-delete-med").forEach((btn) =>
      btn.addEventListener("click", async () => {
        if (!confirm("Deseja excluir esta medicação?")) return;
        try {
          await apiDelete(`/api/medications/${btn.dataset.id}`);
          if (state.editId === btn.dataset.id) resetMedicationForm(form, state, "Medicação removida.");
          emit("data-change", { entity: "medications" });
          await loadMedications(container, form, state);
        } catch (err) {
          alert("Erro ao excluir: " + err.message);
        }
      }),
    );

    // Botoes de editar.
    container.querySelectorAll(".btn-edit-med").forEach((btn) =>
      btn.addEventListener("click", () => {
        const med = meds.find((item) => String(item.id) === btn.dataset.id);
        if (!med) return;
        setMedicationFormEditing(form, state, med);
      }),
    );
  } catch (err) {
    container.innerHTML = "Erro ao carregar medicações.";
  }
}

async function setupTaskForm(form, statusNode) {
  // Salva tarefa no banco de tarefas (usada depois no calendario).
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    const name = (fd.get("name") || "").trim();
    const notes = fd.get("notes");
    if (!name) {
      statusNode.innerText = "Informe o nome da tarefa.";
      return;
    }
    try {
      statusNode.innerText = "Salvando tarefa...";
      await apiPost("/api/tasks", { name, notes });
      statusNode.innerText = "Tarefa salva. Use o calendario para atribuir a um paciente.";
      form.reset();
    } catch (err) {
      statusNode.innerText = "Erro ao salvar tarefa.";
    }
  });
}

// Envia criacao ou atualizacao ao backend.
async function submitMedication(form, state, container) {
  // Envia dados do formulario (criar/editar) para o backend.
  const fd = new FormData(form);
  const payload = Object.fromEntries(fd.entries());
  const submitBtn = form.querySelector("#med-submit");
  const status = form.querySelector("#med-form-status");
  submitBtn.disabled = true;
  submitBtn.innerText = state.editId ? "Salvando..." : "Cadastrando...";
  status.innerText = "";
  try {
    if (state.editId) {
      await apiPut(`/api/medications/${state.editId}`, payload);
      status.innerText = "Medicação atualizada.";
    } else {
      await apiPost("/api/medications", payload);
      status.innerText = "Medicação cadastrada.";
    }
    emit("data-change", { entity: "medications" });
    resetMedicationForm(form, state, status.innerText);
    await loadMedications(container, form, state);
  } catch (err) {
    status.innerText = "Erro: " + err.message;
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerText = state.editId ? "Salvar alterações" : "Cadastrar";
  }
}

// Volta o formulario para estado inicial.
function resetMedicationForm(form, state, message) {
  // Volta o formulario para estado inicial.
  state.editId = null;
  form.reset();
  form.querySelector("#med-submit").innerText = "Cadastrar";
  form.querySelector("#med-cancel").style.display = "none";
  form.querySelector("#med-form-status").innerText = message || "";
}

// Preenche o formulario para edicao.
function setMedicationFormEditing(form, state, med) {
  // Preenche o formulario com dados da medicacao escolhida.
  state.editId = String(med.id);
  form.elements.name.value = med.name || "";
  form.elements.dosage.value = med.dosage || "";
  form.elements.form.value = med.form || "";
  form.elements.notes.value = med.notes || "";
  form.querySelector("#med-submit").innerText = "Salvar alterações";
  form.querySelector("#med-cancel").style.display = "inline-flex";
  form.querySelector("#med-form-status").innerText = `Editando medicação #${state.editId}`;
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}
