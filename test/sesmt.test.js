import { test } from "node:test";
import assert from "node:assert/strict";
import { dimensionar, gruposAcimaDe5000, buscarCnae, minimoParaSesmt, calcularOrganizacao, exigeSesmt, indiceFaixa } from "../src/sesmt.js";
import { valido, raiz } from "../src/cnpj.js";

const q = (d, id) => [d[id].integral, d[id].parcial];

test("CNAE vira grau de risco", () => {
  assert.equal(buscarCnae("01.11-3").gr, 3);
  assert.equal(buscarCnae("0111-3").gr, 3);
  assert.equal(buscarCnae("99.99-9"), null);
});

test("mínimo para SESMT por GR bate com a NR-04", () => {
  assert.deepEqual([1, 2, 3, 4].map(minimoParaSesmt), [501, 501, 101, 50]);
});

test("faixas do Anexo II", () => {
  assert.equal(indiceFaixa(49), -1);
  assert.equal(indiceFaixa(50), 0);
  assert.equal(indiceFaixa(100), 0);
  assert.equal(indiceFaixa(101), 1);
  assert.equal(indiceFaixa(5000), 6);
});

test("Anexo II conferido com o texto da norma (amostra)", () => {
  // GR 3, 2.001-3.500: 6 téc, 1 eng, 1 aux, 1 enf, 1 méd
  const d = dimensionar(3, 3000);
  assert.deepEqual(q(d, "tecnico"), [6, 0]);
  assert.deepEqual(q(d, "engenheiro"), [1, 0]);
  assert.deepEqual(q(d, "enfermeiro"), [1, 0]);
  // GR 4, 101-250: 2 téc, 1* eng, 1* méd
  const d4 = dimensionar(4, 200);
  assert.deepEqual(q(d4, "tecnico"), [2, 0]);
  assert.deepEqual(q(d4, "engenheiro"), [0, 1]);
  assert.deepEqual(q(d4, "medico"), [0, 1]);
  // GR 1, 3.501-5.000: 2 téc, 1 eng, 1 aux, 1* enf, 1 méd
  const d1 = dimensionar(1, 4000);
  assert.deepEqual(q(d1, "tecnico"), [2, 0]);
  assert.deepEqual(q(d1, "enfermeiro"), [0, 1]);
  // GR 2, 1.001-2.000: aux 1*** -> integral, com opção de trocar
  const d2 = dimensionar(2, 1500);
  assert.deepEqual(q(d2, "auxEnfermagem"), [1, 0]);
  assert.equal(d2.auxEnfermagem.podeTrocarPorEnfermeiroParcial, true);
});

test("grupos acima de 5.000: 4.000 ou fração acima de 2.000", () => {
  assert.equal(gruposAcimaDe5000(5000), 0);
  assert.equal(gruposAcimaDe5000(5500), 0);   // planilha dava 1
  assert.equal(gruposAcimaDe5000(7000), 0);   // sobra = 2.000, não passa de 2.000
  assert.equal(gruposAcimaDe5000(7001), 1);
  assert.equal(gruposAcimaDe5000(9000), 1);
  assert.equal(gruposAcimaDe5000(11001), 2);
});

test("acima de 5.000 soma a coluna extra e mantém tempo parcial", () => {
  const d = dimensionar(3, 9000); // 1 grupo
  assert.deepEqual(q(d, "tecnico"), [8 + 3, 0]);
  const d1 = dimensionar(1, 9000);
  assert.deepEqual(q(d1, "engenheiro"), [1, 1]); // 1 + 1*
  assert.deepEqual(q(d1, "medico"), [1, 1]);
  assert.deepEqual(q(d1, "enfermeiro"), [0, 1]); // sem coluna extra
});

test("abaixo do mínimo não exige SESMT", () => {
  assert.equal(exigeSesmt(dimensionar(1, 500)), false);
  assert.equal(exigeSesmt(dimensionar(4, 49)), false);
  assert.equal(exigeSesmt(dimensionar(4, 50)), true);
});

test("CNPJ: dígitos e raiz", () => {
  assert.equal(valido("81.000.580/0001-19"), true); // CNPJ do exemplo da planilha
  assert.equal(valido("81.000.580/0001-18"), false);
  assert.equal(raiz("81.000.580/0002-00"), "81000580");
});

// CNAE GR3: 01.11-3. Para GR1, procura um da tabela.
import CNAE from "../src/dados/cnae.js";
const gr = (n) => CNAE.find((c) => c.gr === n).codigo;

test("individual: unidade que se enquadra sozinha", () => {
  const r = calcularOrganizacao([{ nome: "Matriz", cnpj: "81.000.580/0001-19", uf: "SC", cnae: gr(3), proprios: 150, terceiros: 0 }]);
  const s = r.grupos[0].sesmts;
  assert.equal(s.length, 1);
  assert.equal(s[0].tipo, "Individual");
  assert.deepEqual(q(s[0].dimensionamento, "tecnico"), [1, 0]); // GR3 101-250
});

test("terceiros sem SESMT somam aos próprios", () => {
  const r = calcularOrganizacao([{ nome: "M", uf: "SC", cnae: gr(3), proprios: 60, terceiros: 41 }]);
  assert.equal(r.grupos[0].sesmts[0].trabalhadores, 101);
});

test("regionalizado: a que se enquadra atende a filial", () => {
  const r = calcularOrganizacao([
    { nome: "Matriz", cnpj: "81.000.580/0001-19", uf: "SC", cnae: gr(3), proprios: 200 },
    { nome: "Filial", cnpj: "81.000.580/0002-00", uf: "SC", cnae: gr(3), proprios: 60 },
  ]);
  const s = r.grupos[0].sesmts;
  assert.equal(s.length, 1);
  assert.equal(s[0].tipo, "Regionalizado");
  assert.equal(s[0].trabalhadores, 260);
  assert.deepEqual(q(s[0].dimensionamento, "tecnico"), [2, 0]); // GR3 251-500
});

test("estadual: nenhuma se enquadra, a soma sim (maior GR)", () => {
  const r = calcularOrganizacao([
    { nome: "A", cnpj: "81.000.580/0001-19", uf: "SC", cnae: gr(3), proprios: 50 },
    { nome: "B", cnpj: "81.000.580/0002-00", uf: "SC", cnae: gr(1), proprios: 70 },
  ]);
  const s = r.grupos[0].sesmts;
  assert.equal(s[0].tipo, "Estadual");
  assert.equal(s[0].gr, 3);
  assert.equal(s[0].trabalhadores, 120);
});

test("nenhuma obrigação quando a soma não alcança", () => {
  const r = calcularOrganizacao([{ nome: "A", uf: "SC", cnae: gr(1), proprios: 300 }]);
  assert.equal(r.grupos[0].obrigado, false);
});

test("estados diferentes não dividem SESMT", () => {
  const r = calcularOrganizacao([
    { nome: "SC", cnpj: "81.000.580/0001-19", uf: "SC", cnae: gr(3), proprios: 80 },
    { nome: "PR", cnpj: "81.000.580/0002-00", uf: "PR", cnae: gr(3), proprios: 80 },
  ]);
  assert.equal(r.grupos.length, 2);
  assert.ok(r.grupos.every((g) => !g.obrigado));
});

test("duas que se enquadram: cada uma individual; filial vai para a escolhida", () => {
  const r = calcularOrganizacao([
    { nome: "A", cnpj: "81.000.580/0001-19", uf: "SC", cnae: gr(3), proprios: 300 },
    { nome: "B", cnpj: "81.000.580/0002-00", uf: "SC", cnae: gr(3), proprios: 150 },
    { nome: "C", cnpj: "81.000.580/0003-91", uf: "SC", cnae: gr(3), proprios: 20, responsavel: "B" },
  ]);
  const [a, b] = r.grupos[0].sesmts;
  assert.equal(a.tipo, "Individual");
  assert.equal(b.tipo, "Regionalizado");
  assert.equal(b.trabalhadores, 170);
});

test("ME/EPP de GR 1 e 2 contam metade", () => {
  const r = calcularOrganizacao([{ nome: "A", uf: "SC", cnae: gr(2), proprios: 1000, meEpp: true }]);
  assert.equal(r.grupos[0].obrigado, false); // conta 500
});

test("atividade preponderante de GR maior prevalece", () => {
  const r = calcularOrganizacao([{ nome: "A", uf: "SC", cnae: gr(1), cnaePreponderante: gr(4), proprios: 60 }]);
  assert.equal(r.unidades[0].gr, 4);
  assert.equal(r.grupos[0].obrigado, true);
});

test("Nota A: saúde acima de 500 exige enfermeiro integral", () => {
  const hosp = CNAE.find((c) => c.codigo.startsWith("86.10"));
  const r = calcularOrganizacao([{ nome: "Hospital", uf: "SC", cnae: hosp.codigo, proprios: 600 }]);
  const d = r.grupos[0].sesmts[0].dimensionamento;
  assert.equal(d.enfermeiro.integral, 1);
});

import { pesquisarCnae, secaoDoCnae } from "../src/sesmt.js";

test("CNAE: aceita com e sem pontuação, subclasse e 4 dígitos", () => {
  for (const t of ["01.11-3", "01113", "0111-3", "0111-3/01", "0111301", "0111", " 01 11 3 "])
    assert.equal(buscarCnae(t)?.codigo, "01.11-3", t);
  assert.equal(buscarCnae("011"), null);
});

test("pesquisa por código parcial e por descrição sem acento", () => {
  assert.ok(pesquisarCnae("011").every((c) => c.codigo.startsWith("01.1")));
  assert.ok(pesquisarCnae("4120").some((c) => c.codigo === "41.20-4"));
  const r = pesquisarCnae("construcao edificios");
  assert.ok(r.some((c) => c.codigo === "41.20-4"));
  assert.ok(pesquisarCnae("HOSPITALAR").some((c) => c.codigo.startsWith("86.10")));
});

test("todo CNAE tem seção", () => {
  for (const c of CNAE) assert.ok(secaoDoCnae(c.codigo), c.codigo);
});

test("filial sem CNPJ entra na empresa da matriz", () => {
  const r = calcularOrganizacao([
    { nome: "Matriz", cnpj: "81.000.580/0001-19", uf: "SC", cnae: gr(3), proprios: 200 },
    { nome: "Filial", uf: "SC", cnae: gr(3), proprios: 60 },
  ]);
  assert.equal(r.grupos.length, 1);
  assert.equal(r.grupos[0].sesmts[0].tipo, "Regionalizado");
});
