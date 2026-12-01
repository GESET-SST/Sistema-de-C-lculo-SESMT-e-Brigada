// Dimensionamento da CIPA conforme a NR-05 (Portaria MTP nº 422/2021).
// Quadro I vem de src/dados/nr05-quadro1.js (extraído da planilha da Edna); as regras ficam aqui.

import QUADRO1 from "./dados/nr05-quadro1.js";
import { buscarCnae } from "./sesmt.js";
import { valido as cnpjValido, formatar as formatarCnpj } from "./cnpj.js";

const ULTIMA = QUADRO1[QUADRO1.length - 1]; // 5.001 a 10.000
// Acima de 10.000: a cada grupo de 2.500, +1 (GR 1 e 2) ou +2 (GR 3 e 4), em efetivos e suplentes.
const ACRESCIMO_ACIMA_10000 = [1, 1, 2, 2];

export function gruposAcimaDe10000(n) {
  return n > 10000 ? Math.ceil((n - 10000) / 2500) : 0;
}

// Membros eleitos pelos empregados (efetivos e suplentes). Os indicados pela organização são em igual número.
export function membrosEleitos(gr, empregados) {
  const n = Math.max(0, Math.floor(Number(empregados) || 0));
  const i = Number(gr) - 1;
  if (i < 0 || i > 3) throw new Error(`Grau de risco inválido: ${gr}`);
  if (n > 10000) {
    const extra = gruposAcimaDe10000(n) * ACRESCIMO_ACIMA_10000[i];
    return { efetivos: ULTIMA.efetivos[i] + extra, suplentes: ULTIMA.suplentes[i] + extra };
  }
  const faixa = QUADRO1.find((f) => n >= f.de && n <= f.ate);
  return faixa ? { efetivos: faixa.efetivos[i], suplentes: faixa.suplentes[i] } : { efetivos: 0, suplentes: 0 };
}

// Treinamento (5.7.4): carga mínima por GR e parte presencial.
export function treinamento(gr, nomeado) {
  const carga = [8, 12, 16, 20][gr - 1];
  if (nomeado) return { carga, presencial: 0, texto: "Pode ser feito integralmente a distância (EAD) ou semipresencial (5.7.4.3), contemplando os riscos específicos do estabelecimento (5.7.4.4)." };
  if (gr === 1) return { carga, presencial: 0, texto: "Pode ser feito integralmente a distância (EAD) ou semipresencial (5.7.4.3), contemplando os riscos específicos do estabelecimento (5.7.4.4)." };
  const presencial = gr === 2 ? 4 : 8;
  return { carga, presencial, texto: `Carga horária mínima presencial de ${presencial} horas (5.7.4.2). No máximo 8 horas por dia (5.7.4.1).` };
}

// entrada: { empresa, cnpj, cnae, empregados, atendidoPorSesmt, mei }
export function calcularCipa(entrada) {
  const avisos = [];
  const cnae = buscarCnae(entrada.cnae);
  if (!cnae) return { erro: "Selecione o CNAE do estabelecimento." };
  const empregados = Math.max(0, Math.floor(Number(entrada.empregados) || 0));
  if (!empregados) return { erro: "Informe o número de empregados do estabelecimento." };
  if (entrada.cnpj && !cnpjValido(entrada.cnpj)) avisos.push(`CNPJ ${entrada.cnpj} parece inválido (dígitos não conferem).`);

  const gr = cnae.gr;
  const eleitos = membrosEleitos(gr, empregados);
  const indicados = { ...eleitos }; // a organização indica o mesmo número (composição paritária)
  const nomeado = eleitos.efetivos === 0;
  const notas = [];

  if (nomeado) {
    if (entrada.mei) notas.push("MEI: dispensado de nomear o representante da NR-05 (5.4.13.2).");
    else if (entrada.atendidoPorSesmt) notas.push("Estabelecimento atendido por SESMT: o SESMT deve desempenhar as atribuições da CIPA (5.4.13.1).");
    else notas.push("Não se enquadra no Quadro I: a organização deve nomear um representante, entre seus empregados, para auxiliar nas ações de prevenção (5.4.13).");
  }
  if (empregados > 10000) {
    notas.push(`Acima de 10.000: ${gruposAcimaDe10000(empregados)} grupo(s) de 2.500 somados à faixa de 5.001 a 10.000 (+${ACRESCIMO_ACIMA_10000[gr - 1]} efetivo e suplente por grupo).`);
    avisos.push("A planilha original vai só até 10.000 empregados; acima disso o app aplica o acréscimo por grupo de 2.500 do Quadro I (fração conta como grupo). Confirmar com o responsável técnico.");
  }
  if (/^4[123]\./.test(cnae.codigo))
    avisos.push("Construção civil: canteiros de obra e frentes de trabalho seguem o Anexo I da NR-05 (CIPA da Indústria da Construção), que tem regras próprias.");

  return {
    empresa: (entrada.empresa ?? "").trim(),
    cnpj: entrada.cnpj ? formatarCnpj(entrada.cnpj) : "",
    cnae, gr, empregados,
    eleitos, indicados,
    totalMembros: (eleitos.efetivos + eleitos.suplentes) * 2,
    nomeado,
    treinamento: treinamento(gr, nomeado),
    notas, avisos,
  };
}
