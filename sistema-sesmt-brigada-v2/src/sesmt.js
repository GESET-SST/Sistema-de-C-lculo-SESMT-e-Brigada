// Dimensionamento do SESMT conforme a NR-04 (Portaria MTP nº 2.318/2022).
// As tabelas vêm de src/dados (extraídas da planilha do Giovane); as regras ficam aqui.

import CNAE from "./dados/cnae.js";
import ANEXO2 from "./dados/nr04-anexo2.js";
import { raiz, valido as cnpjValido, formatar as formatarCnpj } from "./cnpj.js";

export const PROFISSIONAIS = [
  { id: "tecnico", nome: "Técnico de Segurança do Trabalho" },
  { id: "engenheiro", nome: "Engenheiro de Segurança do Trabalho" },
  { id: "auxEnfermagem", nome: "Auxiliar/Técnico de Enfermagem do Trabalho" },
  { id: "enfermeiro", nome: "Enfermeiro do Trabalho" },
  { id: "medico", nome: "Médico do Trabalho" },
];

// Início de cada faixa do Anexo II: 50-100, 101-250, 251-500, 501-1000, 1001-2000, 2001-3500, 3501-5000
const INICIO_FAIXAS = [50, 101, 251, 501, 1001, 2001, 3501];

const POR_CODIGO = new Map(CNAE.map((c) => [c.codigo, c]));

// Seções da CNAE 2.0 (IBGE), pela divisão (2 primeiros dígitos).
export const SECOES_CNAE = [
  ["A", 1, 3, "Agricultura, pecuária, produção florestal, pesca e aquicultura"],
  ["B", 5, 9, "Indústrias extrativas"],
  ["C", 10, 33, "Indústrias de transformação"],
  ["D", 35, 35, "Eletricidade e gás"],
  ["E", 36, 39, "Água, esgoto, gestão de resíduos e descontaminação"],
  ["F", 41, 43, "Construção"],
  ["G", 45, 47, "Comércio; reparação de veículos automotores e motocicletas"],
  ["H", 49, 53, "Transporte, armazenagem e correio"],
  ["I", 55, 56, "Alojamento e alimentação"],
  ["J", 58, 63, "Informação e comunicação"],
  ["K", 64, 66, "Atividades financeiras, de seguros e serviços relacionados"],
  ["L", 68, 68, "Atividades imobiliárias"],
  ["M", 69, 75, "Atividades profissionais, científicas e técnicas"],
  ["N", 77, 82, "Atividades administrativas e serviços complementares"],
  ["O", 84, 84, "Administração pública, defesa e seguridade social"],
  ["P", 85, 85, "Educação"],
  ["Q", 86, 88, "Saúde humana e serviços sociais"],
  ["R", 90, 93, "Artes, cultura, esporte e recreação"],
  ["S", 94, 96, "Outras atividades de serviços"],
  ["T", 97, 97, "Serviços domésticos"],
  ["U", 99, 99, "Organismos internacionais e instituições extraterritoriais"],
].map(([letra, de, ate, nome]) => ({ letra, de, ate, nome }));

export function secaoDoCnae(codigo) {
  const div = Number(String(codigo).slice(0, 2));
  return SECOES_CNAE.find((s) => div >= s.de && div <= s.ate) ?? null;
}

const soDig = (t) => String(t ?? "").replace(/\D/g, "");
const semAcento = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function normalizarCnae(texto) {
  const d = soDig(texto);
  if (d.length < 5) return "";
  return `${d.slice(0, 2)}.${d.slice(2, 4)}-${d.slice(4, 5)}`;
}

// Aceita "01.11-3", "011130", "0111-3/01" (subclasse do cartão CNPJ) e até "0111"
// (4 dígitos já identificam a classe, porque o 5º é dígito verificador).
export function buscarCnae(texto) {
  const d = soDig(texto);
  if (d.length >= 5) return POR_CODIGO.get(normalizarCnae(d)) ?? null;
  if (d.length === 4) {
    const achados = CNAE.filter((c) => soDig(c.codigo).startsWith(d));
    return achados.length === 1 ? achados[0] : null;
  }
  return null;
}

// Pesquisa para a barra de busca: por código (com ou sem pontuação) ou por palavras da descrição.
export function pesquisarCnae(texto) {
  const t = String(texto ?? "").trim();
  if (!t) return CNAE;
  const d = soDig(t);
  const temLetra = /[a-zà-ú]/i.test(t);
  if (!temLetra && d) {
    const chave = d.slice(0, 5);
    return CNAE.filter((c) => soDig(c.codigo).startsWith(chave));
  }
  const palavras = semAcento(t).split(/\s+/).filter(Boolean);
  return CNAE.filter((c) => {
    const alvo = semAcento(`${c.codigo} ${c.descricao}`);
    return palavras.every((p) => alvo.includes(p));
  });
}

export function listaCnae() {
  return CNAE;
}

// Índice da coluna do Anexo II para n trabalhadores (-1 = abaixo de 50).
export function indiceFaixa(n) {
  let i = -1;
  for (let k = 0; k < INICIO_FAIXAS.length; k++) if (n >= INICIO_FAIXAS[k]) i = k;
  return i;
}

// Nota (**) do Anexo II: acima de 5.000, soma-se um grupo a cada 4.000
// trabalhadores, e a sobra só conta como grupo se passar de 2.000.
export function gruposAcimaDe5000(n) {
  if (n <= 5000) return 0;
  const excedente = n - 5000;
  const cheios = Math.floor(excedente / 4000);
  const sobra = excedente % 4000;
  return cheios + (sobra > 2000 ? 1 : 0);
}

function vazio() {
  return { integral: 0, parcial: 0, podeTrocarPorEnfermeiroParcial: false };
}

function somar(destino, celula, vezes = 1) {
  if (!celula || vezes <= 0) return;
  const qtd = celula.qtd * vezes;
  if (celula.marca === "*") destino.parcial += qtd;
  else destino.integral += qtd;
  if (celula.marca === "***") destino.podeTrocarPorEnfermeiroParcial = true;
}

// Quantos profissionais o Anexo II exige para um grau de risco e um número de trabalhadores.
export function dimensionar(gr, n) {
  const tabela = ANEXO2[String(gr)];
  if (!tabela) throw new Error(`Grau de risco inválido: ${gr}`);
  const resultado = {};
  const idx = indiceFaixa(n);
  const grupos = gruposAcimaDe5000(n);
  for (const { id } of PROFISSIONAIS) {
    const r = vazio();
    if (idx >= 0) {
      const linha = tabela[id];
      somar(r, linha.faixas[idx]);
      if (n > 5000) somar(r, linha.acimaDe5000, grupos);
    }
    resultado[id] = r;
  }
  return resultado;
}

export function exigeSesmt(dim) {
  return PROFISSIONAIS.some(({ id }) => dim[id].integral + dim[id].parcial > 0);
}

// Menor número de trabalhadores que obriga SESMT naquele grau de risco (lido da tabela).
export function minimoParaSesmt(gr) {
  const tabela = ANEXO2[String(gr)];
  const primeira = INICIO_FAIXAS.findIndex((_, i) =>
    PROFISSIONAIS.some(({ id }) => tabela[id].faixas[i]));
  return INICIO_FAIXAS[primeira];
}

// Divisões CNAE de saúde citadas na Nota A (hospitais, ambulatórios, clínicas, casas de repouso).
function ehEstabelecimentoDeSaude(codigo) {
  return /^8[67]\./.test(codigo ?? "");
}

// Prepara uma unidade: grau de risco, trabalhadores contados e avisos.
export function prepararUnidade(u, indice) {
  const avisos = [];
  const nome = (u.nome ?? "").trim() || `Unidade ${indice + 1}`;
  const principal = buscarCnae(u.cnae);
  const preponderante = u.cnaePreponderante ? buscarCnae(u.cnaePreponderante) : null;
  if (!principal) avisos.push(`${nome}: CNAE "${u.cnae ?? ""}" não encontrado na tabela da NR-04.`);
  if (u.cnaePreponderante && !preponderante)
    avisos.push(`${nome}: CNAE da atividade preponderante "${u.cnaePreponderante}" não encontrado.`);

  // 4.5.1: vale o maior GR entre a atividade principal e a preponderante.
  const gr = Math.max(principal?.gr ?? 0, preponderante?.gr ?? 0) || null;

  const proprios = Math.max(0, Math.floor(Number(u.proprios) || 0));
  const terceiros = Math.max(0, Math.floor(Number(u.terceiros) || 0));
  const trabalhadores = proprios + terceiros;

  // 4.5.3.1: ME/EPP de grau de risco 1 ou 2 contam metade dos trabalhadores.
  let contados = trabalhadores;
  if (u.meEpp && gr && gr <= 2) contados = Math.ceil(trabalhadores / 2);

  if (u.cnpj && !cnpjValido(u.cnpj)) avisos.push(`${nome}: CNPJ ${u.cnpj} parece inválido (dígitos não conferem).`);

  return {
    indice, nome,
    cnpj: formatarCnpj(u.cnpj), raiz: raiz(u.cnpj),
    uf: (u.uf ?? "").trim().toUpperCase(),
    cnae: principal, cnaePreponderante: preponderante, gr,
    proprios, terceiros, trabalhadores, contados,
    meEpp: Boolean(u.meEpp),
    responsavel: u.responsavel ?? null,
    avisos,
  };
}

function aplicarNotaHospital(sesmt, unidades) {
  const saude = unidades.some((u) => ehEstabelecimentoDeSaude(u.cnae?.codigo) || ehEstabelecimentoDeSaude(u.cnaePreponderante?.codigo));
  if (saude && sesmt.trabalhadores > 500) {
    const e = sesmt.dimensionamento.enfermeiro;
    if (e.integral < 1) {
      e.integral = 1;
      e.parcial = 0;
    }
    sesmt.notas.push("Nota A do Anexo II: estabelecimento de saúde com mais de 500 trabalhadores exige enfermeiro do trabalho em tempo integral (já aplicado acima).");
  }
}

function montarSesmt(tipo, sede, atendidas) {
  const todas = [sede, ...atendidas].filter(Boolean);
  const trabalhadores = todas.reduce((s, u) => s + u.contados, 0);
  const gr = Math.max(...todas.map((u) => u.gr));
  const sesmt = {
    tipo, sede: sede?.nome ?? null,
    unidades: todas.map((u) => u.nome),
    trabalhadores, gr,
    dimensionamento: dimensionar(gr, trabalhadores),
    notas: [],
  };
  if (todas.length > 1 && new Set(todas.map((u) => u.gr)).size > 1)
    sesmt.notas.push(`Unidades com graus de risco diferentes: usado o maior (GR ${gr}).`);
  aplicarNotaHospital(sesmt, todas);
  if (PROFISSIONAIS.some(({ id }) => sesmt.dimensionamento[id].podeTrocarPorEnfermeiroParcial))
    sesmt.notas.push("Nota (***): o auxiliar/técnico de enfermagem pode ser substituído por enfermeiro do trabalho em tempo parcial.");
  return sesmt;
}

// Calcula todos os SESMT de uma organização (matriz + filiais).
// unidades: [{ nome, cnpj, uf, cnae, cnaePreponderante?, proprios, terceiros, meEpp?, responsavel? }]
// responsavel: nome da unidade com SESMT individual que vai atender esta (regionalizado).
export function calcularOrganizacao(entrada) {
  const unidades = entrada.map(prepararUnidade);
  const avisos = unidades.flatMap((u) => u.avisos);
  const validas = unidades.filter((u) => u.gr && u.trabalhadores > 0);

  // Unidade sem CNPJ: considera da mesma empresa da matriz (a primeira com CNPJ).
  const raizMatriz = unidades.find((u) => u.raiz)?.raiz ?? "";
  for (const u of validas) if (!u.raiz && raizMatriz) {
    u.raiz = raizMatriz;
    avisos.push(`${u.nome}: sem CNPJ informado; considerada da mesma empresa da matriz.`);
  }
  if (validas.some((u) => /^4[123]\./.test(u.cnae?.codigo ?? "")))
    avisos.push("Construção civil: canteiros de obra com menos de 1.000 trabalhadores no estado não são estabelecimentos à parte; fazem parte do SESMT da empresa responsável. Técnicos e auxiliares de enfermagem são dimensionados por canteiro (NR-04, 4.5.4).");
  const raizes = new Set(validas.map((u) => u.raiz).filter(Boolean));
  if (raizes.size > 1)
    avisos.push("Há unidades com CNPJ raiz diferente. Empresas diferentes não dividem SESMT: cada raiz foi calculada separadamente.");

  // 4.4.1.1: cada SESMT atende só um estado. Agrupa por raiz do CNPJ + UF.
  const grupos = new Map();
  for (const u of validas) {
    const chave = `${u.raiz || "sem-cnpj"}|${u.uf || "sem-uf"}`;
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(u);
  }

  const resultado = [];
  for (const [chave, grupo] of grupos) {
    const [r, uf] = chave.split("|");
    for (const u of grupo) u.individual = exigeSesmt(dimensionar(u.gr, u.contados));
    const individuais = grupo.filter((u) => u.individual);
    const demais = grupo.filter((u) => !u.individual);
    const sesmts = [];

    if (individuais.length) {
      // 4.4.3: quem se enquadra atende quem não se enquadra (regionalizado).
      const atendidasPor = new Map(individuais.map((u) => [u, []]));
      const maior = individuais.reduce((a, b) => (b.contados > a.contados ? b : a));
      for (const u of demais) {
        const escolhida = individuais.find((i) => i.nome === u.responsavel);
        if (u.responsavel && !escolhida)
          avisos.push(`${u.nome}: unidade responsável "${u.responsavel}" não tem SESMT individual; atribuída a ${maior.nome}.`);
        atendidasPor.get(escolhida ?? maior).push(u);
        u.atendidaPor = (escolhida ?? maior).nome;
      }
      for (const [sede, atendidas] of atendidasPor)
        sesmts.push(montarSesmt(atendidas.length ? "Regionalizado" : "Individual", sede, atendidas));
    } else {
      // 4.4.4: ninguém se enquadra sozinho, mas a soma no estado sim (estadual).
      const estadual = montarSesmt("Estadual", null, grupo);
      if (exigeSesmt(estadual.dimensionamento)) {
        sesmts.push(estadual);
        for (const u of grupo) u.atendidaPor = "SESMT Estadual";
      }
    }
    resultado.push({
      raiz: r === "sem-cnpj" ? "" : r, uf: uf === "sem-uf" ? "" : uf,
      unidades: grupo, sesmts,
      obrigado: sesmts.length > 0,
      minimoParaSesmt: Math.min(...grupo.map((u) => minimoParaSesmt(u.gr))),
    });
  }
  return { grupos: resultado, unidades, avisos };
}

// Texto curto: "2 integrais + 1 parcial (mín. 3h)".
export function descrever(p) {
  const partes = [];
  if (p.integral) partes.push(`${p.integral} ${p.integral > 1 ? "integrais" : "integral"}`);
  if (p.parcial) partes.push(`${p.parcial} ${p.parcial > 1 ? "parciais" : "parcial"} (mín. 3h)`);
  return partes.join(" + ") || "—";
}
