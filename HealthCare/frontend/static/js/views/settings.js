import { apiGet, apiPost, apiPut, apiDelete } from "../lib/api.js";
import { clear, el } from "../lib/dom.js";

export function renderSettings({ root }) {
  // Controla roteamento interno das configuracoes.
  clear(root);
  const renderMenu = () => {
    clear(root);
    const card = el("div", { class: "card settings-menu" });
    card.appendChild(el("h2", {}, "Configuracoes"));
    card.appendChild(el("p", { class: "sub" }, "Escolha o que deseja configurar."));
    const options = el("div", { class: "settings-options" });
    [
      { key: "ai", label: "Inteligencia artificial" },
      { key: "collab", label: "Colaboradores" },
      { key: "theme", label: "Tema" },
    ].forEach((item) => {
      const btn = el("button", { class: "settings-option", "data-key": item.key }, item.label);
      btn.addEventListener("click", () => renderSection(item.key));
      options.appendChild(btn);
    });
    card.appendChild(options);
    root.appendChild(card);
  };

  const renderSection = (key) => {
    clear(root);
    const back = el("button", { class: "ghost-btn settings-back" }, "Voltar");
    back.addEventListener("click", () => renderMenu());
    const sectionCard =
      key === "ai" ? renderAISettings() : key === "collab" ? renderCollaborators() : renderThemeSettings();
    root.appendChild(el("div", { class: "settings-section" }, [back, sectionCard]));
  };

  renderMenu();
}

function renderAISettings() {
  // Formulario para salvar chave e prompts da IA.
  const card = el("div", { class: "card" });
  card.appendChild(el("h2", {}, "Inteligencia artificial"));
  card.appendChild(el("p", { class: "sub" }, "Atualize a chave da OpenAI e personalize os prompts de relatorio."));

  const form = el("form", { class: "settings-form" });
  form.innerHTML = `
    <label>Chave da OpenAI
      <div class="secret-row">
        <input type="password" name="openai_api_key" placeholder="********" autocomplete="off" />
        <button type="button" class="ghost-btn" id="btn-reveal-key">Revelar</button>
      </div>
    </label>
    <label>Prompt do relatorio geral
      <textarea name="general_report_prompt" rows="8" placeholder="Descreva o formato do relatorio"></textarea>
    </label>
    <label>Prompt do relatorio de batimentos
      <textarea name="heartrate_report_prompt" rows="6" placeholder="Descreva como quer o relatorio de batimentos"></textarea>
    </label>
    <div class="form-actions">
      <button type="submit">Salvar configuracoes</button>
    </div>
  `;
  const status = el("div", { class: "form-status" });
  form.appendChild(status);
  card.appendChild(form);

  const revealBtn = form.querySelector("#btn-reveal-key");
  revealBtn.addEventListener("click", () => {
    const input = form.elements.openai_api_key;
    const code = prompt("Digite a senha de 4 digitos para revelar (1356)");
    if (code !== "1356") {
      alert("Senha incorreta.");
      return;
    }
    input.type = input.type === "password" ? "text" : "password";
    revealBtn.innerText = input.type === "password" ? "Revelar" : "Ocultar";
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.innerText = "Salvando...";
    const fd = new FormData(form);
    try {
      await apiPost("/api/settings", {
        openai_api_key: fd.get("openai_api_key"),
        general_report_prompt: fd.get("general_report_prompt"),
        heartrate_report_prompt: fd.get("heartrate_report_prompt"),
      });
      status.innerText = "Configuracoes salvas.";
    } catch (err) {
      status.innerText = "Erro ao salvar: " + err.message;
    }
  });

  loadSettings(form, status);
  return card;
}

function renderCollaborators() {
  // Area para cadastrar e listar colaboradores.
  const collabCard = el("div", { class: "card" });
  collabCard.appendChild(el("h2", {}, "Colaboradores"));
  collabCard.appendChild(
    el("p", { class: "sub" }, "Cadastre colaboradores para usar na escala de cuidadores (dashboard)."),
  );
  const actionsRow = el("div", { class: "form-actions" });
  const openBtn = el("button", { class: "ghost-btn" }, "Cadastrar colaborador");
  actionsRow.appendChild(openBtn);
  const collabStatus = el("div", { class: "form-status" });
  const collabList = el("div", { id: "collab-list" }, "Carregando...");
  collabCard.appendChild(actionsRow);
  collabCard.appendChild(collabStatus);
  collabCard.appendChild(collabList);

  const listCallbacks = {
    onEdit: (collab) => openCollabModal(collab, collabList, collabStatus, listCallbacks),
    onRemove: (collab) =>
      confirmDialog({
        title: "Remover colaborador",
        message: `Tem certeza que deseja remover ${collab.name || "o colaborador"}?`,
        confirmLabel: "Remover",
        onConfirm: async () => {
          try {
            await apiDelete(`/api/collaborators/${collab.id}`);
            collabStatus.innerText = "Colaborador removido.";
            renderCollaboratorsList(collabList, collabStatus, listCallbacks);
          } catch (err) {
            collabStatus.innerText = "Erro ao remover colaborador.";
          }
        },
      }),
  };

  openBtn.addEventListener("click", () => openCollabModal(null, collabList, collabStatus, listCallbacks));

  renderCollaboratorsList(collabList, collabStatus, listCallbacks);
  return collabCard;
}

function renderThemeSettings() {
  // Seletor simples de tema claro/escuro.
  const card = el("div", { class: "card" });
  card.appendChild(el("h2", {}, "Tema"));
  card.appendChild(el("p", { class: "sub" }, "Altere entre tema claro e escuro."));
  const current = loadTheme();
  const form = el("div", { class: "theme-form" });
  const light = el("label", { class: "theme-option" }, [
    el("input", { type: "radio", name: "theme", value: "light", checked: current === "light" }),
    el("span", {}, "Claro"),
  ]);
  const dark = el("label", { class: "theme-option" }, [
    el("input", { type: "radio", name: "theme", value: "dark", checked: current !== "light" }),
    el("span", {}, "Escuro"),
  ]);
  form.appendChild(light);
  form.appendChild(dark);
  card.appendChild(form);

  form.querySelectorAll("input[name='theme']").forEach((radio) =>
    radio.addEventListener("change", (ev) => {
      const val = ev.target.value === "light" ? "light" : "dark";
      saveTheme(val);
      applyTheme(val);
    }),
  );

  applyTheme(current);
  return card;
}

async function loadSettings(form, status) {
  // Busca configuracoes atuais e preenche o formulario.
  status.innerText = "Carregando...";
  try {
    const data = await apiGet("/api/settings");
    if (form.elements.openai_api_key) {
      form.elements.openai_api_key.value = data.openai_api_key || "";
    }
    if (form.elements.general_report_prompt) {
      form.elements.general_report_prompt.value = data.general_report_prompt || "";
    }
    if (form.elements.heartrate_report_prompt) {
      form.elements.heartrate_report_prompt.value = data.heartrate_report_prompt || "";
    }
    status.innerText = "Pronto.";
  } catch (err) {
    status.innerText = "Erro ao carregar configuracoes: " + err.message;
  }
}

async function renderCollaboratorsList(container, statusNode, { onEdit, onRemove } = {}) {
  // Monta tabela com colaboradores e acoes.
  container.innerHTML = "Carregando colaboradores...";
  let list = [];
  try {
    list = await apiGet("/api/collaborators");
  } catch (err) {
    container.innerHTML = "Erro ao carregar colaboradores.";
    return;
  }
  if (!list.length) {
    container.innerHTML = '<div class="empty-state">Nenhum colaborador cadastrado.</div>';
    return;
  }
  const sorted = [...list].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  const table = document.createElement("table");
  table.className = "table";
  table.innerHTML = `
    <thead><tr><th>Nome</th><th>E-mail</th><th>Telefone</th><th>Observacoes</th><th>Acoes</th></tr></thead>
    <tbody></tbody>
  `;
  const tbody = table.querySelector("tbody");
  sorted.forEach((collab) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${collab.name || ""}</td>
      <td>${collab.email || ""}</td>
      <td>${collab.phone || ""}</td>
      <td>${collab.notes || ""}</td>
      <td>
        <button class="btn-detail">Editar</button>
        <button class="btn-delete">Remover</button>
      </td>
    `;
    const [editBtn, delBtn] = tr.querySelectorAll("button");
    editBtn.addEventListener("click", () => onEdit && onEdit(collab));
    delBtn.addEventListener("click", () => onRemove && onRemove(collab));
    tbody.appendChild(tr);
  });
  container.innerHTML = "";
  container.appendChild(table);
}

function loadTheme() {
  // Lê tema salvo no localStorage ou usa escuro.
  try {
    const val = localStorage.getItem("theme");
    return val || "dark";
  } catch (err) {
    return "dark";
  }
}

function saveTheme(val) {
  // Persiste o tema escolhido.
  localStorage.setItem("theme", val);
}

export function applyTheme(val) {
  // Ajusta data-attribute no body para trocar estilos.
  const theme = val === "light" ? "light" : "dark";
  document.body.dataset.theme = theme;
}

function openCollabModal(collab, listContainer, statusNode, callbacks) {
  // Abre modal para criar ou editar colaborador.
  const overlay = el("div", { class: "sos-overlay" });
  const modal = el("div", { class: "sos-modal wide-modal" });
  const title = collab ? "Editar colaborador" : "Novo colaborador";
  modal.innerHTML = `
    <div class="sos-header">
      <h3>${title}</h3>
      <button class="ghost-btn" type="button" id="collab-close">Fechar</button>
    </div>
    <form id="collab-form" class="patient-modal-form">
      <input name="name" placeholder="Nome completo" required value="${collab?.name || ""}" />
      <input name="age" type="number" min="0" placeholder="Idade" value="${collab?.age || ""}" />
      <input name="cpf" placeholder="CPF" value="${collab?.cpf || ""}" />
      <input name="email" type="email" placeholder="E-mail" value="${collab?.email || ""}" />
      <input name="phone" placeholder="Telefone" value="${collab?.phone || ""}" />
      <input name="emergency" placeholder="Telefone emergencia" value="${collab?.emergency || ""}" />
      <input name="birth" type="date" placeholder="Data de nascimento" value="${collab?.birth || ""}" />
      <input name="address" placeholder="Endereco" value="${collab?.address || ""}" />
      <input name="notes" placeholder="Observacoes" value="${collab?.notes || ""}" />
      <div class="form-actions">
        <button type="submit">${collab ? "Salvar" : "Cadastrar"}</button>
        <button type="button" class="ghost-btn" id="collab-cancel">Cancelar</button>
      </div>
      <div class="form-status" id="collab-status"></div>
    </form>
  `;
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const form = modal.querySelector("#collab-form");
  const formStatus = modal.querySelector("#collab-status");
  const close = () => overlay.remove();

  modal.querySelector("#collab-close").addEventListener("click", close);
  modal.querySelector("#collab-cancel").addEventListener("click", close);
  overlay.addEventListener("click", (ev) => {
    if (ev.target === overlay) close();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fd = new FormData(form);
    const payload = Object.fromEntries(fd.entries());
    if (!payload.name) {
      formStatus.innerText = "Informe o nome completo.";
      return;
    }
    try {
      if (collab?.id) {
        await apiPut(`/api/collaborators/${collab.id}`, payload);
        formStatus.innerText = "Colaborador atualizado.";
      } else {
        await apiPost("/api/collaborators", payload);
        formStatus.innerText = "Colaborador salvo.";
      }
      await renderCollaboratorsList(listContainer, statusNode, callbacks);
      close();
    } catch (err) {
      formStatus.innerText = "Erro ao salvar colaborador.";
    }
  });
}

function confirmDialog({ title, message, confirmLabel = "Confirmar", onConfirm }) {
  // Mostra dialogo de confirmacao simples com callback.
  const overlay = el("div", { class: "sos-overlay" });
  const modal = el("div", { class: "sos-modal" });
  modal.innerHTML = `
    <div class="sos-header">
      <h3>${title}</h3>
      <button class="ghost-btn" type="button" id="confirm-close">Fechar</button>
    </div>
    <div class="sos-body">
      <p>${message}</p>
    </div>
    <div class="sos-actions">
      <button type="button" class="ghost-btn" id="confirm-cancel">Cancelar</button>
      <button type="button" id="confirm-remove">${confirmLabel}</button>
    </div>
  `;
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  modal.querySelector("#confirm-close").addEventListener("click", close);
  modal.querySelector("#confirm-cancel").addEventListener("click", close);
  modal.querySelector("#confirm-remove").addEventListener("click", () => {
    close();
    if (typeof onConfirm === "function") onConfirm();
  });
  overlay.addEventListener("click", (ev) => {
    if (ev.target === overlay) close();
  });
}
