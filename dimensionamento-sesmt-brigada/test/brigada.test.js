import { test } from "node:test";
import assert from "node:assert/strict";
import { organicosPorTurno, particularesPorArea, particularesPorPublico, repartirPorNivel, lerNivel, calcularBrigada, avaliarDea, organicosTunel, OCUPACOES } from "../src/brigada.js";

test("todas as ocupações têm regra", () => {
  for (const o of OCUPACOES) assert.doesNotThrow(() => organicosPorTurno(o.sigla, 100, { comprimentoTunel: 300 }), o.sigla);
});

test("exemplo da planilha: J-2, 115 diurno / 4 noturno, sem sprinkler", () => {
  assert.equal(organicosPorTurno("J-2", 115).quantidade, 5); // 115/25 = 4,6 -> 5
  assert.equal(organicosPorTurno("J-2", 4).quantidade, 0);
});

test("isenção e mínimo de 3", () => {
  assert.equal(organicosPorTurno("D-1", 10).quantidade, 0);
  assert.equal(organicosPorTurno("D-1", 11).quantidade, 3);
  assert.equal(organicosPorTurno("D-1", 60).quantidade, 4);
});

test("sprinkler aumenta o GPF em 5", () => {
  assert.equal(organicosPorTurno("D-1", 80).quantidade, 6);              // 80/15
  assert.equal(organicosPorTurno("D-1", 80, { sprinkler: true }).quantidade, 4); // 80/20
});

test("F-7 e F-11 só acima de 250", () => {
  assert.equal(organicosPorTurno("F-11", 250).quantidade, 0);
  assert.equal(organicosPorTurno("F-11", 251).quantidade, 51);
});

test("exceções", () => {
  assert.equal(organicosPorTurno("A-1", 500).quantidade, 0);
  assert.equal(organicosPorTurno("J-1", 500).quantidade, 0);
  assert.equal(organicosPorTurno("L-1", 9).quantidade, 5);
  assert.equal(organicosPorTurno("M-2", 10).quantidade, 8);
});

test("túnel por comprimento", () => {
  assert.equal(organicosTunel(200).quantidade, 0);
  assert.equal(organicosTunel(400).quantidade, 2);
  assert.equal(organicosTunel(2500).quantidade, 4);
});

test("divisão por nível nunca passa do total e arredonda o nível mais alto para cima", () => {
  assert.deepEqual(repartirPorNivel(3, lerNivel("75% Intermediário 25% Avançado")), { Básico: 0, Intermediário: 2, Avançado: 1 });
  assert.deepEqual(repartirPorNivel(5, lerNivel("50% Intermediário 50% Avançado")), { Básico: 0, Intermediário: 2, Avançado: 3 });
  assert.deepEqual(repartirPorNivel(5, lerNivel("50% Básico 50% Intermediário")), { Básico: 2, Intermediário: 3, Avançado: 0 });
  assert.deepEqual(repartirPorNivel(4, lerNivel("Básico")), { Básico: 4, Intermediário: 0, Avançado: 0 });
});

test("Tabela 1: particulares por área", () => {
  assert.equal(particularesPorArea("C-3", 19999).quantidade, 0);
  assert.equal(particularesPorArea("C-3", 25000).quantidade, 1);
  assert.equal(particularesPorArea("I-3", 25000).quantidade, 2);
  assert.equal(particularesPorArea("I-2", 120000).quantidade, 3);
  assert.equal(particularesPorArea("J-2", 120000).quantidade, 0);
});

test("Tabela 2: particulares por público", () => {
  assert.equal(particularesPorPublico("livreComLimite", 999).quantidade, 0);
  assert.equal(particularesPorPublico("livreComLimite", 2000).quantidade, 1);
  assert.equal(particularesPorPublico("livreComLimite", 3500).quantidade, 3);
  assert.equal(particularesPorPublico("edificacaoF6F11", 500).quantidade, 1);
  assert.equal(particularesPorPublico("cobertoFechado", 1001).quantidade, 2);
  assert.equal(particularesPorPublico("livreSemLimite", 9000).quantidade, 0);
});

test("DEA a partir de 1.500", () => {
  assert.equal(avaliarDea("C-3", 1499), null);
  assert.equal(avaliarDea("C-3", 1500).obrigatorio, true);
  assert.equal(avaliarDea("I-1", 1500).obrigatorio, false);
});

test("cálculo completo", () => {
  const r = calcularBrigada({ ocupacao: "I-3", turnos: [{ nome: "Diurno", populacao: 100 }, { nome: "Noturno", populacao: 30 }], area: 60000 });
  assert.equal(r.turnos[0].quantidade, 10);
  assert.equal(r.turnos[1].quantidade, 3);
  assert.equal(r.particulares.total, 3);
  assert.deepEqual(r.curriculos.map((c) => c.nivel), ["Intermediário", "Avançado"]);
});
