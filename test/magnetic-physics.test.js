// Testes de src/core/magnetic-physics.js. Esse módulo importa
// REGISTRY de ../src/registry.js (que toca window a nível de módulo)
// e scheduleFrame/cancelFrame de ./scheduler.js (que usa
// requestAnimationFrame nativo, inexistente em Node) — por isso o
// dom-stub e o fake requestAnimationFrame precisam vir ANTES do
// import do módulo, mesmo padrão de social.test.js/scheduler.test.js.
import "./helpers/dom-stub.js";
import { test } from "node:test";
import assert from "node:assert/strict";

// clampMagnetBodyToViewport/magnetPieceScreenBounds leem window.
// scrollX/scrollY/innerWidth/innerHeight pra calcular os limites de
// tela do espalhar — dom-stub.js só cria `window = {}` (o bastante
// pros outros testes, que não tocam nisso). Sem esses valores aqui,
// toda conta de limite vira NaN e nenhuma peça jamais "toca o chão".
globalThis.window.scrollX = 0;
globalThis.window.scrollY = 0;
globalThis.window.innerWidth = 800;
globalThis.window.innerHeight = 600;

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
function pendingFrameCount() {
  return nativeCallbacks.length;
}
// scheduler.js é um singleton de módulo (ver scheduler.js): seu
// `loopRunning` só volta a false depois que nativeTick roda com o
// `pending` Map já vazio. Cancelar um frame (resetMagnetPieces ->
// cancelFrame) tira a entrada do Map, mas não "roda" esse frame —
// sem drenar de propósito depois de cancelar, loopRunning fica preso
// em true e o PRÓXIMO scheduleFrame (do teste seguinte, no mesmo
// processo/arquivo) não pede mais nenhuma requestAnimationFrame
// nativa nova, deixando o resto da suíte sem nenhum frame pra disparar.
function drainScheduler(ts) {
  while (nativeCallbacks.length > 0) {
    fireNextNativeFrame(ts);
  }
}

// startMagnetScatter/Reassemble leem performance.now() diretamente
// (não recebem o tempo por parâmetro, diferente do timestamp do
// rAF) — pra driver as fases de assentar/tremer/remontar sem esperar
// o tempo real passar, o relógio também é substituído por um fake
// controlável.
var fakeNow = 0;
globalThis.performance = {
  now: function () {
    return fakeNow;
  },
};

var { createMagneticPhysics } = await import("../src/core/magnetic-physics.js");
var { REGISTRY } = await import("../src/registry.js");
var { clamp } = await import("../src/core/mascot.js");

function resetRegistry() {
  REGISTRY.length = 0;
}

function createMockClassList() {
  var classes = new Set();
  return {
    add: function (c) {
      classes.add(c);
    },
    remove: function (c) {
      classes.delete(c);
    },
    contains: function (c) {
      return classes.has(c);
    },
  };
}

// Cada peça do magnetic é um elemento DOM falso com geometria fixa
// (mesma pra todas por simplicidade — os testes não dependem de
// diferenças reais de tamanho/posição entre cabeça/tronco/braços/
// pernas), só o suficiente pro cálculo de limites de tela e pro
// transform escrito em cada frame.
function makePieceEl(rect) {
  return {
    style: {},
    getBoundingClientRect: function () {
      return rect;
    },
  };
}

function makeHarness(overrides) {
  overrides = overrides || {};
  var STATE = { WALKING: "walking", THROWN: "thrown" };
  var state = STATE.WALKING;
  var resting = false;
  var pos = { x: 100, y: 100 };
  var size = overrides.size || 44;
  var patrolTimer = null;
  var selfHandle = {
    getPos: function () {
      return pos;
    },
  };
  var pieceSelectors = [".pm-magnet-head", ".pm-magnet-chest", ".pm-arm-left", ".pm-arm-right", ".pm-leg-left", ".pm-leg-right"];
  var pieceRect = { left: 100, top: 100, width: 20, height: 20 };
  var pieceEls = {};
  pieceSelectors.forEach(function (sel) {
    pieceEls[sel] = makePieceEl(pieceRect);
  });
  var mascot = {
    classList: createMockClassList(),
    style: {},
    offsetHeight: 0,
    getBoundingClientRect: function () {
      return { left: pos.x, top: pos.y, width: size, height: size };
    },
    querySelector: function (sel) {
      return pieceEls[sel];
    },
  };
  var mascotSvg = { style: {} };
  var calls = {
    emit: [],
    bubbleShow: [],
    setMouth: [],
    startJumpTo: [],
    applyPosCount: 0,
  };
  var deps = {
    mascot: mascot,
    mascotSvg: mascotSvg,
    getPos: function () {
      return pos;
    },
    getSize: function () {
      return size;
    },
    applyPos: function () {
      calls.applyPosCount++;
    },
    clamp: clamp,
    emit: function (name, detail) {
      calls.emit.push([name, detail]);
    },
    audio: { tone: function () {} },
    bubble: {
      show: function (msg, ms) {
        calls.bubbleShow.push([msg, ms]);
      },
    },
    dict: { reassembled: ["reassembled1"] },
    randomFrom: function (arr) {
      return arr[0];
    },
    setMouth: function (m) {
      calls.setMouth.push(m);
    },
    isResting: function () {
      return resting;
    },
    STATE: STATE,
    getState: function () {
      return state;
    },
    setState: function (v) {
      state = v;
    },
    startJumpTo: function (dest) {
      calls.startJumpTo.push(dest);
    },
    pickNearestTarget: function () {
      return "nearest-target";
    },
    startPatrolSegment: function () {},
    startLoop: function () {},
    getPatrolTimer: function () {
      return patrolTimer;
    },
    setPatrolTimer: function (v) {
      patrolTimer = v;
    },
    getSelfHandle: function () {
      return selfHandle;
    },
    THROW_MAX_SPEED: 2800,
  };
  return {
    deps: deps,
    calls: calls,
    pos: pos,
    mascot: mascot,
    setState: function (v) {
      state = v;
    },
    setResting: function (v) {
      resting = v;
    },
  };
}

function makeOtherInstance(x, y) {
  return {
    getPos: function () {
      return { x: x, y: y };
    },
  };
}

test("isNearOtherInstance: true pra outra instância a menos do threshold, false além dele", () => {
  resetRegistry();
  var h = makeHarness();
  var magnetic = createMagneticPhysics(h.deps);
  var self = h.deps.getSelfHandle();
  REGISTRY.push(self);
  REGISTRY.push(makeOtherInstance(150, 100)); // 50px de distância
  assert.equal(magnetic.isNearOtherInstance(100, 100, 90), true);
  assert.equal(magnetic.isNearOtherInstance(100, 100, 40), false);
  resetRegistry();
});

test("isNearOtherInstance: a própria instância nunca conta como 'outra'", () => {
  resetRegistry();
  var h = makeHarness();
  var magnetic = createMagneticPhysics(h.deps);
  var self = h.deps.getSelfHandle();
  REGISTRY.push(self); // só ela mesma no registro
  assert.equal(magnetic.isNearOtherInstance(100, 100, 999999), false);
  resetRegistry();
});

test("startMagnetStick: marca pm-magnet-stuck e agenda remover a classe via patrolTimer", () => {
  var realSetTimeout = globalThis.setTimeout;
  var realClearTimeout = globalThis.clearTimeout;
  var capturedCb;
  globalThis.setTimeout = function (cb) {
    capturedCb = cb;
    return 777;
  };
  globalThis.clearTimeout = function () {};
  try {
    var h = makeHarness();
    var magnetic = createMagneticPhysics(h.deps);
    magnetic.startMagnetStick();
    assert.equal(h.mascot.classList.contains("pm-magnet-stuck"), true);
    assert.equal(h.deps.getPatrolTimer(), 777, "patrolTimer compartilhado deve guardar o novo timer");
    capturedCb();
    assert.equal(h.mascot.classList.contains("pm-magnet-stuck"), false, "callback deve remover a classe ao disparar");
  } finally {
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
});

test("startMagnetScatter: inicializa as 6 peças e começa o loop de física (pede frame)", () => {
  nativeCallbacks.length = 0;
  var h = makeHarness();
  var magnetic = createMagneticPhysics(h.deps);
  fakeNow = 1000;
  magnetic.startMagnetScatter(1500);
  assert.equal(magnetic.isScattering(), true);
  assert.equal(pendingFrameCount(), 1, "deve ter pedido exatamente um frame pra começar a física do espalhar");
  assert.equal(h.calls.emit[0][0], "scatter");
  magnetic.resetMagnetPieces();
  drainScheduler(fakeNow + 16);
});

test("startMagnetScatter: chamar de novo enquanto já espalhando não reinicia nada (guard idempotente)", () => {
  nativeCallbacks.length = 0;
  var h = makeHarness();
  var magnetic = createMagneticPhysics(h.deps);
  fakeNow = 1000;
  magnetic.startMagnetScatter(1500);
  var emitCountAfterFirst = h.calls.emit.length;
  magnetic.startMagnetScatter(1500);
  assert.equal(h.calls.emit.length, emitCountAfterFirst, "segunda chamada não deve emitir 'scatter' de novo");
  magnetic.resetMagnetPieces();
  drainScheduler(fakeNow + 16);
});

test("resetMagnetPieces: limpa o estado de espalhar e cancela o frame pendente", () => {
  nativeCallbacks.length = 0;
  var h = makeHarness();
  var magnetic = createMagneticPhysics(h.deps);
  fakeNow = 1000;
  magnetic.startMagnetScatter(1500);
  assert.equal(magnetic.isScattering(), true);
  magnetic.resetMagnetPieces();
  assert.equal(magnetic.isScattering(), false);
  // Depois do reset, o frame que tinha sido pedido não deve mais
  // mexer em nenhum estado de espalhar (magnetScatterStep sai cedo
  // porque magnetScattering já é false).
  assert.doesNotThrow(function () {
    fireNextNativeFrame(1016);
  });
  assert.equal(magnetic.isScattering(), false);
});

test("sequência completa: scatter -> assenta -> treme -> remonta -> volta a andar", () => {
  nativeCallbacks.length = 0;
  var realSetTimeout = globalThis.setTimeout;
  var capturedReassembleCb;
  globalThis.setTimeout = function (cb) {
    capturedReassembleCb = cb;
    return 999;
  };
  try {
    var h = makeHarness();
    var magnetic = createMagneticPhysics(h.deps);
    fakeNow = 0;
    magnetic.startMagnetScatter(2800); // impacto máximo, pro chute inicial ser bem forte
    // Drena frames de física até todas as peças assentarem no "chão"
    // (magnetScatterStep reagenda a si mesmo até isso acontecer, ou
    // muda pra magnetScatterTrembleStep quando acontece) — usa um
    // grande número de frames de 16ms como teto de segurança.
    // magnetScatterStep reagenda a si mesmo até todas as peças
    // assentarem, aí passa a bola pra magnetScatterTrembleStep (que
    // também se reagenda, sozinho, até passar de
    // MAGNET_SETTLE_PAUSE+MAGNET_TREMBLE_HOLD) — o laço abaixo drena
    // TUDO isso de uma vez só (enquanto pendingFrameCount() > 0), já
    // que cada frame simulado aqui avança o relógio fake o bastante
    // pra cobrir as duas fases sem precisar de centenas de frames
    // reais de 16ms; só para quando startMagnetReassemble() roda (que
    // não reagenda mais nenhum frame, só o setTimeout capturado
    // acima) ou no teto de segurança.
    var framesFired = 0;
    while (pendingFrameCount() > 0 && framesFired < 500) {
      fakeNow += 100;
      fireNextNativeFrame(fakeNow);
      framesFired++;
    }
    assert.ok(framesFired < 500, "não deveria precisar de tantos frames pra assentar/tremer/remontar");
    assert.ok(capturedReassembleCb, "startMagnetReassemble deveria ter agendado o setTimeout final");
  } finally {
    globalThis.setTimeout = realSetTimeout;
  }
  assert.ok(capturedReassembleCb, "startMagnetReassemble deveria ter agendado o setTimeout final");
  assert.equal(magnetic.isScattering(), true, "ainda em 'scattering' até o callback da remontagem disparar de verdade");
  capturedReassembleCb();
  assert.equal(magnetic.isScattering(), false, "reassemble concluído: volta ao estado normal");
  assert.equal(h.deps.getState(), "walking");
  assert.equal(h.calls.bubbleShow.length, 1);
  assert.equal(h.calls.emit[h.calls.emit.length - 1][0], "reassembled");
  assert.deepEqual(h.calls.startJumpTo, ["nearest-target"]);
});
