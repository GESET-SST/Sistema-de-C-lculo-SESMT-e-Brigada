// Relatórios no estilo do SEIF (cabeçalho verde, seções em faixa cinza, legenda de status).
// O mesmo HTML aparece na tela e na impressão/PDF.

import { PROFISSIONAIS, descrever } from "./sesmt.js";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => Number(n).toLocaleString("pt-BR");
const agora = () => new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

const MODALIDADES = [
  ["Individual", "ind", "A unidade se enquadra sozinha no Anexo II e tem SESMT próprio (4.4.2)."],
  ["Regionalizado", "reg", "A unidade com SESMT também atende as unidades do estado que não se enquadram (4.4.3)."],
  ["Estadual", "est", "Nenhuma unidade se enquadra sozinha, mas a soma no estado sim; um SESMT atende todas (4.4.4)."],
  ["Não obrigado", "nao", "O total de trabalhadores não alcança o mínimo do Anexo II para o grau de risco."],
];

const NIVEIS = [
  ["Básico", "bas", "8 horas: noções de extinção, primeiros socorros e sistemas preventivos (teoria)."],
  ["Intermediário", "int", "16 horas: extinção, primeiros socorros e atividades da brigada (teoria)."],
  ["Avançado", "ava", "40 horas: teoria e prática de extinção e primeiros socorros, riscos específicos."],
];

function topo(titulo, subtitulo) {
  return `<header class="rel-topo">
      <div class="rel-icone" aria-hidden="true">▤</div>
      <div class="rel-titulo"><small>Relatório</small><strong>${esc(titulo)}</strong></div>
      <div class="rel-data"><small>Data de emissão</small><strong>${agora()}</strong></div>
    </header>
    <div class="rel-faixa">${subtitulo}</div>`;
}

const secao = (titulo, corpo, extra = "") =>
  `<section class="rel-secao"><h3>${esc(titulo)}${extra ? `<span>${extra}</span>` : ""}</h3>${corpo}</section>`;

function dados(pares) {
  return `<dl class="rel-dados">${pares.filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `<div><dt>${esc(k)}:</dt><dd>${v}</dd></div>`).join("")}</dl>`;
}

function legenda(itens, coluna) {
  return `<table class="rel-legenda"><tbody>${itens.map(([nome, cls, txt]) =>
    `<tr><td><span class="rel-status ${cls}">${esc(nome)}</span></td><td>${esc(txt)}</td></tr>`).join("")}</tbody></table>
    <p class="rel-nota">${coluna}</p>`;
}

const lista = (itens) => `<ul class="rel-lista">${itens.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;

const rodape = (texto) => `<footer class="rel-rodape">${texto}</footer>`;

const classeModalidade = (tipo) => ({ Individual: "ind", Regionalizado: "reg", Estadual: "est" })[tipo] ?? "nao";

// ---------------- SESMT ----------------
export function relatorioSesmt(r) {
  const matriz = r.unidades[0];
  const totalTrab = r.unidades.reduce((s, u) => s + u.trabalhadores, 0);
  const sesmts = r.grupos.flatMap((g) => g.sesmts);

  // Totais por profissional, somando todos os SESMT
  const totais = Object.fromEntries(PROFISSIONAIS.map(({ id }) => [id, { integral: 0, parcial: 0 }]));
  for (const s of sesmts) for (const { id } of PROFISSIONAIS) {
    totais[id].integral += s.dimensionamento[id].integral;
    totais[id].parcial += s.dimensionamento[id].parcial;
  }

  let html = topo("Dimensionamento do SESMT", "Base normativa: <b>NR-04</b> (Portaria MTP nº 2.318/2022) · Anexos I e II");

  html += secao("Dados gerais", dados([
    ["Empresa", esc(matriz?.nome)],
    ["CNPJ", esc(matriz?.cnpj)],
    ["UF", esc(matriz?.uf)],
    ["Unidades avaliadas", fmt(r.unidades.length)],
    ["Total de trabalhadores", fmt(totalTrab)],
  ]));

  html += secao("Introdução", `<p class="rel-texto">Este relatório indica quantos profissionais o SESMT (Serviço Especializado em Segurança e em Medicina do Trabalho) da empresa deve ter. O cálculo cruza o grau de risco da atividade (CNAE, Anexo I) com o número de trabalhadores de cada estabelecimento (Anexo II). Unidades do mesmo CNPJ raiz e do mesmo estado podem ser atendidas por um único SESMT.</p>`);

  html += secao("Modalidades", legenda(MODALIDADES, "Parcial = tempo parcial, mínimo de três horas (nota * do Anexo II)."));

  const linhas = r.unidades.map((u) => {
    const sit = !u.gr ? "CNAE inválido" : u.individual ? "SESMT próprio" : u.atendidaPor ? `Atendida por ${u.atendidaPor}` : "Sem obrigação";
    return `<tr><td><b>${esc(u.nome)}</b>${u.cnpj ? `<br><small>${esc(u.cnpj)} · ${esc(u.uf)}</small>` : `<br><small>${esc(u.uf)}</small>`}</td>
      <td>${u.cnae ? `${u.cnae.codigo}<br><small>${esc(u.cnae.descricao)}</small>` : "—"}</td>
      <td class="c">${u.gr ?? "—"}</td>
      <td class="c">${fmt(u.contados)}${u.contados !== u.trabalhadores ? `<br><small>de ${fmt(u.trabalhadores)} (ME/EPP)</small>` : ""}</td>
      <td>${esc(sit)}</td></tr>`;
  }).join("");
  html += secao("Unidades avaliadas", `<table class="rel-tabela"><thead><tr><th>Unidade</th><th>CNAE</th><th class="c">GR</th><th class="c">Trab.</th><th>Situação</th></tr></thead><tbody>${linhas}</tbody></table>`);

  // Resultado geral
  const cartoes = PROFISSIONAIS.map(({ id, nome }) => {
    const t = totais[id];
    const n = t.integral + t.parcial;
    return `<div class="rel-cartao${n ? "" : " zero"}"><strong>${n}</strong><span>${esc(nome)}</span><small>${n ? esc(descrever(t)) : "não exigido"}</small></div>`;
  }).join("");
  html += secao("Resultado geral do dimensionamento",
    `${dados([["SESMT a constituir", fmt(sesmts.length)]])}<div class="rel-cartoes">${cartoes}</div>`);

  // Detalhe por SESMT
  let det = "";
  for (const g of r.grupos) {
    const titulo = `${g.raiz ? `CNPJ raiz ${g.raiz.replace(/(\d{2})(\d{3})(\d{3})/, "$1.$2.$3")}` : "Sem CNPJ informado"}${g.uf ? ` · ${g.uf}` : ""}`;
    if (!g.obrigado) {
      const total = g.unidades.reduce((s, u) => s + u.contados, 0);
      det += `<div class="rel-bloco"><div class="rel-bloco-topo"><span class="rel-status nao">Não obrigado</span><b>${esc(titulo)}</b></div>
        <p class="rel-texto">${fmt(total)} trabalhador(es) no estado, abaixo do mínimo do Anexo II (a partir de ${fmt(g.minimoParaSesmt)} para o grau de risco destas unidades).</p></div>`;
    }
    for (const s of g.sesmts) {
      const desc = s.tipo === "Estadual"
        ? `Atende todas as unidades do estado: ${s.unidades.map(esc).join(", ")}.`
        : s.tipo === "Regionalizado"
          ? `Sede: <b>${esc(s.sede)}</b>. Atende também: ${s.unidades.slice(1).map(esc).join(", ")}.`
          : `Sede: <b>${esc(s.sede)}</b>.`;
      const tab = `<table class="rel-tabela"><thead><tr><th>Profissional</th><th>Quantidade</th></tr></thead><tbody>${
        PROFISSIONAIS.map(({ id, nome }) => {
          const q = s.dimensionamento[id];
          return `<tr${q.integral + q.parcial ? "" : ' class="apagado"'}><td>${esc(nome)}</td><td><b>${esc(descrever(q))}</b></td></tr>`;
        }).join("")}</tbody></table>`;
      det += `<div class="rel-bloco"><div class="rel-bloco-topo"><span class="rel-status ${classeModalidade(s.tipo)}">${esc(s.tipo)}</span><b>${esc(titulo)}</b></div>
        <p class="rel-texto">${desc} <b>${fmt(s.trabalhadores)}</b> trabalhadores · grau de risco <b>${s.gr}</b>.</p>${tab}
        ${s.notas.length ? `<div class="rel-obs"><b>Observação:</b>${lista(s.notas)}</div>` : ""}</div>`;
    }
  }
  html += secao("Acompanhamento por SESMT", det, matriz?.nome ? `Empresa: <b>${esc(matriz.nome)}</b>` : "");

  if (r.avisos.length) html += secao("Avisos", lista(r.avisos));

  html += secao("Regras aplicadas", lista([
    "Grau de risco pelo CNAE (Anexo I); vale o maior entre a atividade principal e a preponderante (4.5.1).",
    "Trabalhadores = próprios + terceiros não atendidos por SESMT próprio (4.5.2). ME/EPP de GR 1 e 2 contam metade (4.5.3.1).",
    "Cada SESMT atende só unidades do mesmo estado (4.4.1.1) e do mesmo CNPJ raiz.",
    "Regionalizado e estadual somam os trabalhadores de todas as unidades atendidas (4.5.3) e usam o maior grau de risco entre elas.",
    "Acima de 5.000: faixa de 3.501 a 5.000 mais um grupo a cada 4.000 trabalhadores ou fração acima de 2.000 (nota ** do Anexo II).",
    "Auxiliar/técnico de enfermagem pode ser trocado por enfermeiro do trabalho em tempo parcial (nota ***).",
  ]));

  html += rodape("Lógica baseada na planilha de dimensionamento do GESET (SESI/SC) e conferida com a NR-04. Resultado orientativo: em caso de dúvida, vale o texto da norma.");
  return `<article class="relatorio">${html}</article>`;
}

// ---------------- Brigada ----------------
export function relatorioBrigada(r, meta = {}) {
  const ocup = r.ocupacao;
  const nomeOcup = ocup.descricao.split(":")[0];
  const p = r.particulares;
  let html = topo("Dimensionamento da Brigada de Incêndio", "Base normativa: <b>IN 28 do CBMSC</b> (vigente desde 24/04/2024) · Anexo A");

  html += secao("Dados gerais", dados([
    ["Empresa", esc(meta.empresa)],
    ["CNPJ", esc(meta.cnpj)],
    ["Ocupação / uso", `<b>${esc(nomeOcup)}</b>`],
    ["Chuveiros automáticos (sprinklers)", r.sprinkler ? "Sim" : "Não"],
    ["Área total construída", meta.area ? `${fmt(meta.area)} m²` : null],
    ["Comprimento do túnel", meta.tunel ? `${fmt(meta.tunel)} m` : null],
    ["Público estimado", meta.publico ? fmt(meta.publico) : null],
    ["Circulação diária", meta.circulacao ? fmt(meta.circulacao) : null],
  ]));

  html += secao("Introdução", `<p class="rel-texto">Este relatório indica quantos brigadistas a edificação precisa e qual treinamento cada um deve ter. Os <b>brigadistas orgânicos</b> são funcionários da própria edificação, calculados por turno conforme a população fixa (Tabela 3). Os <b>brigadistas particulares</b> são profissionais contratados, exigidos pela área de shoppings e indústrias (Tabela 1) ou pelo público de eventos, F-6 e F-11 (Tabela 2).</p>
    <p class="rel-texto"><b>Descrição da ocupação:</b> ${esc(ocup.descricao)}</p>`);

  html += secao("Níveis de treinamento", legenda(NIVEIS, "Currículo mínimo do Anexo B da IN 28."));

  const cartoes = [
    [r.totalOrganicos, "Brigadistas orgânicos", "somando todos os turnos"],
    [p.total, "Brigadistas particulares", p.total ? "durante o funcionamento" : "não exigido"],
    ...["Básico", "Intermediário", "Avançado"].map((n) => {
      const q = r.turnos.reduce((s, t) => s + t.porNivel[n], 0);
      return [q, `Nível ${n}`, q ? "orgânicos" : "—"];
    }),
  ].map(([n, t, s]) => `<div class="rel-cartao${n ? "" : " zero"}"><strong>${n}</strong><span>${esc(t)}</span><small>${esc(s)}</small></div>`).join("");
  html += secao("Resultado geral do dimensionamento", `<div class="rel-cartoes">${cartoes}</div>`);

  const linhas = r.turnos.map((t) => {
    const niveis = Object.entries(t.porNivel).filter(([, q]) => q > 0)
      .map(([n, q]) => `<span class="rel-status mini ${({ Básico: "bas", Intermediário: "int", Avançado: "ava" })[n]}">${q} ${n}</span>`).join(" ") || "—";
    return `<tr><td><b>${esc(t.nome)}</b></td><td class="c">${fmt(t.populacao)}</td><td class="c"><b>${t.quantidade}</b></td><td>${niveis}</td><td><small>${esc(t.regra)}</small></td></tr>`;
  }).join("");
  html += secao("Brigadistas orgânicos por turno (Tabela 3)",
    `<table class="rel-tabela"><thead><tr><th>Turno</th><th class="c">Pop. fixa</th><th class="c">Brigadistas</th><th>Treinamento</th><th>Regra</th></tr></thead><tbody>${linhas}</tbody></table>`);

  const regrasPart = [p.porArea.regra, p.porPublico.regra].filter(Boolean);
  if (regrasPart.length || p.total)
    html += secao("Brigadistas particulares (Tabelas 1 e 2)", `${dados([["Quantidade", `<b>${p.total}</b>`]])}${lista(regrasPart)}`);

  if (r.dea) html += secao("Desfibrilador externo automático (DEA)", `<p class="rel-texto"><span class="rel-status ${r.dea.obrigatorio ? "alerta" : "nao"}">${r.dea.obrigatorio ? "Obrigatório" : "Verificar"}</span> ${esc(r.dea.texto)}</p>`);

  if (r.curriculos.length || r.curriculoParticular) {
    const blocos = [...r.curriculos.map((c) => [c.nivel, c.texto]), ...(r.curriculoParticular ? [["Brigadista particular", r.curriculoParticular]] : [])]
      .map(([n, t]) => `<div class="rel-curriculo"><b>${esc(n)}</b><p>${esc(t)}</p></div>`).join("");
    html += secao("Currículo mínimo", `<div class="rel-curriculos">${blocos}</div>`);
  }

  html += secao("Regras aplicadas", lista([
    ...r.notas,
    "Mínimo de 3 brigadistas orgânicos sempre que forem exigidos (Art. 16 §2).",
    "Com sprinklers, o grupo de população fixa (GPF) aumenta em 5 (Tabela 3, nota 1).",
    "Na divisão por nível, o nível mais alto é arredondado para cima.",
  ]));

  html += rodape("Lógica baseada na planilha de dimensionamento de brigada do GESET (SESI/SC) e conferida com a IN 28 do CBMSC. Resultado orientativo: em caso de dúvida, vale o texto da norma.");
  return `<article class="relatorio">${html}</article>`;
}

// ---------------- CIPA ----------------
const COMPOSICAO = [
  ["Eleitos", "int", "Representantes dos empregados, escolhidos em eleição por voto secreto."],
  ["Indicados", "ind", "Representantes da organização, designados por ela, em número igual ao dos eleitos."],
  ["Nomeado", "nao", "Quando não há CIPA: um empregado nomeado pela organização para auxiliar nas ações de prevenção (5.4.13)."],
];

export function relatorioCipa(r) {
  let html = topo("Dimensionamento da CIPA", "Base normativa: <b>NR-05</b> (Portaria MTP nº 422/2021) · Quadro I");

  html += secao("Dados gerais", dados([
    ["Razão social", esc(r.empresa)],
    ["CNPJ", esc(r.cnpj)],
    ["CNAE", `${r.cnae.codigo} · ${esc(r.cnae.descricao)}`],
    ["Grau de risco", `<b>${r.gr}</b>`],
    ["Número de empregados", fmt(r.empregados)],
  ]));

  html += secao("Introdução", `<p class="rel-texto">Este relatório indica a composição mínima da CIPA (Comissão Interna de Prevenção de Acidentes e de Assédio) do estabelecimento. O cálculo cruza o grau de risco da atividade (CNAE, Quadro I da NR-04) com o número de empregados (Quadro I da NR-05). A comissão é paritária: a organização indica o mesmo número de membros que os empregados elegem.</p>`);

  html += secao("Composição", legenda(COMPOSICAO, "Efetivos são os titulares; suplentes substituem os efetivos em ausências."));

  const cartoes = r.nomeado
    ? [[1, "Representante nomeado", "não há CIPA eleita"], [0, "Membros eleitos", "abaixo do Quadro I"], [0, "Membros indicados", "abaixo do Quadro I"]]
    : [
      [r.eleitos.efetivos, "Eleitos efetivos", "empregados"],
      [r.eleitos.suplentes, "Eleitos suplentes", "empregados"],
      [r.indicados.efetivos, "Indicados efetivos", "organização"],
      [r.indicados.suplentes, "Indicados suplentes", "organização"],
      [r.totalMembros, "Total de membros", "efetivos + suplentes"],
    ];
  html += secao("Resultado geral do dimensionamento", `<div class="rel-cartoes">${cartoes.map(([n, t, s]) =>
    `<div class="rel-cartao${n ? "" : " zero"}"><strong>${n}</strong><span>${esc(t)}</span><small>${esc(s)}</small></div>`).join("")}</div>`);

  if (!r.nomeado) {
    html += secao("Quadro da comissão", `<table class="rel-tabela"><thead><tr><th>Representação</th><th class="c">Efetivos</th><th class="c">Suplentes</th></tr></thead><tbody>
      <tr><td><span class="rel-status mini int">Eleitos</span> Empregados</td><td class="c"><b>${r.eleitos.efetivos}</b></td><td class="c"><b>${r.eleitos.suplentes}</b></td></tr>
      <tr><td><span class="rel-status mini ind">Indicados</span> Organização</td><td class="c"><b>${r.indicados.efetivos}</b></td><td class="c"><b>${r.indicados.suplentes}</b></td></tr>
      </tbody></table>`);
  }

  const t = r.treinamento;
  html += secao("Treinamento", `${dados([
    ["Carga horária mínima", `<b>${t.carga} horas</b>`],
    ["Parte presencial", t.presencial ? `<b>${t.presencial} horas</b>` : "Pode ser toda a distância"],
  ])}<p class="rel-texto">${esc(t.texto)}</p>`);

  if (r.notas.length) html += secao("Observações", lista(r.notas));
  if (r.avisos.length) html += secao("Avisos", lista(r.avisos));

  html += secao("Regras aplicadas", lista([
    "Grau de risco pelo CNAE do estabelecimento (Quadro I da NR-04).",
    "Contam todos os empregados do estabelecimento, inclusive os afastados.",
    "A CIPA é constituída por estabelecimento (5.4.1); a organização indica o mesmo número de membros que os empregados elegem.",
    "Treinamento mínimo de 8, 12, 16 ou 20 horas para GR 1 a 4, no máximo 8 horas por dia (5.7.4).",
  ]));

  html += rodape("Lógica baseada na calculadora de CIPA do GESET (SESI/SC) e conferida com a NR-05. Resultado orientativo: em caso de dúvida, vale o texto da norma.");
  return `<article class="relatorio">${html}</article>`;
}
