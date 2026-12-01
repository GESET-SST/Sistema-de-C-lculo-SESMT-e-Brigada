// Interface: lê os campos, chama os cálculos e mostra o resultado. Nada é guardado.

import { calcularOrganizacao } from "./sesmt.js";
import { criarSeletorCnae } from "./seletor-cnae.js";
import { relatorioSesmt, relatorioBrigada } from "./relatorio.js";
import { calcularBrigada, OCUPACOES, TIPOS_EVENTO, buscarOcupacao, codigo } from "./brigada.js";
import { valido as cnpjValido, formatar as formatarCnpj } from "./cnpj.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => Number(String(v ?? "").replace(/\./g, "").replace(",", ".")) || 0;
const fmt = (n) => Number(n).toLocaleString("pt-BR");
const MAX_FILIAIS = 10;
const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

const relatorios = { sesmt: "", brigada: "" };
const seletores = new WeakMap(); // unidade -> { principal, preponderante }

// ---------------- Abas ----------------
$$(".abas button").forEach((b) => b.addEventListener("click", () => {
  $$(".abas button").forEach((x) => x.setAttribute("aria-selected", x === b));
  $$(".painel").forEach((p) => (p.hidden = p.id !== b.dataset.aba));
}));

// ---------------- SESMT: unidades ----------------
function nomesUnidades() {
  return $$(".unidade").map((u, i) => $(".u-nome", u).value.trim() || (i === 0 ? "Matriz" : `Filial ${i}`));
}

function atualizarResponsaveis() {
  const nomes = nomesUnidades();
  $$(".unidade").forEach((u, i) => {
    const sel = $(".u-resp", u);
    const atual = sel.value;
    sel.innerHTML = `<option value="">Automático (a maior com SESMT próprio)</option>` +
      nomes.filter((_, j) => j !== i).map((n) => `<option ${n === atual ? "selected" : ""}>${esc(n)}</option>`).join("");
  });
  const filiais = $$(".unidade").length - 1;
  $("#addUnidade").disabled = filiais >= MAX_FILIAIS;
  $("#limiteFiliais").textContent = `${filiais} de ${MAX_FILIAIS} filiais.`;
}

function adicionarUnidade() {
  const i = $$(".unidade").length;
  const ehMatriz = i === 0;
  const div = document.createElement("div");
  div.className = "unidade";
  div.innerHTML = `
    <div class="unidade-topo"><strong>${ehMatriz ? "Matriz" : `Filial ${i}`}</strong>${ehMatriz ? "" : `<button type="button" class="link u-remover">Remover</button>`}</div>
    <label>Nome da unidade</label><input class="u-nome" placeholder="${ehMatriz ? "Matriz" : `Filial ${i}`}">
    <div class="grid3">
      <div><label>CNPJ</label><input class="u-cnpj" inputmode="numeric" placeholder="00.000.000/0000-00"></div>
      <div><label>UF</label><select class="u-uf">${UFS.map((u) => `<option ${u === "SC" ? "selected" : ""}>${u}</option>`).join("")}</select></div>
    </div>
    <label>CNAE (atividade principal)</label><div class="u-cnae"></div>
    <div class="cnae-info u-cnae-info"></div>
    <div class="grid">
      <div><label>Trabalhadores próprios</label><input class="u-proprios" inputmode="numeric"></div>
      <div><label>Terceiros sem SESMT</label><input class="u-terceiros" inputmode="numeric" placeholder="0"></div>
    </div>
    <details class="mais">
      <summary>Mais opções</summary>
      <label>CNAE da atividade preponderante (se diferente)</label><div class="u-cnae2"></div>
      <div class="cnae-info u-cnae2-info"></div>
      <p class="dica">A atividade preponderante é a que ocupa mais trabalhadores no estabelecimento. Vale o maior grau de risco (NR-04, 4.5.1).</p>
      <label class="check"><input type="checkbox" class="u-meepp"> Microempresa ou empresa de pequeno porte</label>
      <p class="dica">ME/EPP de grau de risco 1 ou 2 contam metade dos trabalhadores (4.5.3.1).</p>
      <label>Se não tiver SESMT próprio, quem atende esta unidade?</label><select class="u-resp"></select>
    </details>`;
  $("#unidades").appendChild(div);
  const mostrarGr = (saida) => (c) => { saida.innerHTML = c ? `<span class="gr">Grau de risco ${c.gr}</span>` : ""; };
  seletores.set(div, {
    principal: criarSeletorCnae($(".u-cnae", div), { aoMudar: mostrarGr($(".u-cnae-info", div)) }),
    preponderante: criarSeletorCnae($(".u-cnae2", div), { aoMudar: mostrarGr($(".u-cnae2-info", div)), placeholder: "Mesma da principal" }),
  });
  $(".u-nome", div).addEventListener("input", atualizarResponsaveis);
  $(".u-cnpj", div).addEventListener("blur", (e) => {
    if (!e.target.value.trim()) return e.target.classList.remove("invalido");
    e.target.value = formatarCnpj(e.target.value);
    e.target.classList.toggle("invalido", !cnpjValido(e.target.value));
  });
  $(".u-remover", div)?.addEventListener("click", () => {
    div.remove();
    $$(".unidade").forEach((u, j) => { if (j > 0) { $(".unidade-topo strong", u).textContent = `Filial ${j}`; $(".u-nome", u).placeholder = `Filial ${j}`; } });
    atualizarResponsaveis();
  });
  atualizarResponsaveis();
}

function lerUnidades() {
  const nomes = nomesUnidades();
  return $$(".unidade").map((u, i) => ({
    nome: nomes[i],
    cnpj: $(".u-cnpj", u).value,
    uf: $(".u-uf", u).value,
    cnae: seletores.get(u).principal.valor,
    cnaePreponderante: seletores.get(u).preponderante.valor || null,
    proprios: num($(".u-proprios", u).value),
    terceiros: num($(".u-terceiros", u).value),
    meEpp: $(".u-meepp", u).checked,
    responsavel: $(".u-resp", u).value || null,
  }));
}

function barraImpressao(qual) {
  const outro = qual === "sesmt" ? "brigada" : "sesmt";
  return `<div class="acoes">
    <button type="button" class="sec" data-imprimir="${qual}">Imprimir / salvar PDF</button>
    ${relatorios[outro] ? `<button type="button" class="sec" data-imprimir="ambos">Imprimir SESMT + Brigada</button>` : ""}
  </div>`;
}

function atualizarBarras() {
  for (const qual of ["sesmt", "brigada"]) {
    const alvo = $(`#res${qual === "sesmt" ? "Sesmt" : "Brigada"} .acoes`);
    if (alvo) alvo.outerHTML = barraImpressao(qual);
  }
}

function renderSesmt(r) {
  const semCnae = r.unidades.filter((u) => !u.cnae);
  if (!r.grupos.length) {
    const msg = semCnae.length ? "Selecione o CNAE da unidade." : "Informe o número de trabalhadores.";
    $("#resSesmt").innerHTML = `<div class="msg erro">${msg}</div>`;
    relatorios.sesmt = "";
    return;
  }
  relatorios.sesmt = relatorioSesmt(r);
  $("#resSesmt").innerHTML = relatorios.sesmt + barraImpressao("sesmt");
  atualizarBarras();
  $("#resSesmt").scrollIntoView({ behavior: "smooth", block: "start" });
}

$("#addUnidade").addEventListener("click", adicionarUnidade);
$("#calcSesmt").addEventListener("click", () => renderSesmt(calcularOrganizacao(lerUnidades())));
adicionarUnidade();

// ---------------- Brigada ----------------
const grupos = [...new Set(OCUPACOES.map((o) => o.grupo))];
const ordenar = (a, b) => a.sigla.localeCompare(b.sigla, "pt-BR", { numeric: true });
$("#bOcupacao").innerHTML = `<option value="">Selecione a ocupação</option>` + grupos.map((g) =>
  `<optgroup label="${esc(g)}">${OCUPACOES.filter((o) => o.grupo === g).sort(ordenar).map((o) =>
    `<option value="${o.sigla}">${esc(o.sigla)} · ${esc(o.descricao.split(":")[0].replace(/^[A-M]-\d+\s*/, ""))}</option>`).join("")}</optgroup>`).join("");
$("#bTipoEvento").innerHTML = TIPOS_EVENTO.map((t) => `<option value="${t.id}">${esc(t.nome)}</option>`).join("");

function adicionarTurno(nome = "") {
  const div = document.createElement("div");
  div.className = "turno";
  div.innerHTML = `<div><label>Turno</label><input class="t-nome" value="${esc(nome)}" placeholder="Ex.: Diurno"></div>
    <div><label>População fixa</label><input class="t-pop" inputmode="numeric"></div>
    <button type="button" class="link" title="Remover turno">✕</button>`;
  $("button", div).addEventListener("click", () => { if ($$(".turno").length > 1) div.remove(); });
  $("#turnos").appendChild(div);
}

function atualizarCamposOcupacao() {
  const o = buscarOcupacao($("#bOcupacao").value);
  const cod = o ? codigo(o.sigla) : "";
  $("#bOcupDesc").textContent = o ? o.descricao : "";
  $("#campoArea").hidden = !["C3", "I2", "I3"].includes(cod);
  $("#campoTunel").hidden = cod !== "M1";
  if (["F6", "F11"].includes(cod)) { $("#bEhEvento").checked = true; $("#bTipoEvento").value = "edificacaoF6F11"; }
  $("#campoEvento").hidden = !$("#bEhEvento").checked;
}
$("#bOcupacao").addEventListener("change", atualizarCamposOcupacao);
$("#bEhEvento").addEventListener("change", atualizarCamposOcupacao);
$("#addTurno").addEventListener("click", () => adicionarTurno());
$("#bCnpj").addEventListener("blur", (e) => {
  if (!e.target.value.trim()) return e.target.classList.remove("invalido");
  e.target.value = formatarCnpj(e.target.value);
  e.target.classList.toggle("invalido", !cnpjValido(e.target.value));
});
adicionarTurno("Diurno");
adicionarTurno("Noturno");

function renderBrigada() {
  const sigla = $("#bOcupacao").value;
  if (!sigla) { $("#resBrigada").innerHTML = `<div class="msg erro">Selecione a ocupação.</div>`; relatorios.brigada = ""; return; }
  const ehEvento = $("#bEhEvento").checked;
  const r = calcularBrigada({
    ocupacao: sigla,
    turnos: $$(".turno").map((t) => ({ nome: $(".t-nome", t).value.trim(), populacao: num($(".t-pop", t).value) })),
    sprinkler: $("#bSprinkler").checked,
    area: num($("#bArea").value),
    comprimentoTunel: num($("#bTunel").value),
    tipoEvento: ehEvento ? $("#bTipoEvento").value : null,
    publico: ehEvento ? num($("#bPublico").value) : 0,
    circulacao: num($("#bCirculacao").value),
  });
  const cnpj = $("#bCnpj").value.trim();
  const avisoCnpj = cnpj && !cnpjValido(cnpj) ? `<div class="msg aviso">CNPJ ${esc(cnpj)} parece inválido (dígitos não conferem).</div>` : "";
  relatorios.brigada = relatorioBrigada(r, {
    empresa: $("#bEmpresa").value.trim(), cnpj,
    area: $("#campoArea").hidden ? 0 : num($("#bArea").value),
    tunel: $("#campoTunel").hidden ? 0 : num($("#bTunel").value),
    publico: ehEvento ? num($("#bPublico").value) : 0,
    circulacao: num($("#bCirculacao").value),
  });
  $("#resBrigada").innerHTML = avisoCnpj + relatorios.brigada + barraImpressao("brigada");
  atualizarBarras();
  $("#resBrigada").scrollIntoView({ behavior: "smooth", block: "start" });
}
$("#calcBrigada").addEventListener("click", renderBrigada);

// ---------------- Impressão ----------------
document.addEventListener("click", (e) => {
  const qual = e.target.dataset?.imprimir;
  if (!qual) return;
  $("#ficha").innerHTML = qual === "ambos"
    ? `${relatorios.sesmt}<div class="quebra"></div>${relatorios.brigada}`
    : relatorios[qual];
  window.print();
});

// ---------------- Offline ----------------
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
