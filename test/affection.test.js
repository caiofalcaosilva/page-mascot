// Teste da função pura de patamar do sistema de afeto (tierForScore),
// extraída de src/core/affection.js — mesmo padrão de
// test/mascot-pure.test.js (funções puras, sem precisar de DOM/
// localStorage reais).
import "./helpers/dom-stub.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { tierForScore, AFFECTION_TIERS } from "../src/core/affection.js";

test("tierForScore: abaixo do primeiro patamar devolve 0 (sem patamar ainda)", () => {
  assert.equal(tierForScore(0), 0);
  assert.equal(tierForScore(14), 0);
});

test("tierForScore: no limite exato de cada patamar já conta pra ele", () => {
  assert.equal(tierForScore(15), 1);
  assert.equal(tierForScore(40), 2);
  assert.equal(tierForScore(80), 3);
});

test("tierForScore: entre dois patamares fica no mais baixo dos dois", () => {
  assert.equal(tierForScore(39), 1);
  assert.equal(tierForScore(79), 2);
});

test("tierForScore: acima do último patamar continua no mais alto (3), não estoura", () => {
  assert.equal(tierForScore(500), 3);
});

test("AFFECTION_TIERS: ids em ordem crescente e mínimos estritamente crescentes", () => {
  for (var i = 1; i < AFFECTION_TIERS.length; i++) {
    assert.ok(AFFECTION_TIERS[i].id > AFFECTION_TIERS[i - 1].id);
    assert.ok(AFFECTION_TIERS[i].min > AFFECTION_TIERS[i - 1].min);
  }
});
