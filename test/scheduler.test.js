// Testes do scheduler.js (loop rAF nativo único compartilhado) em
// isolamento, sem DOM real. Como não existe requestAnimationFrame
// nativa em Node, stub.js instala uma fake ANTES do import do
// scheduler — ela só guarda os callbacks recebidos, pra o teste poder
// disparar "frames" manualmente e inspecionar quantas vezes a rAF
// nativa de verdade foi chamada (o ponto central da tarefa: nunca
// mais de uma chamada nativa empilhada).
import { test } from "node:test";
import assert from "node:assert/strict";

var nativeCallbacks = [];
globalThis.requestAnimationFrame = function (cb) {
  nativeCallbacks.push(cb);
  return nativeCallbacks.length;
};

function fireNextNativeFrame(ts) {
  var queued = nativeCallbacks;
  nativeCallbacks = [];
  queued.forEach(function (cb) {
    cb(ts);
  });
}

var { scheduleFrame, cancelFrame } = await import("../src/core/scheduler.js");

test("scheduleFrame: várias instâncias pedindo frame no mesmo tick de JS geram só UMA chamada nativa", () => {
  nativeCallbacks.length = 0;
  var calls = [];
  scheduleFrame(function (ts) {
    calls.push(["a", ts]);
  });
  scheduleFrame(function (ts) {
    calls.push(["b", ts]);
  });
  scheduleFrame(function (ts) {
    calls.push(["c", ts]);
  });
  assert.equal(nativeCallbacks.length, 1, "não pode empilhar mais de uma rAF nativa pendente");
  fireNextNativeFrame(16);
  assert.deepEqual(calls, [
    ["a", 16],
    ["b", 16],
    ["c", 16],
  ]);
  assert.equal(nativeCallbacks.length, 0, "sem ninguém pendente, não deve sobrar loop nativo girando à toa");
});

test("callback que se reagenda (padrão rafId = scheduleFrame(fn) dentro de fn) roda uma vez por frame, sem disparar duas rAF nativas", () => {
  nativeCallbacks.length = 0;
  var runs = [];
  function selfRescheduling(ts) {
    runs.push(ts);
    if (runs.length < 3) scheduleFrame(selfRescheduling);
  }
  scheduleFrame(selfRescheduling);
  fireNextNativeFrame(1);
  assert.deepEqual(runs, [1]);
  assert.equal(nativeCallbacks.length, 1, "deve ter reagendado exatamente uma nova rAF nativa pro próximo frame");
  fireNextNativeFrame(2);
  assert.deepEqual(runs, [1, 2]);
  fireNextNativeFrame(3);
  assert.deepEqual(runs, [1, 2, 3]);
  assert.equal(nativeCallbacks.length, 0, "parou de reagendar quando ninguém mais pediu frame");
});

test("cancelFrame remove um callback ainda não disparado (equivalente a cancelAnimationFrame nativa)", () => {
  nativeCallbacks.length = 0;
  var ran = [];
  var token = scheduleFrame(function () {
    ran.push("não devia rodar");
  });
  cancelFrame(token);
  fireNextNativeFrame(10);
  assert.deepEqual(ran, []);
});

test("cancelFrame chamado de dentro de outro callback do mesmo frame ainda cancela um alvo que não teve sua vez (igual rAF nativa faria)", () => {
  nativeCallbacks.length = 0;
  var ran = [];
  var tokenB;
  scheduleFrame(function () {
    ran.push("a");
    cancelFrame(tokenB);
  });
  tokenB = scheduleFrame(function () {
    ran.push("b");
  });
  fireNextNativeFrame(5);
  assert.deepEqual(ran, ["a"]);
});

test("cancelFrame com token inexistente, null ou undefined não quebra", () => {
  assert.doesNotThrow(function () {
    cancelFrame(null);
    cancelFrame(undefined);
    cancelFrame(999999);
  });
});

test("o timestamp repassado ao callback é exatamente o recebido do frame nativo (real, não fabricado)", () => {
  nativeCallbacks.length = 0;
  var seen;
  scheduleFrame(function (ts) {
    seen = ts;
  });
  fireNextNativeFrame(123.456);
  assert.equal(seen, 123.456);
});

test("destroy de uma instância (cancelFrame do próprio token) não afeta o callback pendente de outra", () => {
  nativeCallbacks.length = 0;
  var ran = [];
  var tokenInstanceA = scheduleFrame(function () {
    ran.push("A");
  });
  scheduleFrame(function () {
    ran.push("B");
  });
  cancelFrame(tokenInstanceA);
  fireNextNativeFrame(1);
  assert.deepEqual(ran, ["B"]);
});
