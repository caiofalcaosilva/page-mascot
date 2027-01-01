import { scheduleFrame, cancelFrame } from "./scheduler.js";
import { elVisible } from "../utils/dom.js";

// ---- três comportamentos "querer voltar pra casa" isolados de
// createMascot() pelo mesmo padrão de deps-injection de social.js/
// magnetic-physics.js/proximity.js: espiar a borda (scheduleEdgePeek/
// startEdgePeek/edgePeekWalkStep/performEdgePeek), voltar sozinho de
// vez em quando (scheduleHomesickCheck/startPipeHome/startPipeDescend/
// pipeStep, estilo "Mário entrando no cano") e o retorno "de verdade"
// ao esconder (startReturn/returnStep/finishReturn, sugado/girando) —
// mais dois tiques puramente cosméticos que moram no mesmo timer-
// family (scheduleHiccup/scheduleCheekyLie). Muitas variáveis mutáveis
// de mascot.js são genuinamente compartilhadas com o sistema de pulo/
// arremesso normal (jumpFrom/target/jumpStart/jumpDuration/rafId) —
// por isso entram como getters/setters, não valores diretos, mesmo
// padrão já usado por patrolTimer/pos/size nos outros módulos
// extraídos. clamp/lerp vêm via deps (não importados de mascot.js)
// pra não criar um import circular, mesmo padrão de idle.js/
// magnetic-physics.js. ----
export function createHomesick(deps) {
  var mascot = deps.mascot;
  var mascotSvg = deps.mascotSvg;
  var getPos = deps.getPos;
  var getSize = deps.getSize;
  var applyPos = deps.applyPos;
  var clamp = deps.clamp;
  var lerp = deps.lerp;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var setState = deps.setState;
  var isResting = deps.isResting;
  var setResting = deps.setResting;
  var species = deps.species;
  var getEdge = deps.getEdge;
  var getPatrolTimer = deps.getPatrolTimer;
  var setPatrolTimer = deps.setPatrolTimer;
  var getRafId = deps.getRafId;
  var setRafId = deps.setRafId;
  var getJumpStart = deps.getJumpStart;
  var setJumpStart = deps.setJumpStart;
  var getJumpDuration = deps.getJumpDuration;
  var setJumpDuration = deps.setJumpDuration;
  var jumpFrom = deps.jumpFrom;
  var getTarget = deps.getTarget;
  var setTarget = deps.setTarget;
  var getFeetOffset = deps.getFeetOffset;
  var getLastHiddenAt = deps.getLastHiddenAt;
  var setLastHiddenAt = deps.setLastHiddenAt;
  var activeAnchor = deps.activeAnchor;
  var rectPage = deps.rectPage;
  var homeSpot = deps.homeSpot;
  var bubble = deps.bubble;
  var dict = deps.dict;
  var randomFrom = deps.randomFrom;
  var emit = deps.emit;
  var setMouth = deps.setMouth;
  var setClasses = deps.setClasses;
  var setEyesTransition = deps.setEyesTransition;
  var setEyesTransform = deps.setEyesTransform;
  var trackCosmetic = deps.trackCosmetic;
  var startPatrolSegment = deps.startPatrolSegment;
  var startLoop = deps.startLoop;
  var startJumpTo = deps.startJumpTo;
  var audio = deps.audio;
  var ambientFx = deps.ambientFx;
  var setMirrorActive = deps.setMirrorActive;
  var clearAwakeVariationTimer = deps.clearAwakeVariationTimer;
  var stopIdleLook = deps.stopIdleLook;
  var schedulePeek = deps.schedulePeek;
  var affection = deps.affection;
  var goodbyeMessage = deps.goodbyeMessage;
  var stats = deps.stats;
  var isSulking = deps.isSulking;
  var squareBeginSegment = deps.squareBeginSegment;
  var circleSettleFlat = deps.circleSettleFlat;
  var clearSpeciesVisual = deps.clearSpeciesVisual;
  var advanceGroundMove = deps.advanceGroundMove;
  var faceTowards = deps.faceTowards;
  var updateDebug = deps.updateDebug;
  var isSquareTumbleFlip = deps.isSquareTumbleFlip;
  var cancelThrow = deps.cancelThrow;
  var removeDragListeners = deps.removeDragListeners;

  var homesickTimer = null;
  var edgePeekTimer = null;
  var cheekyLieTimer = null;
  var hiccupTimer = null;
  // ---- exclusivos do retorno "de verdade" (startReturn/returnStep) —
  // nunca lidos fora daqui, diferente de jumpFrom/target/jumpStart/
  // jumpDuration (compartilhados com o pulo normal, ver acima). ----
  var returnFrom = { x: 0, y: 0 };
  var returnStart = 0;
  var returnDuration = 850;

  // ---- de vez em quando, ele vai até a ponta de onde está, se
  // inclina pra olhar lá embaixo e comenta a altura. Loop próprio (não
  // mexe no walkStep/patrolTimer compartilhado) pra que, se algo
  // interromper no meio do caminho (scroll, arrasto, susto), ele
  // simplesmente pare sem deixar nenhum estado travado ----
  function scheduleEdgePeek() {
    clearTimeout(edgePeekTimer);
    edgePeekTimer = setTimeout(function () {
      // Medo de altura não faz sentido pra ghost/ufo: flutuam livre,
      // nunca estão "em cima" de um elemento com uma borda de verdade.
      if (getState() === STATE.WALKING && !isResting() && species !== "ghost" && species !== "ufo" && species !== "fish-in-bubble") startEdgePeek();
      scheduleEdgePeek();
    }, 15000 + Math.random() * 18000);
  }
  function startEdgePeek() {
    clearTimeout(getPatrolTimer());
    var pos = getPos();
    var edge = getEdge();
    var toMin = Math.abs(pos.x - edge.minX);
    var toMax = Math.abs(pos.x - edge.maxX);
    var edgeX = toMin > toMax ? edge.minX : edge.maxX;
    if (species === "square") squareBeginSegment();
    mascot.classList.add("pm-walking");
    edgePeekWalkStep(performance.now(), edgeX);
  }
  function edgePeekWalkStep(ts, edgeX, prevTs) {
    if (getState() !== STATE.WALKING || isResting()) return;
    var pos = getPos();
    var edge = getEdge();
    var dt = Math.min((ts - (prevTs == null ? ts : prevTs)) / 1000, 0.1);
    var dx = edgeX - pos.x;
    var dist = Math.abs(dx);
    if (dist < 3) {
      pos.x = edgeX;
      if (species !== "ghost" && species !== "ufo" && species !== "fish-in-bubble") pos.y = edge.y;
      applyPos();
      mascot.classList.remove("pm-walking");
      clearSpeciesVisual();
      if (species === "circle") circleSettleFlat();
      performEdgePeek();
      return;
    }
    if (!isSquareTumbleFlip()) {
      faceTowards(dx);
    }
    advanceGroundMove(dx, dist, dt);
    applyPos();
    updateDebug();
    setRafId(
      scheduleFrame(function (nextTs) {
        edgePeekWalkStep(nextTs, edgeX, ts);
      })
    );
  }
  function performEdgePeek() {
    mascot.classList.add("pm-peeking-down");
    setMouth("surprised");
    emit("peek", {});
    // ---- rastreado (não só cosmético): esse callback chama
    // startLoop(), que recria rafId via scheduleFrame() — se a
    // instância for destruída nesse 1.5s e esse timer não for
    // cancelado, ele religaria sozinho o laço de animação (rAF) de
    // uma instância já destruída, sobre um nó possivelmente fora do
    // DOM, pra sempre. ----
    trackCosmetic(
      setTimeout(function () {
        if (getState() !== STATE.WALKING) return;
        mascot.classList.remove("pm-peeking-down");
        setMouth("neutral");
        bubble.queue(randomFrom(dict.height), 2400);
        startPatrolSegment();
        mascot.classList.add("pm-walking");
        startLoop();
      }, 1500)
    );
  }

  // ---- de vez em quando, se quiser e a âncora estiver visível, ele
  // volta sozinho (igual o Mário entrando no cano) ----
  function isAnchorVisible() {
    return elVisible(activeAnchor().triggerEl);
  }
  function scheduleHomesickCheck() {
    clearTimeout(homesickTimer);
    // ---- #afeto: quem respondeu "sim" ao diálogo de patamar máximo
    // (ver affection.js) fica por mais tempo — a checagem acontece
    // mais espaçada e com uma chance bem menor de decidir voltar, em
    // vez de só uma frase diferente. ----
    var stayLonger = affection.isStayLonger();
    var chance = stayLonger ? 0.12 : 0.35;
    var minDelay = stayLonger ? 20000 : 9000;
    var spanDelay = stayLonger ? 25000 : 9000;
    homesickTimer = setTimeout(function () {
      if (getState() === STATE.WALKING && !isResting() && isAnchorVisible() && Math.random() < chance) {
        clearTimeout(getPatrolTimer());
        startPipeHome();
        return;
      }
      scheduleHomesickCheck();
    }, minDelay + Math.random() * spanDelay);
  }

  // ---- #11: "soluço" visual raríssimo e surreal — um glitch rápido e
  // puramente cosmético (CSS puro, ver .pm-hiccup/@keyframes
  // pm-hiccup-glitch no CSS), nunca tocando diretamente no transform
  // inline de cada .pm-px (várias espécies já usam isso pra animar
  // partes próprias — robot/magnetic/baby-dino etc. — mexer ali por
  // fora quebraria essas animações). Sem efeito funcional nenhum, só
  // estética. ----
  function scheduleHiccup() {
    clearTimeout(hiccupTimer);
    hiccupTimer = setTimeout(function () {
      if (getState() === STATE.WALKING && !isResting() && Math.random() < 0.08) triggerHiccup();
      scheduleHiccup();
    }, 120000 + Math.random() * 180000);
  }
  function triggerHiccup() {
    mascot.classList.add("pm-hiccup");
    mascot.addEventListener("animationend", function onHiccupEnd(e) {
      if (e.target !== mascot) return;
      mascot.removeEventListener("animationend", onHiccupEnd);
      mascot.classList.remove("pm-hiccup");
    });
  }

  // ---- #8: de vez em quando, solta uma mentirinha inofensiva —
  // personalidade de "narrador não confiável" cheio de graça, sem
  // nenhum efeito além da fala em si (ver stats.lies, exposto por
  // getStats() pra quem quiser contar quantas vezes ele já mentiu). ----
  function scheduleCheekyLie() {
    clearTimeout(cheekyLieTimer);
    cheekyLieTimer = setTimeout(function () {
      if (getState() === STATE.WALKING && !isResting() && !isSulking() && Math.random() < 0.4) {
        stats.lies++;
        bubble.queue(randomFrom(dict.cheekyLie), 2400);
      }
      scheduleCheekyLie();
    }, 60000 + Math.random() * 60000);
  }
  function startPipeHome() {
    var pos = getPos();
    var size = getSize();
    var r = rectPage(activeAnchor().triggerEl);
    var standSpot = { x: r.left + r.width / 2 - size / 2, y: r.top - getFeetOffset() };
    startJumpTo(standSpot, function () {
      bubble.show(goodbyeMessage);
      mascot.classList.add("pm-waving");
      trackCosmetic(
        setTimeout(function () {
          bubble.hide();
          startPipeDescend();
        }, 1000)
      );
    });
  }
  function startPipeDescend() {
    var pos = getPos();
    cancelFrame(getRafId());
    jumpFrom.x = pos.x;
    jumpFrom.y = pos.y;
    var r = rectPage(activeAnchor().triggerEl);
    setTarget({ x: pos.x, y: r.top + r.height * 0.35 });
    setJumpStart(performance.now());
    setJumpDuration(1300);
    setState(STATE.RETURNING);
    // Sem "pm-out" desde já: a base ".pm-mascot" sozinha já é
    // z-index:-1, então ele nasce atrás da âncora a descida inteira,
    // não só na metade do caminho.
    setClasses("pm-pipe");
    audio.sfxPipe();
    setRafId(scheduleFrame(pipeStep));
  }
  function pipeStep(ts) {
    if (getState() !== STATE.RETURNING) return;
    var target = getTarget();
    var tt = clamp((ts - getJumpStart()) / getJumpDuration(), 0, 1);
    var pos = getPos();
    pos.y = lerp(jumpFrom.y, target.y, tt);
    applyPos();
    mascotSvg.style.transform = "scale(" + lerp(1, 0.7, tt) + ")";
    if (tt >= 1) {
      finishReturn();
      return;
    }
    setRafId(scheduleFrame(pipeStep));
  }

  // ---- voltar pra dentro da âncora: sugado, girando, some por trás ----
  function startReturn() {
    // hide() pode chamar isso com state===THROWN (guard mais
    // permissivo que o do clique no gatilho) — sem isso, o loop do
    // arremesso/espalhar do magnetic (rafId/magnetScatterRafId são
    // variáveis separadas) ficava órfão rodando em paralelo, e ao
    // terminar fazia state=WALKING, reaparecendo o mascote depois da
    // página já ter mandado escondê-lo.
    cancelThrow();
    cancelFrame(getRafId());
    clearTimeout(getPatrolTimer());
    clearSpeciesVisual();
    removeDragListeners();
    bubble.hide();
    var pos = getPos();
    returnFrom.x = pos.x;
    returnFrom.y = pos.y;
    var target = homeSpot();
    setTarget(target);
    returnStart = performance.now();
    var dist = Math.hypot(target.x - returnFrom.x, target.y - returnFrom.y);
    returnDuration = clamp(dist / 260, 0.45, 1.1) * 1000;
    // ---- #item2-áudio: fade out antes do som de "sugado" — ele (e a
    // trilha que ainda estiver tocando) somem suavemente junto com a
    // animação, em vez de cortar o som na marra quando a trilha para
    // de vez em finishReturn(). ----
    audio.fadeOut();
    audio.sfxSuck(returnDuration / 1000);
    setState(STATE.RETURNING);
    setClasses("pm-out pm-returning");
    setRafId(scheduleFrame(returnStep));
  }
  function returnStep(ts) {
    if (getState() !== STATE.RETURNING) return;
    var target = getTarget();
    var tt = clamp((ts - returnStart) / returnDuration, 0, 1);
    var eased = tt * tt * tt; // acelera com a aproximação, como sugado
    var pos = getPos();
    pos.x = lerp(returnFrom.x, target.x, eased);
    pos.y = lerp(returnFrom.y, target.y, eased);
    applyPos();
    mascotSvg.style.transform = "rotate(" + tt * 1080 + "deg) scale(" + lerp(1, 0.2, eased) + ")";
    if (tt > 0.72 && mascot.classList.contains("pm-out")) {
      // Nos últimos instantes, derruba pro fundo (z-index da base, -1)
      // pra parecer que ele mergulha por trás da âncora, não por cima.
      mascot.classList.remove("pm-out");
    }
    if (tt >= 1) {
      finishReturn();
      return;
    }
    setRafId(scheduleFrame(returnStep));
  }
  function finishReturn() {
    ambientFx.stopArmWave();
    clearTimeout(homesickTimer);
    ambientFx.stopMirror();
    clearTimeout(edgePeekTimer);
    clearTimeout(cheekyLieTimer);
    clearTimeout(hiccupTimer);
    setMirrorActive(false);
    audio.stopMusic();
    // ---- #item3-áudio: escondido = "dormindo" de novo, zera a
    // contagem de tempo acordado e desliga a variação rítmica até o
    // próximo emerge() reiniciar o timer. ----
    clearAwakeVariationTimer();
    audio.setLongSession(false);
    stopIdleLook();
    setResting(false);
    setState(STATE.HIDDEN);
    setLastHiddenAt(performance.now());
    mascotSvg.style.transform = "";
    setEyesTransition("");
    setEyesTransform("");
    mascot.style.left = "";
    mascot.style.top = "";
    mascot.style.bottom = "";
    mascot.style.marginLeft = "";
    mascot.classList.remove("pm-resting", "pm-annoyed");
    setMouth("neutral");
    activeAnchor().wrapper.appendChild(mascot);
    setClasses("pm-hidden");
    emit("hide", {});
    schedulePeek();
  }

  // ---- retomada de pipeStep/returnStep ao voltar do segundo plano
  // (ver resumeLoopIfNeeded em mascot.js) — precisa reiniciar o
  // relógio de interpolação (jumpStart pro cano, returnStart pro
  // retorno normal) igual o resto do rAF faz ao retomar, senão o tt
  // calculado pularia de onde tinha parado direto pro fim. ----
  function resumePipeStep() {
    setJumpStart(performance.now());
    setRafId(scheduleFrame(pipeStep));
  }
  function resumeReturnStep() {
    returnStart = performance.now();
    setRafId(scheduleFrame(returnStep));
  }

  function pause() {
    clearTimeout(homesickTimer);
    clearTimeout(edgePeekTimer);
    clearTimeout(cheekyLieTimer);
    clearTimeout(hiccupTimer);
  }
  function resume() {
    scheduleHomesickCheck();
    scheduleEdgePeek();
    scheduleCheekyLie();
    scheduleHiccup();
  }
  function destroy() {
    pause();
  }

  return {
    scheduleHomesickCheck: scheduleHomesickCheck,
    scheduleEdgePeek: scheduleEdgePeek,
    scheduleCheekyLie: scheduleCheekyLie,
    scheduleHiccup: scheduleHiccup,
    startReturn: startReturn,
    resumePipeStep: resumePipeStep,
    resumeReturnStep: resumeReturnStep,
    pause: pause,
    resume: resume,
    destroy: destroy,
  };
}
