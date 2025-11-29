import { clear, el } from "../lib/dom.js";

export function renderReports({ root }) {
  // Tela simples para acionar os relatorios de IA e mostrar retorno.
  clear(root);
  const grid = el("div", { class: "report-grid" });

  const generalCard = el("div", { class: "card" });
  generalCard.appendChild(el("h2", {}, "Resumo geral (IA)"));
  generalCard.appendChild(el("p", {}, "Gere um resumo com pacientes, medicações e calendário."));
  const generalBtn = el("button", { id: "btn-report-general" }, "Gerar resumo geral");
  const generalOutput = el("div", { id: "general-report-output", class: "report-output" });
  generalCard.appendChild(generalBtn);
  generalCard.appendChild(generalOutput);

  const hrCard = el("div", { class: "card" });
  hrCard.appendChild(el("h2", {}, "Relatório de batimentos (IA)"));
  hrCard.appendChild(el("p", {}, "Resumo focado apenas nos batimentos importados."));
  const hrBtn = el("button", { id: "btn-report-heartrate", class: "secondary" }, "Gerar relatório de batimentos");
  const hrOutput = el("div", { id: "report-heartrate-output", class: "report-output" });
  hrCard.appendChild(hrBtn);
  hrCard.appendChild(hrOutput);

  grid.appendChild(generalCard);
  grid.appendChild(hrCard);
  root.appendChild(grid);

  generalBtn.addEventListener("click", async () => {
    generalBtn.disabled = true;
    generalBtn.innerText = "Gerando...";
    generalOutput.innerText = "";
    try {
      const response = await fetch("/api/report/generate", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao gerar relatório.");
      generalOutput.innerHTML = "";
      generalOutput.appendChild(el("pre", { class: "ia-report" }, data.report || "Relatório gerado."));
      if (data.download) {
        generalOutput.appendChild(el("a", { href: data.download, download: "report.md" }, "Baixar arquivo .md"));
      }
    } catch (err) {
      generalOutput.innerText = "Erro: " + err.message;
    } finally {
      generalBtn.disabled = false;
      generalBtn.innerText = "Gerar resumo geral";
    }
  });

  hrBtn.addEventListener("click", async () => {
    hrBtn.disabled = true;
    hrBtn.innerText = "Gerando...";
    hrOutput.innerText = "";
    try {
      const response = await fetch("/api/report/heartrate-analysis", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao gerar relatório.");
      hrOutput.innerHTML = "";
      hrOutput.appendChild(el("pre", { class: "ia-report" }, data.analysis || "Relatório gerado."));
      if (data.download) {
        hrOutput.appendChild(el("a", { href: data.download, download: "heartrate-report.md" }, "Baixar arquivo .md"));
      }
    } catch (err) {
      hrOutput.innerText = "Erro: " + err.message;
    } finally {
      hrBtn.disabled = false;
      hrBtn.innerText = "Gerar relatório de batimentos";
    }
  });
}
