// Testes de src/core/social.js. Esse módulo importa REGISTRY de
// ../src/registry.js, que toca window a nível de módulo — por isso o
// dom-stub precisa vir primeiro, mesmo padrão de mascot-pure.test.js
// (ver o comentário em test/helpers/dom-stub.js).
import "./helpers/dom-stub.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createSocialReactions } from "../src/core/social.js";
import { REGISTRY } from "../src/registry.js";

// social.js cria seus 3 setInterval (greet/tag/fight-cuddle) na hora
// de createSocialReactions() e só expõe onSoftRelease/pause/resume/
// destroy — sem acesso direto às próprias funções de tick. Capturamos
// os callbacks reais passados a setInterval (por delay, já que os 3
// são distintos: 1500/350/400) pra poder chamá-los na hora, sem
// esperar o tempo de verdade passar.
function withCapturedIntervals(fn) {
  var realSetInterval = globalThis.setInterval;
  var realClearInterval = globalThis.clearInterval;
  var callbacksByDelay = {};
  var activeIds = new Set();
  var nextId = 1;
  globalThis.setInterval = function (cb, delay) {
    var id = nextId++;
    activeIds.add(id);
    callbacksByDelay[delay] = cb;
    return id;
  };
  globalThis.clearInterval = function (id) {
    activeIds.delete(id);
  };
  try {
    return fn(callbacksByDelay, activeIds);
  } finally {
    globalThis.setInterval = realSetInterval;
    globalThis.clearInterval = realClearInterval;
  }
}

function createMockMascot() {
  var classes = new Set();
  return {
    classList: {
      add: function (c) {
        classes.add(c);
      },
      remove: function (c) {
        classes.delete(c);
      },
      contains: function (c) {
        return classes.has(c);
      },
    },
  };
}

var STATE = { WALKING: "walking", HIDDEN: "hidden" };

function makeHarness(overrides) {
  overrides = overrides || {};
  var state = STATE.WALKING;
  var resting = false;
  var pos = { x: 0, y: 0 };
  var size = overrides.size || 40;
  var selfHandle = {
    getPos: function () {
      return pos;
    },
    getState: function () {
      return state;
    },
    isMoving: function () {
      return true;
    },
  };
  var calls = {
    bubbleShow: [],
    bubbleQueue: [],
    emit: [],
    startleCount: 0,
    startJumpTo: [],
    stopPatrolCount: 0,
    setMouth: [],
  };
  var deps = {
    mascot: createMockMascot(),
    STATE: STATE,
    getState: function () {
      return state;
    },
    isResting: function () {
      return resting;
    },
    dormant: overrides.dormant || false,
    getPos: function () {
      return pos;
    },
    getSize: function () {
      return size;
    },
    getSelfHandle: function () {
      return selfHandle;
    },
    setMouth: function (m) {
      calls.setMouth.push(m);
    },
    bubble: {
      show: function (msg, ms) {
        calls.bubbleShow.push([msg, ms]);
      },
      queue: function (msg, ms) {
        calls.bubbleQueue.push([msg, ms]);
      },
    },
    dict: {
      scared: ["scared1"],
      fightReaction: ["fight1"],
      cuddleReaction: ["cuddle1"],
      stackedOnComment: ["stacked1"],
    },
    t: function (key) {
      return key;
    },
    randomFrom: function (arr) {
      return arr[0];
    },
    emit: function (name, detail) {
      calls.emit.push([name, detail]);
    },
    startle: function () {
      calls.startleCount++;
    },
    startJumpTo: function (dest) {
      calls.startJumpTo.push(dest);
    },
    stopPatrol: function () {
      calls.stopPatrolCount++;
    },
    trackCosmetic: function (id) {
      return id;
    },
  };
  return {
    deps: deps,
    calls: calls,
    pos: pos,
    selfHandle: selfHandle,
    setState: function (v) {
      state = v;
    },
    setResting: function (v) {
      resting = v;
    },
  };
}

function makeOtherInstance(x, y, state, isMoving) {
  return {
    getPos: function () {
      return { x: x, y: y };
    },
    getState: function () {
      return state;
    },
    isMoving: function () {
      return isMoving;
    },
  };
}

// REGISTRY é um array module-level compartilhado (window.
// __pageMascotRegistry) — limpo antes/depois de cada teste pra um
// teste nunca ver instâncias deixadas por outro.
function resetRegistry() {
  REGISTRY.length = 0;
}

test("greetCheckTick: outra instância WALKING a menos de 70px dispara saudação e emite 'greet'", () => {
  resetRegistry();
  var h = makeHarness();
  REGISTRY.push(h.selfHandle);
  var other = makeOtherInstance(30, 0, STATE.WALKING, true); // distância 30 < 70
  REGISTRY.push(other);
  withCapturedIntervals(function (callbacksByDelay) {
    createSocialReactions(h.deps);
    callbacksByDelay[1500](); // roda greetCheckTick manualmente
  });
  assert.equal(h.calls.bubbleShow.length, 1);
  assert.equal(h.calls.bubbleShow[0][0], "greet");
  assert.equal(h.calls.emit.length, 1);
  assert.equal(h.calls.emit[0][0], "greet");
});

test("greetCheckTick: com 3+ andando por perto, usa a saudação de 'multidão'", () => {
  resetRegistry();
  var h = makeHarness();
  REGISTRY.push(h.selfHandle);
  REGISTRY.push(makeOtherInstance(30, 0, STATE.WALKING, true));
  REGISTRY.push(makeOtherInstance(5, 5, STATE.WALKING, true));
  withCapturedIntervals(function (callbacksByDelay) {
    createSocialReactions(h.deps);
    callbacksByDelay[1500]();
  });
  assert.equal(h.calls.bubbleShow[0][0], "greetCrowd");
});

test("greetCheckTick: ninguém a menos de 70px não reage", () => {
  resetRegistry();
  var h = makeHarness();
  REGISTRY.push(h.selfHandle);
  REGISTRY.push(makeOtherInstance(500, 0, STATE.WALKING, true));
  withCapturedIntervals(function (callbacksByDelay) {
    createSocialReactions(h.deps);
    callbacksByDelay[1500]();
  });
  assert.equal(h.calls.bubbleShow.length, 0);
});

test("greetCheckTick: a própria instância (mesmo objeto de selfHandle) nunca conta como 'outra'", () => {
  resetRegistry();
  var h = makeHarness();
  REGISTRY.push(h.selfHandle); // só a própria instância no REGISTRY
  withCapturedIntervals(function (callbacksByDelay) {
    createSocialReactions(h.deps);
    callbacksByDelay[1500]();
  });
  assert.equal(h.calls.bubbleShow.length, 0);
});

test("tagCheckTick: outra instância andando a menos de size*1.5 dispara susto (startle + frase 'scared')", () => {
  resetRegistry();
  var h = makeHarness({ size: 40 }); // limiar: 60
  REGISTRY.push(h.selfHandle);
  REGISTRY.push(makeOtherInstance(50, 0, STATE.WALKING, true)); // 50 < 60
  withCapturedIntervals(function (callbacksByDelay) {
    createSocialReactions(h.deps);
    callbacksByDelay[350]();
  });
  assert.equal(h.calls.startleCount, 1);
  assert.equal(h.calls.bubbleQueue[0][0], "scared1");
});

test("tagCheckTick: não reage se a própria instância não estiver 'isMoving' (walking, mas parado num segmento)", () => {
  resetRegistry();
  var h = makeHarness({ size: 40 });
  h.selfHandle.isMoving = function () {
    return false;
  };
  REGISTRY.push(h.selfHandle);
  REGISTRY.push(makeOtherInstance(10, 0, STATE.WALKING, true));
  withCapturedIntervals(function (callbacksByDelay) {
    createSocialReactions(h.deps);
    callbacksByDelay[350]();
  });
  assert.equal(h.calls.startleCount, 0);
});

test("fightCuddleCheckTick: encostar de verdade (< size*0.8) dispara briga OU abraço, nunca os dois", () => {
  resetRegistry();
  var h = makeHarness({ size: 40 }); // limiar: 32
  REGISTRY.push(h.selfHandle);
  REGISTRY.push(makeOtherInstance(10, 0, STATE.WALKING, true)); // 10 < 32
  withCapturedIntervals(function (callbacksByDelay) {
    createSocialReactions(h.deps);
    callbacksByDelay[400]();
  });
  var bumped = h.deps.mascot.classList.contains("pm-bumped");
  var cuddled = h.calls.setMouth.indexOf("happy") !== -1;
  assert.ok(bumped || cuddled, "deveria ter brigado ou feito carinho");
  assert.ok(!(bumped && cuddled), "nunca os dois ao mesmo tempo");
});

test("fightCuddleCheckTick: dormant (no limite de instâncias) nunca reage", () => {
  resetRegistry();
  var h = makeHarness({ size: 40, dormant: true });
  REGISTRY.push(h.selfHandle);
  REGISTRY.push(makeOtherInstance(5, 0, STATE.WALKING, true));
  withCapturedIntervals(function (callbacksByDelay) {
    createSocialReactions(h.deps);
    callbacksByDelay[400]();
  });
  assert.equal(h.deps.mascot.classList.contains("pm-bumped"), false);
  assert.equal(h.calls.setMouth.indexOf("happy"), -1);
});

test("onSoftRelease: soltar em cima de outra instância (< size*0.9) marca 'pm-stacked-on' e mostra a frase certa", () => {
  resetRegistry();
  var h = makeHarness({ size: 40 }); // limiar: 36
  REGISTRY.push(h.selfHandle);
  REGISTRY.push(makeOtherInstance(20, 0, STATE.HIDDEN, false)); // estado/isMoving não importam aqui
  withCapturedIntervals(function () {
    var social = createSocialReactions(h.deps);
    social.onSoftRelease(0, 0); // distância até a outra: 20 < 36
    social.destroy();
  });
  assert.equal(h.deps.mascot.classList.contains("pm-stacked-on"), true);
  assert.equal(h.calls.bubbleQueue[0][0], "stacked1");
});

test("onSoftRelease: soltar longe de qualquer outra instância não faz nada", () => {
  resetRegistry();
  var h = makeHarness({ size: 40 });
  REGISTRY.push(h.selfHandle);
  REGISTRY.push(makeOtherInstance(500, 0, STATE.HIDDEN, false));
  withCapturedIntervals(function () {
    var social = createSocialReactions(h.deps);
    social.onSoftRelease(0, 0);
    social.destroy();
  });
  assert.equal(h.deps.mascot.classList.contains("pm-stacked-on"), false);
});

test("pause()/resume(): pausa limpa os 3 intervalos e resume() recria os 3 de novo", () => {
  resetRegistry();
  var h = makeHarness();
  REGISTRY.push(h.selfHandle);
  withCapturedIntervals(function (callbacksByDelay, activeIds) {
    var social = createSocialReactions(h.deps);
    assert.equal(activeIds.size, 3, "os 3 setInterval foram criados");
    social.pause();
    assert.equal(activeIds.size, 0, "pause() limpou os 3");
    social.resume();
    assert.equal(activeIds.size, 3, "resume() recriou os 3");
    social.destroy();
    assert.equal(activeIds.size, 0, "destroy() limpou os 3 de novo");
  });
});
