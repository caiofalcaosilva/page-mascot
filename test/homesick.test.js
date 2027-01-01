// Testes de src/core/homesick.js. Esse módulo usa scheduleFrame/
// cancelFrame de ./scheduler.js (requestAnimationFrame nativo,
// inexistente em Node) e setTimeout/performance.now pra seus próprios
// laços — dom-stub primeiro, depois fakes de requestAnimationFrame/
// setTimeout/performance.now, mesmo padrão de
// social.test.js/magnetic-physics.test.js.
import "./helpers/dom-stub.js";
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.window.innerWidth = 1000;
globalThis.window.innerHeight = 800;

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
// scheduler.js é um singleton de módulo: seu `loopRunning` só volta a
// false depois que o "frame nativo" (nativeTick) roda de verdade com o
// registro interno já vazio. Só zerar nativeCallbacks aqui (sem
// invocar esse frame) deixa loopRunning preso em true, e o PRÓXIMO
// scheduleFrame do teste seguinte não pede mais nenhuma
// requestAnimationFrame nova — por isso todo teste que agenda um
// frame e não chega a disparar dreno o scheduler no fim.
function drainScheduler(ts) {
  while (nativeCallbacks.length > 0) {
    fireNextNativeFrame(ts);
  }
}

var fakeNow = 0;
globalThis.performance = {
  now: function () {
    return fakeNow;
  },
};

// setTimeout fake: guarda cada agendamento (id, callback), em ordem de
// criação. clearTimeout remove pelo id. Os testes disparam o ÚLTIMO
// agendado (fireLastTimeout) logo depois de chamar a função do módulo
// que o criou — cada teste só mexe num fio de cada vez, então "o
// último" é sempre o certo.
var timeouts;
var nextTimeoutId;
function resetFakeTimeouts() {
  timeouts = new Map();
  nextTimeoutId = 1;
}
function installFakeTimeout() {
  resetFakeTimeouts();
  globalThis.setTimeout = function (cb) {
    var id = nextTimeoutId++;
    timeouts.set(id, cb);
    return id;
  };
  globalThis.clearTimeout = function (id) {
    timeouts.delete(id);
  };
}
function fireLastTimeout() {
  var ids = Array.from(timeouts.keys());
  var id = ids[ids.length - 1];
  var cb = timeouts.get(id);
  timeouts.delete(id);
  cb();
}

var realSetTimeout = globalThis.setTimeout;
var realClearTimeout = globalThis.clearTimeout;
var realMathRandom = Math.random;

var { createHomesick } = await import("../src/core/homesick.js");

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

function makeHarness(overrides) {
  overrides = overrides || {};
  var STATE = { WALKING: "walking", RETURNING: "returning", HIDDEN: "hidden", THROWN: "thrown" };
  var state = STATE.WALKING;
  var resting = false;
  var sulking = overrides.sulking || false;
  var pos = { x: 50, y: 50 };
  var size = overrides.size || 44;
  var edge = overrides.edge || { y: 100, minX: 0, maxX: 300 };
  var patrolTimer = null;
  var rafId = null;
  var jumpStart = 0;
  var jumpDuration = 450;
  var jumpFrom = { x: 0, y: 0 };
  var target = { x: 0, y: 0 };
  var lastHiddenAt = 0;
  var animationendListeners = [];
  var mascot = {
    classList: createMockClassList(),
    style: {},
    addEventListener: function (type, cb) {
      if (type === "animationend") animationendListeners.push(cb);
    },
    removeEventListener: function (type, cb) {
      if (type === "animationend") {
        var i = animationendListeners.indexOf(cb);
        if (i >= 0) animationendListeners.splice(i, 1);
      }
    },
  };
  var mascotSvg = { style: {} };
  var trigger = {
    getBoundingClientRect: function () {
      return { left: 10, top: 10, width: 40, height: 40, bottom: 50, right: 50 };
    },
  };
  var wrapperAppendCalls = [];
  var wrapper = {
    appendChild: function (el) {
      wrapperAppendCalls.push(el);
    },
  };
  var calls = {
    bubbleShow: [],
    bubbleHide: 0,
    bubbleQueue: [],
    emit: [],
    setMouth: [],
    setClasses: [],
    startJumpTo: [],
    audioSfxPipe: 0,
    audioSfxSuck: [],
    audioFadeOut: 0,
    audioStopMusic: 0,
    audioSetLongSession: [],
    stopArmWave: 0,
    stopMirror: 0,
    setMirrorActive: [],
    clearAwakeVariationTimer: 0,
    stopIdleLook: 0,
    schedulePeek: 0,
    cancelThrow: 0,
    removeDragListeners: 0,
    statsLies: 0,
  };
  var stats = { lies: 0 };
  var deps = {
    mascot: mascot,
    mascotSvg: mascotSvg,
    getPos: function () {
      return pos;
    },
    getSize: function () {
      return size;
    },
    applyPos: function () {},
    clamp: function (v, min, max) {
      return Math.min(Math.max(v, min), max);
    },
    lerp: function (a, b, t) {
      return a + (b - a) * t;
    },
    STATE: STATE,
    getState: function () {
      return state;
    },
    setState: function (v) {
      state = v;
    },
    isResting: function () {
      return resting;
    },
    setResting: function (v) {
      resting = v;
    },
    species: overrides.species || "classic",
    getEdge: function () {
      return edge;
    },
    getPatrolTimer: function () {
      return patrolTimer;
    },
    setPatrolTimer: function (v) {
      patrolTimer = v;
    },
    getRafId: function () {
      return rafId;
    },
    setRafId: function (v) {
      rafId = v;
    },
    getJumpStart: function () {
      return jumpStart;
    },
    setJumpStart: function (v) {
      jumpStart = v;
    },
    getJumpDuration: function () {
      return jumpDuration;
    },
    setJumpDuration: function (v) {
      jumpDuration = v;
    },
    jumpFrom: jumpFrom,
    getTarget: function () {
      return target;
    },
    setTarget: function (v) {
      target = v;
    },
    getFeetOffset: function () {
      return 8;
    },
    getLastHiddenAt: function () {
      return lastHiddenAt;
    },
    setLastHiddenAt: function (v) {
      lastHiddenAt = v;
    },
    activeAnchor: function () {
      return { triggerEl: trigger, wrapper: wrapper };
    },
    rectPage: function () {
      return { left: 10, top: 10, width: 40, height: 40 };
    },
    homeSpot: function () {
      return { x: 5, y: 5 };
    },
    bubble: {
      show: function (msg) {
        calls.bubbleShow.push(msg);
      },
      hide: function () {
        calls.bubbleHide++;
      },
      queue: function (msg, ms) {
        calls.bubbleQueue.push([msg, ms]);
      },
    },
    dict: { height: ["height1"], cheekyLie: ["lie1"] },
    randomFrom: function (arr) {
      return arr[0];
    },
    emit: function (name, detail) {
      calls.emit.push([name, detail]);
    },
    setMouth: function (m) {
      calls.setMouth.push(m);
    },
    setClasses: function (c) {
      calls.setClasses.push(c);
    },
    setEyesTransition: function () {},
    setEyesTransform: function () {},
    trackCosmetic: function (id) {
      return id;
    },
    startPatrolSegment: function () {},
    startLoop: function () {},
    startJumpTo: function (dest, cb) {
      calls.startJumpTo.push(dest);
      if (cb) cb();
    },
    audio: {
      sfxPipe: function () {
        calls.audioSfxPipe++;
      },
      sfxSuck: function (s) {
        calls.audioSfxSuck.push(s);
      },
      fadeOut: function () {
        calls.audioFadeOut++;
      },
      stopMusic: function () {
        calls.audioStopMusic++;
      },
      setLongSession: function (v) {
        calls.audioSetLongSession.push(v);
      },
    },
    ambientFx: {
      stopArmWave: function () {
        calls.stopArmWave++;
      },
      stopMirror: function () {
        calls.stopMirror++;
      },
    },
    setMirrorActive: function (v) {
      calls.setMirrorActive.push(v);
    },
    clearAwakeVariationTimer: function () {
      calls.clearAwakeVariationTimer++;
    },
    stopIdleLook: function () {
      calls.stopIdleLook++;
    },
    schedulePeek: function () {
      calls.schedulePeek++;
    },
    affection: { isStayLonger: function () { return overrides.stayLonger || false; } },
    goodbyeMessage: "tchau!",
    stats: stats,
    isSulking: function () {
      return sulking;
    },
    squareBeginSegment: function () {},
    circleSettleFlat: function () {},
    clearSpeciesVisual: function () {},
    advanceGroundMove: function () {},
    faceTowards: function () {},
    updateDebug: function () {},
    isSquareTumbleFlip: function () {
      return false;
    },
    cancelThrow: function () {
      calls.cancelThrow++;
    },
    removeDragListeners: function () {
      calls.removeDragListeners++;
    },
  };
  return {
    deps: deps,
    calls: calls,
    pos: pos,
    mascot: mascot,
    wrapperAppendCalls: wrapperAppendCalls,
    animationendListeners: animationendListeners,
    getState: function () {
      return state;
    },
    setState: function (v) {
      state = v;
    },
    setResting: function (v) {
      resting = v;
    },
  };
}

test("scheduleEdgePeek: espécie normal dispara startEdgePeek e caminha até a borda mais distante", () => {
  installFakeTimeout();
  var h = makeHarness();
  h.pos.x = 250; // mais perto de maxX(300) que de minX(0) -> deveria ir pra minX
  var homesick = createHomesick(h.deps);
  var origRandom = Math.random;
  Math.random = function () {
    return 0; // garante o delay mínimo e passa em qualquer teste de probabilidade
  };
  try {
    homesick.scheduleEdgePeek();
    fakeNow = 1000;
    fireLastTimeout(); // dispara o setTimeout de scheduleEdgePeek -> startEdgePeek
  } finally {
    Math.random = origRandom;
  }
  assert.equal(h.mascot.classList.contains("pm-walking"), true, "deve começar a andar em direção à borda");
  // edgePeekWalkStep pediu um frame pra continuar (ainda longe da borda)
  assert.equal(nativeCallbacks.length, 1);
  // Drena o frame pedido (estado "walking" faz edgePeekWalkStep
  // retornar sem reagendar de novo) só pra não deixar o scheduler
  // singleton com loopRunning preso em true pros testes seguintes.
  h.setState("hidden");
  drainScheduler(2000);
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
});

test("scheduleEdgePeek: ghost nunca dispara startEdgePeek (medo de altura não se aplica)", () => {
  installFakeTimeout();
  var h = makeHarness({ species: "ghost" });
  var homesick = createHomesick(h.deps);
  var origRandom = Math.random;
  Math.random = function () {
    return 0;
  };
  try {
    homesick.scheduleEdgePeek();
    fireLastTimeout();
  } finally {
    Math.random = origRandom;
  }
  assert.equal(h.mascot.classList.contains("pm-walking"), false);
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
});

test("edgePeekWalkStep: ao chegar na borda, dispara performEdgePeek (classe pm-peeking-down + frase de altura)", () => {
  installFakeTimeout();
  var h = makeHarness({ edge: { y: 100, minX: 0, maxX: 0 } });
  h.pos.x = 0; // já em cima da única borda possível (minX===maxX===0)
  var homesick = createHomesick(h.deps);
  homesick.scheduleEdgePeek();
  // Substitui o startEdgePeek indiretamente: chama direto via o
  // mecanismo público disponível (scheduleEdgePeek -> setTimeout ->
  // startEdgePeek), forçando o disparo.
  var origRandom = Math.random;
  Math.random = function () {
    return 0;
  };
  try {
    fireLastTimeout();
  } finally {
    Math.random = origRandom;
  }
  assert.equal(h.mascot.classList.contains("pm-peeking-down"), true);
  assert.deepEqual(h.calls.setMouth, ["surprised"]);
  assert.equal(h.calls.emit[0][0], "peek");
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
});

test("scheduleHiccup: chance baixa dispara triggerHiccup (classe pm-hiccup, removida no animationend)", () => {
  installFakeTimeout();
  var h = makeHarness();
  var homesick = createHomesick(h.deps);
  var origRandom = Math.random;
  Math.random = function () {
    return 0; // < 0.08
  };
  try {
    homesick.scheduleHiccup();
    fireLastTimeout();
  } finally {
    Math.random = origRandom;
  }
  assert.equal(h.mascot.classList.contains("pm-hiccup"), true);
  assert.equal(h.animationendListeners.length, 1);
  h.animationendListeners[0]({ target: h.mascot });
  assert.equal(h.mascot.classList.contains("pm-hiccup"), false);
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
});

test("scheduleHiccup: chance alta não dispara nada", () => {
  installFakeTimeout();
  var h = makeHarness();
  var homesick = createHomesick(h.deps);
  var origRandom = Math.random;
  Math.random = function () {
    return 0.99;
  };
  try {
    homesick.scheduleHiccup();
    fireLastTimeout();
  } finally {
    Math.random = origRandom;
  }
  assert.equal(h.mascot.classList.contains("pm-hiccup"), false);
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
});

test("scheduleCheekyLie: chance baixa e não sulking conta uma mentira e mostra a frase", () => {
  installFakeTimeout();
  var h = makeHarness({ sulking: false });
  var homesick = createHomesick(h.deps);
  var origRandom = Math.random;
  Math.random = function () {
    return 0; // < 0.4
  };
  try {
    homesick.scheduleCheekyLie();
    fireLastTimeout();
  } finally {
    Math.random = origRandom;
  }
  assert.deepEqual(h.calls.bubbleQueue, [["lie1", 2400]]);
  assert.equal(h.deps.stats.lies, 1);
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
});

test("scheduleCheekyLie: sulking nunca conta mentira, mesmo com chance favorável", () => {
  installFakeTimeout();
  var h = makeHarness({ sulking: true });
  var homesick = createHomesick(h.deps);
  var origRandom = Math.random;
  Math.random = function () {
    return 0;
  };
  try {
    homesick.scheduleCheekyLie();
    fireLastTimeout();
  } finally {
    Math.random = origRandom;
  }
  assert.deepEqual(h.calls.bubbleQueue, []);
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
});

test("scheduleHomesickCheck: chance favorável e âncora visível inicia a volta pelo cano (startPipeHome -> startPipeDescend -> pipeStep -> finishReturn)", () => {
  installFakeTimeout();
  var h = makeHarness();
  var homesick = createHomesick(h.deps);
  var origRandom = Math.random;
  Math.random = function () {
    return 0; // < chance (0.35 sem stayLonger)
  };
  try {
    homesick.scheduleHomesickCheck();
    fakeNow = 2000;
    fireLastTimeout();
  } finally {
    Math.random = origRandom;
  }
  // startJumpTo foi chamado (startPipeHome) e seu callback síncrono
  // (no harness) já deveria ter dado adeus e agendado startPipeDescend
  // via trackCosmetic/setTimeout.
  assert.equal(h.calls.bubbleShow[0], "tchau!");
  assert.equal(h.mascot.classList.contains("pm-waving"), true);
  fireLastTimeout(); // dispara o setTimeout de 1000ms -> startPipeDescend
  assert.equal(h.calls.audioSfxPipe, 1);
  assert.equal(h.getState(), "returning");
  assert.equal(nativeCallbacks.length, 1, "pipeStep deveria ter pedido um frame");
  // Avança o tempo além da duração do pulo (1300ms) pra disparar
  // finishReturn ao terminar o frame de pipeStep.
  fakeNow = 2000 + 1300 + 1;
  fireNextNativeFrame(fakeNow);
  assert.equal(h.getState(), "hidden");
  assert.equal(h.calls.schedulePeek, 1);
  assert.equal(h.wrapperAppendCalls.length, 1);
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
});

test("startReturn: sequência completa até finishReturn (esconder de verdade, sugado/girando)", () => {
  installFakeTimeout();
  var h = makeHarness();
  var homesick = createHomesick(h.deps);
  fakeNow = 5000;
  homesick.startReturn();
  assert.equal(h.calls.cancelThrow, 1);
  assert.equal(h.calls.removeDragListeners, 1);
  assert.equal(h.calls.bubbleHide, 1);
  assert.equal(h.getState(), "returning");
  assert.equal(nativeCallbacks.length, 1, "returnStep deveria ter pedido um frame");
  // homeSpot() do harness é {x:5,y:5}, bem perto de pos {50,50} ->
  // returnDuration pequeno (clamp no mínimo de 450ms) — avança bem
  // além disso pra garantir tt>=1 num só frame.
  fakeNow = 5000 + 2000;
  fireNextNativeFrame(fakeNow);
  assert.equal(h.getState(), "hidden");
  assert.equal(h.calls.audioStopMusic, 1);
  assert.deepEqual(h.calls.setMirrorActive, [false]);
  assert.equal(h.calls.clearAwakeVariationTimer, 1);
  assert.equal(h.calls.stopIdleLook, 1);
  assert.equal(h.calls.schedulePeek, 1);
  assert.equal(h.calls.emit[h.calls.emit.length - 1][0], "hide");
});

test("pause()/resume()/destroy(): pause limpa os 4 timers, resume recria os 4, destroy limpa de novo", () => {
  installFakeTimeout();
  var h = makeHarness();
  var homesick = createHomesick(h.deps);
  homesick.resume();
  assert.equal(timeouts.size, 4, "resume deveria ter agendado os 4 timers (homesick/edgePeek/cheekyLie/hiccup)");
  homesick.pause();
  assert.equal(timeouts.size, 0, "pause deveria ter limpo os 4");
  homesick.resume();
  assert.equal(timeouts.size, 4);
  homesick.destroy();
  assert.equal(timeouts.size, 0, "destroy deveria limpar os 4 igual pause");
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
});

test("resumePipeStep/resumeReturnStep: reiniciam o relógio e pedem um novo frame", () => {
  var h = makeHarness();
  var homesick = createHomesick(h.deps);
  nativeCallbacks.length = 0;
  fakeNow = 9000;
  homesick.resumePipeStep();
  assert.equal(h.deps.getJumpStart(), 9000);
  assert.equal(nativeCallbacks.length, 1);
  // Estado ainda "walking" (default do harness): o pipeStep agendado
  // acima sai cedo sem reagendar nada ao ser disparado, então drenar
  // aqui é seguro e necessário pra não vazar loopRunning=true (ver
  // comentário de drainScheduler) pro resumeReturnStep logo abaixo.
  drainScheduler(9100);
  h.setState("returning");
  fakeNow = 9500;
  homesick.resumeReturnStep();
  assert.equal(nativeCallbacks.length, 1);
});
