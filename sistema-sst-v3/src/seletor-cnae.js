// Seletores prontos: CNAE, ocupação da brigada (IN 01) e UF. Todos com barra de pesquisa.

import { criarSeletor } from "./seletor.js";
import { pesquisarCnae, buscarCnae, secaoDoCnae } from "./sesmt.js";
import { OCUPACOES } from "./brigada.js";

const semAcento = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const combina = (texto, alvo) => semAcento(texto).split(/\s+/).filter(Boolean).every((p) => semAcento(alvo).includes(p));

const itemCnae = (c) => {
  const s = secaoDoCnae(c.codigo);
  return { valor: c.codigo, rotulo: c.codigo, detalhe: c.descricao, selo: `GR ${c.gr}`, grupo: s ? `${s.letra} · ${s.nome}` : "Outros", dado: c };
};

export function criarSeletorCnae(raiz, { aoMudar = () => {}, placeholder = "Selecione o CNAE" } = {}) {
  return criarSeletor(raiz, {
    placeholder,
    dicaBusca: "Código (com ou sem ponto) ou nome da atividade",
    pesquisar: (t) => pesquisarCnae(t).map(itemCnae),
    resolver: (t) => { const c = buscarCnae(t); return c ? itemCnae(c) : null; },
    aoMudar: (it) => aoMudar(it?.dado ?? null),
  });
}

const ordenar = (a, b) => a.sigla.localeCompare(b.sigla, "pt-BR", { numeric: true });
const nomeCurto = (o) => o.descricao.split(":")[0].replace(/^[A-M]-\d+\s*/, "");
const ITENS_OCUPACAO = [...OCUPACOES].sort(ordenar).sort((a, b) => a.sigla[0].localeCompare(b.sigla[0]))
  .map((o) => ({ valor: o.sigla, rotulo: o.sigla, detalhe: nomeCurto(o), grupo: o.grupo, busca: `${o.sigla} ${o.sigla.replace("-", "")} ${o.descricao}` }));

export function criarSeletorOcupacao(raiz, { aoMudar = () => {} } = {}) {
  return criarSeletor(raiz, {
    placeholder: "Selecione a ocupação",
    dicaBusca: "Sigla (ex.: I-2) ou o que a edificação é (ex.: shopping, depósito)",
    pesquisar: (t) => ITENS_OCUPACAO.filter((it) => !t.trim() || combina(t, it.busca)),
    resolver: (t) => ITENS_OCUPACAO.find((it) => semAcento(it.valor.replace("-", "")) === semAcento(t.replace(/[-\s]/g, ""))) ?? null,
    aoMudar: (it) => aoMudar(it?.valor ?? ""),
  });
}

const UFS = [
  ["AC", "Acre"], ["AL", "Alagoas"], ["AP", "Amapá"], ["AM", "Amazonas"], ["BA", "Bahia"], ["CE", "Ceará"],
  ["DF", "Distrito Federal"], ["ES", "Espírito Santo"], ["GO", "Goiás"], ["MA", "Maranhão"], ["MT", "Mato Grosso"],
  ["MS", "Mato Grosso do Sul"], ["MG", "Minas Gerais"], ["PA", "Pará"], ["PB", "Paraíba"], ["PR", "Paraná"],
  ["PE", "Pernambuco"], ["PI", "Piauí"], ["RJ", "Rio de Janeiro"], ["RN", "Rio Grande do Norte"], ["RS", "Rio Grande do Sul"],
  ["RO", "Rondônia"], ["RR", "Roraima"], ["SC", "Santa Catarina"], ["SP", "São Paulo"], ["SE", "Sergipe"], ["TO", "Tocantins"],
].map(([sigla, nome]) => ({ valor: sigla, rotulo: sigla, detalhe: nome }));

export function criarSeletorUf(raiz, { inicial = "SC" } = {}) {
  const s = criarSeletor(raiz, {
    placeholder: "UF",
    dicaBusca: "Sigla ou nome do estado",
    pesquisar: (t) => UFS.filter((u) => !t.trim() || combina(t, `${u.valor} ${u.detalhe}`)),
    resolver: (t) => UFS.find((u) => u.valor === t.trim().toUpperCase()) ?? null,
  });
  s.definir(inicial);
  return s;
}
