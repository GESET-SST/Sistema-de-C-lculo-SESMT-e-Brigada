// Dimensionamento da Brigada de Incêndio conforme a IN 28 do CBMSC (vigente desde 24/04/2024).
// Tabela 3 e ocupações vêm de src/dados/in28.js; as regras ficam aqui.

import IN28 from "./dados/in28.js";

export const OCUPACOES = IN28.ocupacoes;
export const CURRICULOS = IN28.curriculos;

export const TIPOS_EVENTO = [
  { id: "livreSemLimite", nome: "Ao ar livre, sem delimitação de área e de público" },
  { id: "livreComLimite", nome: "Ao ar livre, com delimitação de área e limitação de público" },
  { id: "cobertoAberto", nome: "Local coberto, aberto nas laterais, com limitação de público" },
  { id: "cobertoFechado", nome: "Local coberto, fechado nas laterais, com limitação de público" },
  { id: "edificacaoF6F11", nome: "Edificação classificada como F-6 ou F-11" },
];

const SEM_BRIGADA = {
  A1: "Não se aplica (recomenda-se a capacitação EaD do CBMSC).",
  A2: "Não se aplica (recomenda-se a capacitação EaD do CBMSC).",
  J1: "Isento de brigadistas orgânicos.",
  M4: "Isento de brigadistas orgânicos.",
  M11: "Isento de brigadistas orgânicos.",
};
const PERCENTUAL_POPULACAO = { L1: 0.5, L2: 0.75, L3: 0.75, M2: 0.75 };
const MINIMO_ORGANICOS = 3; // Art. 16 §2
const BONUS_SPRINKLER = 5; // Tabela 3, nota 1
const LOTACAO_F7_F11 = 250; // Tabela 3, nota 2
const DEA_CIRCULACAO = 1500; // Art. 34

export const codigo = (sigla) => String(sigla ?? "").replace("-", "").trim().toUpperCase();

export function buscarOcupacao(sigla) {
  return OCUPACOES.find((o) => codigo(o.sigla) === codigo(sigla)) ?? null;
}

// "75% Intermediário 25% Avançado" -> [{nivel:"Intermediário", pct:0.75}, {nivel:"Avançado", pct:0.25}]
export function lerNivel(texto) {
  const partes = [...String(texto).matchAll(/(\d+)\s*%\s*(Básico|Intermediário|Avançado)/g)];
  if (partes.length) return partes.map((m) => ({ nivel: m[2], pct: Number(m[1]) / 100 }));
  const unico = String(texto).match(/Básico|Intermediário|Avançado/);
  return unico ? [{ nivel: unico[0], pct: 1 }] : [];
}

const ORDEM = { Básico: 1, Intermediário: 2, Avançado: 3 };

// Reparte o total entre os níveis. Arredonda para cima o nível mais alto,
// para nunca faltar gente com o treinamento mais exigente.
export function repartirPorNivel(total, niveis) {
  const r = { Básico: 0, Intermediário: 0, Avançado: 0 };
  if (!total || !niveis.length) return r;
  const ordenados = [...niveis].sort((a, b) => ORDEM[b.nivel] - ORDEM[a.nivel]);
  let restante = total;
  ordenados.forEach((n, i) => {
    const qtd = i === ordenados.length - 1 ? restante : Math.min(restante, Math.ceil(total * n.pct));
    r[n.nivel] += qtd;
    restante -= qtd;
  });
  return r;
}

// M-1 (túnel): depende do comprimento, não da população.
export function organicosTunel(comprimento) {
  const c = Number(comprimento) || 0;
  if (c <= 200) return { quantidade: 0, nivel: "-", regra: "Túnel até 200 m: isento." };
  if (c <= 500) return { quantidade: 2, nivel: "Básico", regra: "Túnel de 200 a 500 m." };
  if (c <= 1000) return { quantidade: 2, nivel: "50% Básico 50% Intermediário", regra: "Túnel de 500 a 1.000 m." };
  return { quantidade: 2 + Math.ceil((c - 1000) / 1000), nivel: "Intermediário", regra: "Túnel acima de 1.000 m: 2 + 1 a cada 1.000 m." };
}

// Brigadistas orgânicos de um turno (Tabela 3).
export function organicosPorTurno(sigla, populacao, { sprinkler = false, comprimentoTunel = 0 } = {}) {
  const cod = codigo(sigla);
  const pop = Math.max(0, Math.floor(Number(populacao) || 0));
  const linha = IN28.tabela3[cod];

  if (cod === "M1") return organicosTunel(comprimentoTunel);
  if (SEM_BRIGADA[cod]) return { quantidade: 0, nivel: "-", regra: SEM_BRIGADA[cod] };
  if (PERCENTUAL_POPULACAO[cod]) {
    const pct = PERCENTUAL_POPULACAO[cod];
    return { quantidade: Math.ceil(pop * pct), nivel: linha.nivel, regra: `Treinar ${pct * 100}% da população fixa.` };
  }
  if (!linha) throw new Error(`Ocupação sem regra na Tabela 3: ${sigla}`);

  const gpf = linha.gpf + (sprinkler ? BONUS_SPRINKLER : 0);
  const ehF7F11 = cod === "F7" || cod === "F11";
  const limite = ehF7F11 ? LOTACAO_F7_F11 : linha.isencao;
  if (pop <= limite) {
    const regra = ehF7F11
      ? `Exigido só acima de ${LOTACAO_F7_F11} pessoas (Tabela 3, nota 2).`
      : `População fixa até ${linha.isencao}: isento (Art. 7º).`;
    return { quantidade: 0, nivel: linha.nivel, regra };
  }
  const calculado = Math.ceil(pop / gpf);
  const quantidade = Math.max(MINIMO_ORGANICOS, calculado);
  let regra = `1 brigadista a cada ${gpf} pessoas${sprinkler ? ` (GPF ${linha.gpf} + 5 por sprinklers)` : ""}: ${pop} ÷ ${gpf} = ${calculado}.`;
  if (quantidade > calculado) regra += ` Mínimo de ${MINIMO_ORGANICOS} (Art. 16 §2).`;
  return { quantidade, nivel: linha.nivel, regra };
}

// Tabela 1: brigadistas particulares por área (C-3, I-2, I-3).
export function particularesPorArea(sigla, area) {
  const cod = codigo(sigla);
  const a = Number(area) || 0;
  if (!["C3", "I2", "I3"].includes(cod)) return { quantidade: 0, regra: null };
  const base = cod === "I3" ? 2 : 1;
  if (a < 20000) return { quantidade: 0, regra: "Área abaixo de 20.000 m²: não exige brigadista particular (Tabela 1)." };
  if (a <= 50000) return { quantidade: base, regra: `Área entre 20.000 e 50.000 m²: ${base} brigadista(s) particular(es) (Tabela 1).` };
  const extra = Math.ceil((a - 50000) / 50000);
  return { quantidade: base + extra, regra: `Acima de 50.000 m²: ${base} + 1 a cada 50.000 m² excedentes (Tabela 1).` };
}

// Tabela 2: brigadistas particulares por público (eventos temporários, F-6 e F-11).
export function particularesPorPublico(tipoEvento, publico) {
  const p = Math.max(0, Math.floor(Number(publico) || 0));
  if (!tipoEvento || tipoEvento === "livreSemLimite") return { quantidade: 0, regra: tipoEvento ? "Não se aplica (Tabela 2)." : null };
  const [minimo, faixa] = tipoEvento === "livreComLimite" ? [1000, 2000] : [500, 1000];
  if (p < minimo) return { quantidade: 0, regra: `Público abaixo de ${minimo}: não se aplica (Tabela 2).` };
  if (p <= faixa) return { quantidade: 1, regra: `Público de ${minimo} a ${faixa}: 1 brigadista particular (Tabela 2).` };
  return { quantidade: 1 + Math.ceil((p - faixa) / 1000), regra: `Acima de ${faixa}: 1 + 1 a cada 1.000 pessoas (Tabela 2).` };
}

// Art. 34: DEA obrigatório com população ou circulação diária a partir de 1.500 pessoas
// em estádios/ginásios, shoppings, hotéis, eventos temporários e grupo F.
export function avaliarDea(sigla, circulacao, evento) {
  const c = Number(circulacao) || 0;
  if (c < DEA_CIRCULACAO) return null;
  const cod = codigo(sigla);
  const listado = cod.startsWith("F") || cod === "C3" || cod.startsWith("B") || Boolean(evento);
  return listado
    ? { obrigatorio: true, texto: `DEA obrigatório: circulação de ${c} pessoas (≥ ${DEA_CIRCULACAO}, Art. 34). Também é preciso treinar pessoas para operar o DEA e fazer RCP.` }
    : { obrigatorio: false, texto: `Circulação de ${c} pessoas (≥ ${DEA_CIRCULACAO}): conferir se a ocupação está entre as do Art. 34 que exigem DEA.` };
}

// entrada: { ocupacao: "J-2", turnos: [{ nome, populacao }], sprinkler, area, comprimentoTunel,
//            tipoEvento, publico, circulacao }
export function calcularBrigada(entrada) {
  const ocupacao = buscarOcupacao(entrada.ocupacao);
  if (!ocupacao) throw new Error(`Ocupação não encontrada: ${entrada.ocupacao}`);
  const turnos = (entrada.turnos ?? []).map((t, i) => {
    const r = organicosPorTurno(ocupacao.sigla, t.populacao, entrada);
    return {
      nome: t.nome || `Turno ${i + 1}`,
      populacao: Math.max(0, Math.floor(Number(t.populacao) || 0)),
      ...r,
      porNivel: repartirPorNivel(r.quantidade, lerNivel(r.nivel)),
    };
  });
  const area = particularesPorArea(ocupacao.sigla, entrada.area);
  const publico = particularesPorPublico(entrada.tipoEvento, entrada.publico);
  const niveisUsados = new Set(turnos.flatMap((t) => Object.entries(t.porNivel).filter(([, q]) => q > 0).map(([n]) => n)));
  return {
    ocupacao,
    sprinkler: Boolean(entrada.sprinkler),
    turnos,
    totalOrganicos: turnos.reduce((s, t) => s + t.quantidade, 0),
    particulares: { porArea: area, porPublico: publico, total: area.quantidade + publico.quantidade },
    dea: avaliarDea(ocupacao.sigla, entrada.circulacao, entrada.tipoEvento),
    curriculos: [...niveisUsados].sort((a, b) => ORDEM[a] - ORDEM[b]).map((n) => ({ nivel: n, texto: CURRICULOS[n] })),
    curriculoParticular: area.quantidade + publico.quantidade > 0 ? CURRICULOS.Particular : null,
    notas: [
      "Arredondamento sempre para o inteiro superior (notas gerais da IN 28).",
      "Só contam funcionários da edificação; o dimensionamento é feito por turno (Arts. 14 e 15).",
      ...(ocupacao.sigla === "F-11" && area.quantidade + publico.quantidade > 0
        ? ["F-11: brigadistas particulares durante todo o funcionamento (Tabela 2, nota 1)."] : []),
    ],
  };
}
