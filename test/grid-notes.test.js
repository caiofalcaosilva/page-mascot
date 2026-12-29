// Teste de src/species/grid-notes.js — função pura e já exportada,
// sem nenhum import (zero contato com window/document).
import { test } from "node:test";
import assert from "node:assert/strict";
import { gridNotes } from "../src/species/grid-notes.js";

test("gridNotes: null vira silêncio (nenhuma nota gerada naquele passo)", () => {
  var notes = gridNotes([196, null, 233], 0.15, 0.9);
  assert.equal(notes.length, 2);
  assert.deepEqual(notes[0], { freq: 196, dur: 0.15 * 0.9, at: 0 });
  assert.deepEqual(notes[1], { freq: 233, dur: 0.15 * 0.9, at: 2 * 0.15 });
});

test("gridNotes: 'at' de cada nota é sempre o índice (posição na grade) vezes o passo, não o índice na lista filtrada", () => {
  var notes = gridNotes([null, null, 440], 0.2, 0.9);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].at, 2 * 0.2);
});

test("gridNotes: lista vazia devolve lista vazia", () => {
  assert.deepEqual(gridNotes([], 0.15), []);
});

test("gridNotes: todos nulos devolve lista vazia", () => {
  assert.deepEqual(gridNotes([null, null, null], 0.15), []);
});

test("gridNotes: durRatio padrão é 0.82 quando omitido", () => {
  var notes = gridNotes([100], 0.1);
  assert.ok(Math.abs(notes[0].dur - 0.1 * 0.82) < 1e-9);
});

test("gridNotes: durRatio 0 (falsy) também cai no padrão 0.82 (var dr = durRatio || 0.82)", () => {
  var notes = gridNotes([100], 0.1, 0);
  assert.ok(Math.abs(notes[0].dur - 0.1 * 0.82) < 1e-9);
});
