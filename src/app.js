// Interface: lê os campos, chama os cálculos e mostra o resultado. Nada é guardado.

import { calcularOrganizacao, buscarCnae, listaCnae, PROFISSIONAIS, descrever, normalizarCnae } from "./sesmt.js";
import { calcularBrigada, OCUPACOES, TIPOS_EVENTO, buscarOcupacao, codigo } from "./brigada.js";
import { valido as cnpjValido, formatar as formatarCnpj } from "./cnpj.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => Number(String(v ?? "").replace(/\./g, "").replace(",", ".")) || 0;
const fmt = (n) => Number(n).toLocaleString("pt-BR");
const hoje = () => new Date().toLocaleDateString("pt-BR");
const MAX_FILIAIS = 10;
const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

let fichaSesmt = "";
let fichaBrigada = "";

// ---------------- Abas ----------------
$$(".abas button").forEach((b) => b.addEventListener("click", () => {
  $$(".abas button").forEach((x) => x.setAttribute("aria-selected", x === b));
  $$(".painel").forEach((p) => (p.hidden = p.id !== b.dataset.aba));
}));

// ---------------- SESMT: unidades ----------------
const datalist = document.createElement("datalist");
datalist.id = "listaCnae";
datalist.innerHTML = listaCnae().map((c) => `<option value="${c.codigo}">${esc(c.descricao)} (GR ${c.gr})</option>`).join("");
document.body.appendChild(datalist);

function infoCnae(input, saida) {
  const c = buscarCnae(input.value);
  if (!input.value.trim()) { saida.className = "cnae-info"; saida.innerHTML = ""; return; }
  if (!c) { saida.className = "cnae-info erro"; saida.textContent = "CNAE não encontrado. Use o formato 00.00-0."; return; }
  saida.className = "cnae-info";
  saida.innerHTML = `<span class="gr">GR ${c.gr}</span>${esc(c.descricao)}`;
}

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
    <label>CNAE (atividade principal)</label><input class="u-cnae" list="listaCnae" placeholder="Ex.: 10.11-2">
    <div class="cnae-info u-cnae-info"></div>
    <div class="grid">
      <div><label>Trabalhadores próprios</label><input class="u-proprios" inputmode="numeric"></div>
      <div><label>Terceiros sem SESMT</label><input class="u-terceiros" inputmode="numeric" placeholder="0"></div>
    </div>
    <details class="mais">
      <summary>Mais opções</summary>
      <label>CNAE da atividade preponderante (se diferente)</label><input class="u-cnae2" list="listaCnae">
      <div class="cnae-info u-cnae2-info"></div>
      <p class="dica">A atividade preponderante é a que ocupa mais trabalhadores no estabelecimento. Vale o maior grau de risco (NR-04, 4.5.1).</p>
      <label class="check"><input type="checkbox" class="u-meepp"> Microempresa ou empresa de pequeno porte</label>
      <p class="dica">ME/EPP de grau de risco 1 ou 2 contam metade dos trabalhadores (4.5.3.1).</p>
      <label>Se não tiver SESMT próprio, quem atende esta unidade?</label><select class="u-resp"></select>
    </details>`;
  $("#unidades").appendChild(div);
  $(".u-cnae", div).addEventListener("input", (e) => infoCnae(e.target, $(".u-cnae-info", div)));
  $(".u-cnae2", div).addEventListener("input", (e) => infoCnae(e.target, $(".u-cnae2-info", div)));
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
    cnae: normalizarCnae($(".u-cnae", u).value) || $(".u-cnae", u).value,
    cnaePreponderante: $(".u-cnae2", u).value.trim() || null,
    proprios: num($(".u-proprios", u).value),
    terceiros: num($(".u-terceiros", u).value),
    meEpp: $(".u-meepp", u).checked,
    responsavel: $(".u-resp", u).value || null,
  }));
}

function tabelaProfissionais(dim) {
  return `<table class="res-tab"><thead><tr><th>Profissional</th><th>Quantidade</th></tr></thead><tbody>${
    PROFISSIONAIS.map(({ id, nome }) => `<tr><td>${nome}</td><td class="num">${descrever(dim[id])}</td></tr>`).join("")
  }</tbody></table>`;
}

function situacao(u) {
  if (!u.gr) return "CNAE inválido";
  if (u.individual) return "Tem SESMT próprio";
  if (u.atendidaPor) return `Atendida por: ${u.atendidaPor}`;
  return "Sem obrigação de SESMT";
}

function renderSesmt(r) {
  const empresa = r.unidades[0]?.nome ?? "";
  let html = "";
  if (r.avisos.length) html += r.avisos.map((a) => `<div class="msg aviso">${esc(a)}</div>`).join("");
  if (!r.grupos.length) {
    $("#resSesmt").innerHTML = html + `<div class="msg erro">Preencha ao menos uma unidade com CNAE válido e número de trabalhadores.</div>`;
    fichaSesmt = "";
    return;
  }
  let ficha = `<h1>Dimensionamento do SESMT · NR-04</h1><div class="f-sub">${esc(empresa)} · Emitido em ${hoje()}</div>`;

  for (const g of r.grupos) {
    const titulo = `${g.raiz ? `CNPJ raiz ${g.raiz.replace(/(\d{2})(\d{3})(\d{3})/, "$1.$2.$3")}` : "Sem CNPJ informado"}${g.uf ? ` · ${g.uf}` : ""}`;
    const linhas = g.unidades.map((u) => `<tr><td>${esc(u.nome)}${u.cnpj ? `<br><span class="meta">${esc(u.cnpj)}</span>` : ""}</td><td>${u.cnae ? `${u.cnae.codigo}` : "—"}</td><td class="num">${u.gr ?? "—"}</td><td class="num">${fmt(u.contados)}${u.contados !== u.trabalhadores ? `<br><span class="meta">de ${fmt(u.trabalhadores)}</span>` : ""}</td><td>${esc(situacao(u))}</td></tr>`).join("");
    const tabUnid = `<table class="res-tab"><thead><tr><th>Unidade</th><th>CNAE</th><th>GR</th><th>Trab.</th><th>Situação</th></tr></thead><tbody>${linhas}</tbody></table>`;

    html += `<div class="cartao"><h2>${esc(titulo)}</h2>${tabUnid}`;
    ficha += `<div class="f-bloco"><h2>${esc(titulo)}</h2>${tabUnid}`;

    if (!g.obrigado) {
      const total = g.unidades.reduce((s, u) => s + u.contados, 0);
      const txt = `Nenhum SESMT obrigatório: ${fmt(total)} trabalhador(es) no estado, abaixo do mínimo do Anexo II (a partir de ${fmt(g.minimoParaSesmt)} para o grau de risco destas unidades).`;
      html += `<div class="bloco cinza"><span class="selo cinza">Não obrigado</span><p class="meta" style="margin-top:6px">${esc(txt)}</p></div>`;
      ficha += `<p><strong>Resultado:</strong> ${esc(txt)}</p>`;
    }
    for (const s of g.sesmts) {
      const desc = s.tipo === "Estadual"
        ? `Atende todas as unidades do estado (${s.unidades.map(esc).join(", ")}).`
        : s.tipo === "Regionalizado"
          ? `Sede: ${esc(s.sede)}. Atende também: ${s.unidades.slice(1).map(esc).join(", ")}.`
          : `Sede: ${esc(s.sede)}.`;
      const notas = s.notas.length ? `<ul class="notas">${s.notas.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : "";
      const corpo = `<p><span class="selo verde">SESMT ${s.tipo}</span></p>
        <p class="meta" style="margin-top:6px">${desc} ${fmt(s.trabalhadores)} trabalhadores · grau de risco ${s.gr}</p>
        ${tabelaProfissionais(s.dimensionamento)}${notas}`;
      html += `<div class="bloco">${corpo}</div>`;
      ficha += `<div class="f-bloco"><h2>SESMT ${s.tipo}</h2><p>${desc} ${fmt(s.trabalhadores)} trabalhadores · GR ${s.gr}</p>${tabelaProfissionais(s.dimensionamento)}${notas}</div>`;
    }
    html += `</div>`;
    ficha += `</div>`;
  }
  html += `<button type="button" class="sec" data-imprimir="sesmt">Imprimir / salvar PDF</button>`;
  ficha += `<h2>Regras aplicadas</h2><ul>
    <li>Grau de risco pelo CNAE (Anexo I); vale o maior entre atividade principal e preponderante.</li>
    <li>Trabalhadores = próprios + terceiros não atendidos por SESMT próprio (4.5.2).</li>
    <li>Individual: a unidade se enquadra sozinha no Anexo II. Regionalizado: ela também atende as unidades que não se enquadram. Estadual: nenhuma se enquadra, mas a soma no estado sim (4.4).</li>
    <li>Cada SESMT atende só unidades do mesmo estado e do mesmo CNPJ raiz.</li>
    <li>Acima de 5.000: faixa de 3.501 a 5.000 mais um grupo a cada 4.000 trabalhadores ou fração acima de 2.000 (nota ** do Anexo II).</li>
    <li>Parcial = tempo parcial, mínimo de três horas (nota *).</li></ul>
    ${r.avisos.length ? `<h2>Avisos</h2><ul>${r.avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
    <div class="rodape">NR-04 (Portaria MTP nº 2.318/2022). Lógica baseada na planilha de Giovane Dias (GESET SESI/SC). Resultado orientativo: em caso de dúvida, vale o texto da norma.</div>`;
  $("#resSesmt").innerHTML = html;
  fichaSesmt = ficha;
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
  if (!sigla) { $("#resBrigada").innerHTML = `<div class="msg erro">Selecione a ocupação.</div>`; fichaBrigada = ""; return; }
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
  const empresa = $("#bEmpresa").value.trim();
  const cnpj = $("#bCnpj").value.trim();
  const avisoCnpj = cnpj && !cnpjValido(cnpj) ? `<div class="msg aviso">CNPJ ${esc(cnpj)} parece inválido (dígitos não conferem).</div>` : "";

  const linhas = r.turnos.map((t) => {
    const niveis = Object.entries(t.porNivel).filter(([, q]) => q > 0).map(([n, q]) => `${q} ${n}`).join(" + ") || "—";
    return `<tr><td>${esc(t.nome)}</td><td class="num">${fmt(t.populacao)}</td><td class="num">${t.quantidade}</td><td>${esc(niveis)}</td><td>${esc(t.regra)}</td></tr>`;
  }).join("");
  const tabTurnos = `<table class="res-tab"><thead><tr><th>Turno</th><th>Pop. fixa</th><th>Brigadistas</th><th>Treinamento</th><th>Regra</th></tr></thead><tbody>${linhas}</tbody></table>`;
  const p = r.particulares;
  const partTxt = [p.porArea.regra, p.porPublico.regra].filter(Boolean);
  const blocoPart = partTxt.length || p.total
    ? `<div class="bloco${p.total ? "" : " cinza"}"><p><span class="selo ${p.total ? "" : "cinza"}">Brigadistas particulares: ${p.total}</span></p><ul class="notas">${partTxt.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : "";
  const dea = r.dea ? `<div class="msg ${r.dea.obrigatorio ? "erro" : "aviso"}">${esc(r.dea.texto)}</div>` : "";
  const curr = r.curriculos.map((c) => `<details class="curr"><summary>Currículo mínimo · ${esc(c.nivel)}</summary><p>${esc(c.texto)}</p></details>`).join("")
    + (r.curriculoParticular ? `<details class="curr"><summary>Currículo mínimo · Brigadista particular</summary><p>${esc(r.curriculoParticular)}</p></details>` : "");
  const notas = `<ul class="notas">${r.notas.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`;
  const cab = `${esc(r.ocupacao.sigla)} · ${esc(r.ocupacao.descricao.split(":")[0].replace(/^[A-M]-\d+\s*/, ""))}${r.sprinkler ? " · com sprinklers" : ""}`;

  $("#resBrigada").innerHTML = `${avisoCnpj}<div class="cartao"><h2>Resultado · ${cab}</h2>
    <p class="grande">${r.totalOrganicos}</p><p class="meta">brigadistas orgânicos somando todos os turnos</p>
    ${tabTurnos}${blocoPart}${dea}${curr}${notas}</div>
    <button type="button" class="sec" data-imprimir="brigada">Imprimir / salvar PDF</button>`;

  fichaBrigada = `<h1>Dimensionamento da Brigada de Incêndio · IN 28 CBMSC</h1>
    <div class="f-sub">${esc(empresa || "Empresa não informada")}${cnpj ? ` · CNPJ ${esc(cnpj)}` : ""} · Emitido em ${hoje()}</div>
    <h2>Ocupação</h2><p>${esc(r.ocupacao.descricao)}${r.sprinkler ? "<br>Edificação com chuveiros automáticos (sprinklers)." : ""}</p>
    <h2>Brigadistas orgânicos (Tabela 3)</h2>${tabTurnos}
    ${partTxt.length || p.total ? `<h2>Brigadistas particulares (Tabelas 1 e 2): ${p.total}</h2><ul>${partTxt.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    ${r.dea ? `<h2>DEA</h2><p>${esc(r.dea.texto)}</p>` : ""}
    ${r.curriculos.length ? `<h2>Treinamento</h2><ul>${r.curriculos.map((c) => `<li><strong>${esc(c.nivel)}:</strong> ${esc(c.texto.split("\n").filter(Boolean).pop())}</li>`).join("")}</ul>` : ""}
    <h2>Regras aplicadas</h2>${notas}
    <div class="rodape">IN 28 do CBMSC (vigente desde 24/04/2024). Lógica baseada na planilha de Giovane Dias (GESET SESI/SC). Resultado orientativo: em caso de dúvida, vale o texto da norma.</div>`;
  $("#resBrigada").scrollIntoView({ behavior: "smooth", block: "start" });
}
$("#calcBrigada").addEventListener("click", renderBrigada);

// ---------------- Impressão ----------------
document.addEventListener("click", (e) => {
  const qual = e.target.dataset?.imprimir;
  if (!qual) return;
  $("#ficha").innerHTML = qual === "sesmt" ? fichaSesmt : fichaBrigada;
  window.print();
});

// ---------------- Offline ----------------
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
