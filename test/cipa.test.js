import { test } from "node:test";
import assert from "node:assert/strict";
import { membrosEleitos, calcularCipa, treinamento, gruposAcimaDe10000 } from "../src/cipa.js";

const m = (gr, n) => { const r = membrosEleitos(gr, n); return [r.efetivos, r.suplentes]; };

test("Quadro I conferido com a NR-05 (GR 4, todas as faixas)", () => {
  // efetivos GR4: 20-29:1 30-50:2 51-80:3 81-100:3 101-120:4 121-140:4 141-300:4 301-500:5 501-1000:6 1001-2500:9 2501-5000:11 5001-10000:13
  const ns = [20, 30, 51, 81, 101, 121, 141, 301, 501, 1001, 2501, 5001];
  assert.deepEqual(ns.map((n) => membrosEleitos(4, n).efetivos), [1, 2, 3, 3, 4, 4, 4, 5, 6, 9, 11, 13]);
  assert.deepEqual(ns.map((n) => membrosEleitos(4, n).suplentes), [1, 1, 2, 2, 2, 2, 3, 4, 5, 7, 8, 10]);
});

test("GR 1 só começa em 81 empregados", () => {
  assert.deepEqual(m(1, 80), [0, 0]);
  assert.deepEqual(m(1, 81), [1, 1]);
  assert.deepEqual(m(1, 10000), [8, 6]);
});

test("exemplo da planilha: GR 3 com 43 empregados", () => {
  assert.deepEqual(m(3, 43), [1, 1]);
});

test("abaixo de 20: ninguém eleito, representante nomeado", () => {
  assert.deepEqual(m(3, 19), [0, 0]);
  const r = calcularCipa({ cnae: "41.20-4", empregados: 10 });
  assert.equal(r.nomeado, true);
  assert.equal(r.treinamento.presencial, 0);
});

test("acima de 10.000: +1 (GR1/2) ou +2 (GR3/4) por grupo de 2.500", () => {
  assert.equal(gruposAcimaDe10000(10000), 0);
  assert.equal(gruposAcimaDe10000(10001), 1);
  assert.equal(gruposAcimaDe10000(15000), 2);
  assert.deepEqual(m(3, 15000), [12 + 4, 8 + 4]);
  assert.deepEqual(m(1, 12500), [8 + 1, 6 + 1]);
});

test("treinamento por grau de risco", () => {
  assert.deepEqual([1, 2, 3, 4].map((g) => treinamento(g).carga), [8, 12, 16, 20]);
  assert.deepEqual([1, 2, 3, 4].map((g) => treinamento(g).presencial), [0, 4, 8, 8]);
});

test("composição paritária e total", () => {
  const r = calcularCipa({ empresa: "X", cnae: "01.11-3", empregados: 600 });
  assert.equal(r.gr, 3);
  assert.deepEqual(r.eleitos, { efetivos: 6, suplentes: 4 });
  assert.deepEqual(r.indicados, r.eleitos);
  assert.equal(r.totalMembros, 20);
});

test("erros de entrada", () => {
  assert.ok(calcularCipa({ cnae: "", empregados: 50 }).erro);
  assert.ok(calcularCipa({ cnae: "01113", empregados: 0 }).erro);
});
