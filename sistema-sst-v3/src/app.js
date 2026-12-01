// Interface: lê os campos, chama os cálculos e mostra o relatório. Nada é guardado.

import { calcularOrganizacao } from "./sesmt.js";
import { calcularBrigada, TIPOS_EVENTO, buscarOcupacao, codigo } from "./brigada.js";
import { calcularCipa } from "./cipa.js";
import { criarSeletorCnae, criarSeletorOcupacao, criarSeletorUf } from "./seletor-cnae.js";
import { relatorioSesmt, relatorioBrigada, relatorioCipa } from "./relatorio.js";
import { valido as cnpjValido, formatar as formatarCnpj } from "./cnpj.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => Number(String(v ?? "").replace(/\./g, "").replace(",", ".")) || 0;
const MAX_FILIAIS = 10;
const NOMES = { sesmt: "SESMT", brigada: "Brigada", cipa: "CIPA" };

const relatorios = { sesmt: "", brigada: "", cipa: "" };
const seletores = new WeakMap(); // unidade -> { principal, preponderante, uf }

// ---------------- Abas ----------------
$$(".abas button").forEach((b) => b.addEventListener("click", () => {
  $$(".abas button").forEach((x) => x.setAttribute("aria-selected", x === b));
  $$(".painel").forEach((p) => (p.hidden = p.id !== b.dataset.aba));
}));

function ligarCnpj(input) {
  input.addEventListener("blur", () => {
    if (!input.value.trim()) return input.classList.remove("invalido");
    input.value = formatarCnpj(input.value);
    input.classList.toggle("invalido", !cnpjValido(input.value));
  });
}

// ---------------- Impressão ----------------
function barraImpressao(qual) {
  const prontos = Object.keys(relatorios).filter((k) => relatorios[k]);
  const todos = prontos.length > 1
    ? `<button type="button" class="sec" data-imprimir="todos">Imprimir todos (${prontos.map((k) => NOMES[k]).join(" + ")})</button>` : "";
  return `<div class="acoes"><button type="button" class="sec" data-imprimir="${qual}">Imprimir / salvar PDF</button>${todos}</div>`;
}

function mostrar(qual, html, avisoExtra = "") {
  relatorios[qual] = html;
  const alvo = $(`#res-${qual}`);
  alvo.innerHTML = avisoExtra + html + barraImpressao(qual);
  for (const k of Object.keys(relatorios)) {
    const barra = $(`#res-${k} .acoes`);
    if (barra && relatorios[k]) barra.outerHTML = barraImpressao(k);
  }
  alvo.scrollIntoView({ behavior: "smooth", block: "start" });
}

function erro(qual, msg) {
  relatorios[qual] = "";
  $(`#res-${qual}`).innerHTML = `<div class="msg erro">${esc(msg)}</div>`;
}

document.addEventListener("click", (e) => {
  const qual = e.target.dataset?.imprimir;
  if (!qual) return;
  $("#ficha").innerHTML = qual === "todos"
    ? Object.values(relatorios).filter(Boolean).join(`<div class="quebra"></div>`)
    : relatorios[qual];
  window.print();
});

// ---------------- SESMT ----------------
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

const mostrarGr = (saida) => (c) => { saida.innerHTML = c ? `<span class="gr">Grau de risco ${c.gr}</span>` : ""; };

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
      <div><label>UF</label><div class="u-uf"></div></div>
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
  seletores.set(div, {
    principal: criarSeletorCnae($(".u-cnae", div), { aoMudar: mostrarGr($(".u-cnae-info", div)) }),
    preponderante: criarSeletorCnae($(".u-cnae2", div), { aoMudar: mostrarGr($(".u-cnae2-info", div)), placeholder: "Mesma da principal" }),
    uf: criarSeletorUf($(".u-uf", div)),
  });
  $(".u-nome", div).addEventListener("input", atualizarResponsaveis);
  ligarCnpj($(".u-cnpj", div));
  $(".u-remover", div)?.addEventListener("click", () => {
    div.remove();
    $$(".unidade").forEach((u, j) => { if (j > 0) { $(".unidade-topo strong", u).textContent = `Filial ${j}`; $(".u-nome", u).placeholder = `Filial ${j}`; } });
    atualizarResponsaveis();
  });
  atualizarResponsaveis();
}

function calcularSesmt() {
  const unidades = $$(".unidade");
  const nomes = nomesUnidades();
  // Unidade com trabalhadores mas sem CNAE: marca em vermelho em vez de sumir do cálculo
  const semCnae = unidades.filter((u) => !seletores.get(u).principal.valor && num($(".u-proprios", u).value) + num($(".u-terceiros", u).value) > 0);
  if (semCnae.length) {
    semCnae.forEach((u) => seletores.get(u).principal.marcarFaltando());
    return erro("sesmt", `Selecione o CNAE de: ${semCnae.map((u) => nomes[unidades.indexOf(u)]).join(", ")}.`);
  }
  const r = calcularOrganizacao(unidades.map((u, i) => ({
    nome: nomes[i],
    cnpj: $(".u-cnpj", u).value,
    uf: seletores.get(u).uf.valor,
    cnae: seletores.get(u).principal.valor,
    cnaePreponderante: seletores.get(u).preponderante.valor || null,
    proprios: num($(".u-proprios", u).value),
    terceiros: num($(".u-terceiros", u).value),
    meEpp: $(".u-meepp", u).checked,
    responsavel: $(".u-resp", u).value || null,
  })));
  if (!r.grupos.length) {
    if (!seletores.get(unidades[0]).principal.valor) seletores.get(unidades[0]).principal.marcarFaltando();
    return erro("sesmt", "Selecione o CNAE e informe o número de trabalhadores.");
  }
  mostrar("sesmt", relatorioSesmt(r));
}

$("#addUnidade").addEventListener("click", adicionarUnidade);
$("#calcSesmt").addEventListener("click", calcularSesmt);
adicionarUnidade();

// ---------------- Brigada ----------------
$("#bTipoEvento").innerHTML = TIPOS_EVENTO.map((t) => `<option value="${t.id}">${esc(t.nome)}</option>`).join("");

function atualizarCamposOcupacao(sigla) {
  const o = buscarOcupacao(sigla);
  const cod = o ? codigo(o.sigla) : "";
  $("#bOcupDesc").textContent = o ? o.descricao : "";
  $("#campoArea").hidden = !["C3", "I2", "I3"].includes(cod);
  $("#campoTunel").hidden = cod !== "M1";
  if (["F6", "F11"].includes(cod)) { $("#bEhEvento").checked = true; $("#bTipoEvento").value = "edificacaoF6F11"; }
  $("#campoEvento").hidden = !$("#bEhEvento").checked;
}
const seletorOcupacao = criarSeletorOcupacao($("#bOcupacao"), { aoMudar: atualizarCamposOcupacao });
$("#bEhEvento").addEventListener("change", () => atualizarCamposOcupacao(seletorOcupacao.valor));

function adicionarTurno(nome = "") {
  const div = document.createElement("div");
  div.className = "turno";
  div.innerHTML = `<div><label>Turno</label><input class="t-nome" value="${esc(nome)}" placeholder="Ex.: Diurno"></div>
    <div><label>População fixa</label><input class="t-pop" inputmode="numeric"></div>
    <button type="button" class="link" title="Remover turno">✕</button>`;
  $("button", div).addEventListener("click", () => { if ($$(".turno").length > 1) div.remove(); });
  $("#turnos").appendChild(div);
}
$("#addTurno").addEventListener("click", () => adicionarTurno());
ligarCnpj($("#bCnpj"));
adicionarTurno("Diurno");
adicionarTurno("Noturno");

function calcularBrigadaTela() {
  const sigla = seletorOcupacao.valor;
  if (!sigla) { seletorOcupacao.marcarFaltando(); return erro("brigada", "Selecione a ocupação."); }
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
  const aviso = cnpj && !cnpjValido(cnpj) ? `<div class="msg aviso">CNPJ ${esc(cnpj)} parece inválido (dígitos não conferem).</div>` : "";
  mostrar("brigada", relatorioBrigada(r, {
    empresa: $("#bEmpresa").value.trim(), cnpj,
    area: $("#campoArea").hidden ? 0 : num($("#bArea").value),
    tunel: $("#campoTunel").hidden ? 0 : num($("#bTunel").value),
    publico: ehEvento ? num($("#bPublico").value) : 0,
    circulacao: num($("#bCirculacao").value),
  }), aviso);
}
$("#calcBrigada").addEventListener("click", calcularBrigadaTela);

// ---------------- CIPA ----------------
const seletorCnaeCipa = criarSeletorCnae($("#cCnae"), { aoMudar: mostrarGr($("#cCnaeInfo")) });
ligarCnpj($("#cCnpj"));

function calcularCipaTela() {
  if (!seletorCnaeCipa.valor) { seletorCnaeCipa.marcarFaltando(); return erro("cipa", "Selecione o CNAE do estabelecimento."); }
  const r = calcularCipa({
    empresa: $("#cEmpresa").value,
    cnpj: $("#cCnpj").value.trim(),
    cnae: seletorCnaeCipa.valor,
    empregados: num($("#cEmpregados").value),
    atendidoPorSesmt: $("#cSesmt").checked,
    mei: $("#cMei").checked,
  });
  if (r.erro) return erro("cipa", r.erro);
  mostrar("cipa", relatorioCipa(r));
}
$("#calcCipa").addEventListener("click", calcularCipaTela);

// ---------------- Offline ----------------
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
