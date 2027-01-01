// Testes de src/core/throw-physics.js. Esse módulo usa scheduleFrame/
// cancelFrame de ./scheduler.js (requestAnimationFrame nativo,
// inexistente em Node), performance.now() e setTimeout pros próprios
// laços — dom-stub primeiro, depois fakes de requestAnimationFrame/
// setTimeout/performance.now, mesmo padrão de
// magnetic-physics.test.js/homesick.test.js.
//
// #cuidado-drainScheduler: nunca dreno com um timestamp FIXO enquanto
// a física ainda está "em voo" (vai se reagendar sozinha) — como
// throwStep/throwSlideStep calculam dt a partir da diferença entre o
// ts do frame atual e o do anterior, um ts fixo produz dt=0 pra
// sempre, e a física nunca atinge nenhuma condição de parada: o
// rescheduling nunca cessa (loop infinito de fato, não só "muitos
// frames"). Por isso todo teste que deixa o voo ainda ativo chama
// cancelThrow() antes de drainScheduler() — só aí é seguro, porque
// cancelFrame já esvaziou o registro pendente e o nativeTick que
// sobrar só roda um lote vazio.
import "./helpers/dom-stub.js";
import { test } from "node:test";
import assert from "node:assert/strict";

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

// setTimeout fake: guarda cada agendamento (id, callback). clearTimeout
// remove pelo id. fireLastTimeout dispara o agendamento mais recente —
// cada teste só mexe num fio de cada vez.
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

var { createThrowPhysics } = await import("../src/core/throw-physics.js");

function createMockClassList() {
  var classes = new Set();
  return {
    add: function (extra) {
      extra.split(" ").forEach(function (c) {
        classes.add(c);
      });
    },
    remove: function (extra) {
      extra.split(" ").forEach(function (c) {
        classes.delete(c);
      });
    },
    contains: function (c) {
      return classes.has(c);
    },
  };
}

function makeHarness(overrides) {
  overrides = overrides || {};
  var STATE = { WALKING: "walking", THROWN: "thrown" };
  var state = STATE.THROWN;
  var resting = overrides.resting || false;
  var pos = overrides.pos || { x: 100, y: 100 };
  var size = overrides.size || 44;
  var patrolTimer = null;
  var rafId = null;
  var standingEl = "some-el";
  var mascot = {
    classList: createMockClassList(),
  };
  var calls = {
    applyPosCount: 0,
    setClasses: [],
    emit: [],
    bubbleShow: [],
    setMouth: [],
    updateAriaCount: 0,
    updateDebugCount: 0,
    checkAchievementsCount: 0,
    spawnParticles: [],
    spawnTrail: [],
    registerSevereThrowCount: 0,
    startJumpTo: [],
    trackCosmetic: [],
    audioTone: [],
    magnetResetCount: 0,
    magnetScatterCalls: [],
  };
  var scattering = false;
  var stats = { throws: 0 };
  var magneticPhysics = {
    isScattering: function () {
      return scattering;
    },
    resetMagnetPieces: function () {
      calls.magnetResetCount++;
    },
    startMagnetScatter: function (speed) {
      calls.magnetScatterCalls.push(speed);
      scattering = true;
    },
  };
  var deps = {
    mascot: mascot,
    getPos: function () {
      return pos;
    },
    getSize: function () {
      return size;
    },
    applyPos: function () {
      calls.applyPosCount++;
    },
    clamp: function (v, min, max) {
      return Math.min(Math.max(v, min), max);
    },
    species: overrides.species || "classic",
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
    getRafId: function () {
      return rafId;
    },
    setRafId: function (v) {
      rafId = v;
    },
    getPatrolTimer: function () {
      return patrolTimer;
    },
    setPatrolTimer: function (v) {
      patrolTimer = v;
    },
    setStandingEl: function (v) {
      standingEl = v;
    },
    setClasses: function (extra) {
      calls.setClasses.push(extra);
      mascot.classList.add(extra);
    },
    svgSpinSet: function () {},
    svgSpinSetTransition: function () {},
    svgSpinClear: function () {},
    clearSpeciesVisual: function () {},
    audio: {
      tone: function (freq, dur, type, vol, delay) {
        calls.audioTone.push([freq, dur, type, vol, delay]);
      },
      sweep: function () {},
    },
    bubble: {
      show: function (msg, ms) {
        calls.bubbleShow.push([msg, ms]);
      },
    },
    dict: { fainted: ["fainted1"], thrown: ["dizzy1"] },
    randomFrom: function (arr) {
      return arr[0];
    },
    emit: function (name, detail) {
      calls.emit.push([name, detail]);
    },
    setMouth: function (m) {
      calls.setMouth.push(m);
    },
    updateAria: function () {
      calls.updateAriaCount++;
    },
    updateDebug: function () {
      calls.updateDebugCount++;
    },
    checkAchievements: function () {
      calls.checkAchievementsCount++;
    },
    stats: stats,
    effects: {
      spawnParticles: function (x, y) {
        calls.spawnParticles.push([x, y]);
      },
      spawnTrail: function (x, y, size) {
        calls.spawnTrail.push([x, y, size]);
      },
    },
    registerSevereThrow: function () {
      calls.registerSevereThrowCount++;
    },
    startJumpTo: function (dest) {
      calls.startJumpTo.push(dest);
    },
    pickNearestTarget: function () {
      return "nearest-target";
    },
    magneticPhysics: magneticPhysics,
    trackCosmetic: function (id) {
      calls.trackCosmetic.push(id);
      return id;
    },
    THROW_GRAVITY: 2600,
    THROW_MAX_SPEED: 2800,
    THROW_WALL_RESTITUTION: 0.5,
    THROW_FAINT_IMPACT: 2300,
  };
  return {
    deps: deps,
    calls: calls,
    pos: pos,
    mascot: mascot,
    getStandingEl: function () {
      return standingEl;
    },
    getState: function () {
      return state;
    },
    setState: function (v) {
      state = v;
    },
  };
}

test("startThrow: clampa velocidade acima de THROW_MAX_SPEED, muda estado e emite 'thrown'", () => {
  nativeCallbacks.length = 0;
  var h = makeHarness();
  h.setState("walking");
  var tp = createThrowPhysics(h.deps);
  fakeNow = 0;
  tp.startThrow(4000, 0); // muito acima de THROW_MAX_SPEED (2800)
  assert.equal(h.getState(), "thrown");
  assert.equal(h.calls.setClasses[h.calls.setClasses.length - 1], "pm-out pm-thrown");
  assert.equal(h.calls.emit[0][0], "thrown");
  assert.ok(Math.hypot(h.calls.emit[0][1].vx, h.calls.emit[0][1].vy) <= 2800.0001);
  assert.equal(h.calls.checkAchievementsCount, 1);
  assert.equal(h.deps.stats.throws, 1);
  assert.equal(pendingFrameCount(), 1, "deve ter pedido exatamente um frame pra começar o voo");
  tp.cancelThrow();
  drainScheduler(fakeNow + 16);
});

test("startThrow: espécie flutuante (ghost) agenda throwStepFloat (sem gravidade), não throwStep", () => {
  nativeCallbacks.length = 0;
  var h = makeHarness({ species: "ghost" });
  h.setState("thrown");
  var tp = createThrowPhysics(h.deps);
  fakeNow = 0;
  tp.startThrow(500, -200);
  assert.equal(pendingFrameCount(), 1);
  fakeNow = 16;
  var yBefore = h.pos.y;
  fireNextNativeFrame(16);
  // throwStep (com THROW_GRAVITY) puxaria vy rapidamente pra positivo;
  // throwStepFloat só desacelera por resistência do ar, então o
  // deslocamento em y continua na direção original (subindo).
  assert.ok(h.pos.y < yBefore, "deveria continuar subindo (vy negativo), sem gravidade puxando pra baixo");
  tp.cancelThrow();
  drainScheduler(fakeNow + 16);
});

test("throwStep: ricocheteia na parede esquerda com restituição e som/partícula de impacto", () => {
  nativeCallbacks.length = 0;
  var h = makeHarness({ pos: { x: 3, y: 100 } });
  h.setState("thrown");
  var tp = createThrowPhysics(h.deps);
  fakeNow = 0;
  tp.startThrow(-3000, 0); // forte o bastante (clampado a 2800) pra cruzar minX=2 no 1º passo
  fakeNow = 16;
  fireNextNativeFrame(16);
  assert.ok(h.pos.x >= 2, "nunca deve deixar passar da borda esquerda (minX)");
  assert.equal(h.calls.spawnParticles.length, 1, "ricochete deve gerar partículas de impacto");
  assert.ok(h.calls.audioTone.length >= 1, "ricochete deve tocar som de impacto");
  tp.cancelThrow();
  drainScheduler(fakeNow + 16);
});

test("throwStep: ao atingir o chão, trava em floorY e inicia o arrasto (startThrowSlide)", () => {
  nativeCallbacks.length = 0;
  var h = makeHarness({ pos: { x: 100, y: 550 } }); // bem perto do chão (floorY = 600-44 = 556)
  h.setState("thrown");
  var tp = createThrowPhysics(h.deps);
  fakeNow = 0;
  tp.startThrow(50, 3000); // velocidade vertical enorme, garante passar do chão no 1º passo
  fakeNow = 16;
  fireNextNativeFrame(16);
  assert.equal(h.pos.y, 556, "deve travar exatamente na linha do chão, nunca abaixo");
  assert.equal(h.calls.spawnParticles.length, 1);
  assert.equal(pendingFrameCount(), 1, "startThrowSlide deveria ter agendado throwSlideStep");
  tp.cancelThrow();
  drainScheduler(fakeNow + 16);
});

test("throwStep: baque forte na parede com espécie magnetic aciona startMagnetScatter e pára o voo do corpo", () => {
  nativeCallbacks.length = 0;
  var h = makeHarness({ species: "magnetic", pos: { x: 3, y: 100 } });
  h.setState("thrown");
  var tp = createThrowPhysics(h.deps);
  fakeNow = 0;
  tp.startThrow(-2800, 0); // impacto máximo, garante >= THROW_FAINT_IMPACT mesmo após a restituição
  fakeNow = 16;
  fireNextNativeFrame(16);
  assert.equal(h.calls.magnetScatterCalls.length, 1, "deveria ter acionado o espalhar do magnetic");
  // não deve ter pedido mais nenhum frame pro voo do corpo inteiro
  // continuar — quem assume a física a partir daqui são as peças soltas.
  assert.equal(pendingFrameCount(), 0);
});

test("throwSlideStep: freia por atrito até parar e dispara a reação de impacto (não-severa)", () => {
  installFakeTimeout();
  try {
    nativeCallbacks.length = 0;
    var h = makeHarness({ pos: { x: 100, y: 556 } }); // já nasce no chão
    h.setState("thrown");
    var tp = createThrowPhysics(h.deps);
    fakeNow = 0;
    tp.startThrow(20, 0); // impacto fraco: não desmaia, só fica tonto
    fakeNow = 16;
    fireNextNativeFrame(16); // pousa no mesmo quadro (já estava no chão) -> startThrowSlide
    assert.equal(pendingFrameCount(), 1);
    fakeNow = 32;
    fireNextNativeFrame(32); // atrito (2000px/s²) >> 20px/s iniciais: já para nesse quadro
    assert.equal(h.calls.setClasses[h.calls.setClasses.length - 1], "pm-out pm-dizzy");
    assert.deepEqual(h.calls.bubbleShow[h.calls.bubbleShow.length - 1], ["dizzy1", 1900]);
    // 2 timers fake pendentes: o de 190ms que limpa o giro residual do
    // pouso sem desmaio (trackCosmetic, ver throwStep) e o de 1300ms
    // que acorda da tontura (playThrowImpactReaction).
    assert.equal(timeouts.size, 2, "deveria ter agendado o timer de acordar da tontura");
    assert.equal(h.calls.trackCosmetic.length, 1);
  } finally {
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
});

test("playThrowImpactReaction (severo/desmaio): marca pm-fainted, soma abuso, e acorda depois do timer", () => {
  installFakeTimeout();
  try {
    nativeCallbacks.length = 0;
    var h = makeHarness({ pos: { x: 100, y: 556 } });
    h.setState("thrown");
    var tp = createThrowPhysics(h.deps);
    fakeNow = 0;
    tp.startThrow(0, 3000); // impacto enorme no pouso -> throwWillFaint=true
    fakeNow = 16;
    fireNextNativeFrame(16); // pousa -> startThrowSlide
    assert.equal(pendingFrameCount(), 1);
    fakeNow = 32;
    fireNextNativeFrame(32); // vx inicial 0 (já abaixo do limiar) -> playThrowImpactReaction(true)
    assert.equal(h.calls.registerSevereThrowCount, 1, "impacto >= THROW_FAINT_IMPACT deve contar pro abuso");
    assert.equal(h.calls.setClasses[h.calls.setClasses.length - 1], "pm-out pm-fainted");
    assert.deepEqual(h.calls.bubbleShow[0], ["💫", 2600]);
    assert.equal(tp.isRecovering(), true);
    assert.equal(timeouts.size, 1);
    fireLastTimeout();
    assert.equal(tp.isRecovering(), false);
    assert.equal(h.getState(), "walking");
    assert.equal(h.calls.updateAriaCount, 1);
    assert.equal(h.mascot.classList.contains("pm-fainted"), false);
    assert.deepEqual(h.calls.startJumpTo, ["nearest-target"]);
  } finally {
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
});

test("playThrowImpactReaction: se já estiver 'resting' ao acordar, não volta a andar", () => {
  installFakeTimeout();
  try {
    nativeCallbacks.length = 0;
    var h = makeHarness({ resting: true, pos: { x: 100, y: 556 } });
    h.setState("thrown");
    var tp = createThrowPhysics(h.deps);
    fakeNow = 0;
    tp.startThrow(0, 3000);
    fakeNow = 16;
    fireNextNativeFrame(16);
    fakeNow = 32;
    fireNextNativeFrame(32);
    fireLastTimeout();
    assert.equal(h.calls.startJumpTo.length, 0, "resting=true: não deve retomar o passeio");
  } finally {
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
});

test("cancelThrow: cancela o frame, limpa o patrolTimer, zera flags e reseta o magnetic", () => {
  nativeCallbacks.length = 0;
  var h = makeHarness();
  h.setState("thrown");
  var tp = createThrowPhysics(h.deps);
  fakeNow = 0;
  tp.startThrow(500, -500);
  assert.equal(pendingFrameCount(), 1);
  tp.cancelThrow();
  assert.equal(h.calls.magnetResetCount, 1);
  assert.equal(tp.isRecovering(), false);
  drainScheduler(fakeNow + 16);
});

test("resumeThrowStep: não reagenda nada enquanto estiver só tonto/desmaiado (throwRecovering)", () => {
  installFakeTimeout();
  try {
    nativeCallbacks.length = 0;
    var h = makeHarness({ pos: { x: 100, y: 556 } });
    h.setState("thrown");
    var tp = createThrowPhysics(h.deps);
    fakeNow = 0;
    tp.startThrow(0, 3000);
    fakeNow = 16;
    fireNextNativeFrame(16); // pousa -> slide
    fakeNow = 32;
    fireNextNativeFrame(32); // pára -> playThrowImpactReaction(true) -> throwRecovering=true
    assert.equal(tp.isRecovering(), true);
    assert.equal(pendingFrameCount(), 0);
    tp.resumeThrowStep();
    assert.equal(pendingFrameCount(), 0, "em recuperação: não há voo pra retomar, é só o setTimeout de acordar");
  } finally {
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
});

test("resumeThrowStep: em pleno voo (não-flutuante, ainda no ar), reagenda um novo frame", () => {
  installFakeTimeout();
  try {
    nativeCallbacks.length = 0;
    var h = makeHarness();
    h.setState("thrown");
    var tp = createThrowPhysics(h.deps);
    fakeNow = 0;
    tp.startThrow(10, -10); // velocidade baixa, segue em voo (longe do chão/paredes)
    var tokenAfterStart = h.deps.getRafId();
    fakeNow = 500;
    tp.resumeThrowStep();
    // scheduleFrame sempre devolve um token novo (incrementado), mesmo
    // quando o singleton do scheduler não pede uma nova rAF nativa (ver
    // nota #cuidado-drainScheduler acima) — é a forma de confirmar que
    // resumeThrowStep de fato chamou scheduleFrame de novo, já que
    // isRecovering() era false (ainda em voo, não em tontura/desmaio).
    assert.notEqual(h.deps.getRafId(), tokenAfterStart, "deveria ter pedido um novo frame");
    // Limpeza: o scheduleFrame original (de startThrow, nunca
    // cancelado — mesmo padrão que resumeLoopIfNeeded já tinha antes
    // desta extração) ainda está pendente, então NUNCA dreno com um ts
    // fixo aqui (ver nota #cuidado-drainScheduler) — deixo a física
    // correr de verdade, com ts crescente, até bater em alguma borda/
    // chão e realmente parar de se reagendar.
    var guard = 0;
    while (pendingFrameCount() > 0 && guard < 1000) {
      fakeNow += 16;
      fireNextNativeFrame(fakeNow);
      guard++;
    }
    assert.ok(guard < 1000, "a física deveria ter terminado bem antes do teto de segurança");
  } finally {
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
});
