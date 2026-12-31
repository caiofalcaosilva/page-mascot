// ---- comportamento ambiente de "mouse parado/ausente": espiada atrás
// do gatilho, olhos seguindo o cursor, olhar à toa quando ninguém mexe
// o mouse, e a soneca (zzz) depois de tempo demais sem interação.
// Isolado do resto do createMascot() porque depende só do estado
// local do próprio mouse/olhos — "resting"/"mirrorActive"/as
// coordenadas do mouse continuam em mascot.js (lidas por locomoção,
// reações de scroll/formulário etc.), e chegam aqui via getter/setter
// injetados, como em input.js. ----
import { cancelFrame } from "./scheduler.js";

export function createIdleBehaviors(deps) {
  var mascot = deps.mascot;
  var mascotSvg = deps.mascotSvg;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var setState = deps.setState;
  var setClasses = deps.setClasses;
  var species = deps.species;
  var eyesGroups = deps.eyesGroups;
  var setEyesTransform = deps.setEyesTransform;
  var setEyesTransition = deps.setEyesTransition;
  var isResting = deps.isResting;
  var setResting = deps.setResting;
  // ---- #acessibilidade: dormir/acordar não passa por setClasses()
  // (só mexe em classList direto, ver enterRestingNow/wakeFromResting
  // abaixo), então precisa atualizar o aria-label por fora — mesma
  // função usada em todo o resto do arquivo principal (ver updateAria
  // em mascot.js), não um rastreamento de estado próprio. ----
  var updateAria = deps.updateAria;
  var getMirrorActive = deps.getMirrorActive;
  var setMouseXY = deps.setMouseXY;
  var touchMouseActivity = deps.touchMouseActivity;
  var getLastMouseMove = deps.getLastMouseMove;
  var clamp = deps.clamp;
  var randomFrom = deps.randomFrom;
  var audio = deps.audio;
  var bubble = deps.bubble;
  var setMouth = deps.setMouth;
  var emit = deps.emit;
  var clearSpeciesVisual = deps.clearSpeciesVisual;
  var startPatrolSegment = deps.startPatrolSegment;
  var startLoop = deps.startLoop;
  var getRafId = deps.getRafId;
  var clearPatrolTimer = deps.clearPatrolTimer;
  // ---- #conquistas: "wake5" conta quantas vezes ele dormiu e foi
  // acordado (ver wakeFromResting abaixo) — "stats" é o mesmo objeto
  // compartilhado que getStats() expõe, checkAchievements() é injetado
  // só pra não importar achievements.js aqui (idle.js continua sem
  // saber nada do sistema de conquistas além de avisar que algo mudou). ----
  var stats = deps.stats;
  var checkAchievements = deps.checkAchievements;

  var DREAM_BITS = ["💤", "🦋", "🍪", "⭐", "zzz..."];
  var PEEK_INTERVAL = deps.PEEK_INTERVAL;

  var peekTimer = null;
  var peekLookTimers = [];
  var idleLookActive = false;
  var idleLookTimer = null;
  var idleLookTimerB = null;
  var idleCheckInterval = null;
  var zzzTimer = null;
  var zzzEl = null;
  var restingPending = false;
  var yawnTimer = null;
  var restingWatchdog = null;
  // ---- pausa/retomada completa (ver #26-viewport em mascot.js): com
  // idlePaused true, schedulePeek() não reagenda a próxima espiada —
  // sem isso, endPeek() (chamado pelo fim da própria animação CSS,
  // que não é um timer JS e por isso não para sozinho ao pausar)
  // reagendaria o ciclo de volta sozinho, por fora do pause().
  var idlePaused = false;
  // Baby-dino fica "triste" se ficar tempo demais sem nenhum
  // movimento de mouse.
  var dinoNeglected = false;

  // ---- #33: nota se o cursor nunca sai de uma área bem pequena por
  // tempo demais (foco genuíno em algo específico da página — ler,
  // digitar com o mouse perto, etc.) e aprende a "deixar ele em paz":
  // suprime só o olhar à toa (idleLookStep logo abaixo), sem desligar
  // o rastreamento normal do cursor nem nenhum outro comportamento. ----
  var FOCUS_RADIUS = 40;
  var FOCUS_DURATION_MS = 25000;
  var focusAnchor = null;
  var focusSince = 0;
  var focusedQuiet = false;
  function trackFocusArea(x, y) {
    if (!focusAnchor || Math.hypot(x - focusAnchor.x, y - focusAnchor.y) > FOCUS_RADIUS) {
      focusAnchor = { x: x, y: y };
      focusSince = performance.now();
      focusedQuiet = false;
      return;
    }
    if (!focusedQuiet && performance.now() - focusSince > FOCUS_DURATION_MS) focusedQuiet = true;
  }

  // ---- espiada periódica + olhar, enquanto escondido ----
  function clearPeekLookTimers() {
    for (var i = 0; i < peekLookTimers.length; i++) clearTimeout(peekLookTimers[i]);
    peekLookTimers = [];
  }
  function startPeekLook() {
    clearPeekLookTimers();
    setEyesTransition("transform 0.25s ease-out");
    peekLookTimers.push(
      setTimeout(function () {
        setEyesTransform("translateX(-30px)");
      }, 380)
    );
    peekLookTimers.push(
      setTimeout(function () {
        setEyesTransform("translateX(0)");
      }, 1150)
    );
    peekLookTimers.push(
      setTimeout(function () {
        setEyesTransform("translateX(30px)");
      }, 1550)
    );
    peekLookTimers.push(
      setTimeout(function () {
        setEyesTransform("translateX(0)");
      }, 2150)
    );
  }
  function schedulePeek() {
    if (idlePaused) return;
    clearTimeout(peekTimer);
    peekTimer = setTimeout(function () {
      if (getState() !== STATE.HIDDEN) return;
      setState(STATE.PEEKING);
      setClasses("pm-hidden pm-peeking");
      startPeekLook();
      mascot.addEventListener("animationend", endPeek);
    }, PEEK_INTERVAL);
  }
  function endPeek() {
    mascot.removeEventListener("animationend", endPeek);
    if (getState() !== STATE.PEEKING) return;
    setState(STATE.HIDDEN);
    setClasses("pm-hidden");
    schedulePeek();
  }
  function cancelPeek() {
    clearTimeout(peekTimer);
    clearPeekLookTimers();
    mascot.removeEventListener("animationend", endPeek);
  }

  // ---- acompanhar o mouse com os olhos, só enquanto ele se move;
  // parado, olha sozinho pra onde quiser ----
  function eyeTrackEligible() {
    return (getState() === STATE.WALKING || getState() === STATE.JUMPING || getState() === STATE.DRAGGING) && !isResting();
  }
  function onEyeTrackMouseMove(e) {
    touchMouseActivity();
    setMouseXY(e.clientX, e.clientY);
    trackFocusArea(e.clientX, e.clientY);
    if (isResting()) wakeFromResting();
    if (idleLookActive) stopIdleLook();
    // Baby-dino é "carente": sai da tristeza assim que o cursor volta
    // a se mexer (ver restingWatchdog mais abaixo).
    if (species === "baby-dino" && dinoNeglected) {
      dinoNeglected = false;
      setMouth("neutral");
    }
    if (!eyeTrackEligible()) return;
    var r = mascot.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var cy = r.top + r.height / 2;
    // translateX/Y aqui rodam dentro do <svg> (viewBox 400x400 exibido
    // em ~44px), então "1px" de transform vale só ~0.11px reais — os
    // números precisam ser bem maiores que o efeito final que se quer
    // na tela, e o teto é a margem até os olhos saírem do bloco da
    // cabeça (~38 unidades de cada lado). Baby-dino tem só 1 olho bem
    // menor que o dos outros, então o teto precisa ser bem mais curto
    // — do contrário o olho escapava da cabeça e ia parar na borda.
    var trackMul = species === "baby-dino" ? 0.2 : 0.25;
    var trackCapX = species === "baby-dino" ? 10 : 30;
    var trackCapY = species === "baby-dino" ? 7 : 18;
    // .pm-eyes mora dentro de .pm-svg, e .pm-facing-left vira o .pm-svg
    // inteiro (scaleX(-1)) — então um translateX calculado em espaço
    // de tela precisa ser invertido aqui, senão olhando pra esquerda
    // os olhos andam pro lado errado (o inverso de onde está o mouse).
    var faceFlip = mascot.classList.contains("pm-facing-left") ? -1 : 1;
    var ex = clamp((e.clientX - cx) * trackMul, -trackCapX, trackCapX) * faceFlip;
    var ey = clamp((e.clientY - cy) * trackMul, -trackCapY, trackCapY);
    setEyesTransition("none");
    setEyesTransform("translate(" + ex + "px," + ey + "px)");
    // ---- #9: modo espelho — além dos olhos, o corpo todo acompanha
    // um pouco o mouse por uns segundos, de vez em quando. Precisa
    // incluir o flip de direção na mesma string porque um transform
    // inline sempre ganha da classe CSS (mesmo problema do square,
    // ver squareFacingTransform) — senão olhando pra esquerda ele
    // "desvira" por 2.8s enquanto o espelho está ativo.
    if (getMirrorActive() && getState() === STATE.WALKING) {
      var mx = clamp((e.clientX - window.innerWidth / 2) * 0.01, -5, 5);
      mascotSvg.style.transform = "scaleX(" + faceFlip + ") translateX(" + mx * faceFlip + "px)";
    }
  }
  document.addEventListener("mousemove", onEyeTrackMouseMove);

  // ---- mouse parado: olha sozinho pra onde quiser, de vez em quando ----
  // #olhos-independentes: se alguma espécie tiver mais de uma cabeça,
  // cada uma com seu próprio ".pm-eyes" (ver eyesGroups), olhando pro
  // cursor todas recebem o mesmo translate (idêntico, via
  // setEyesTransform) porque é isso que pedem; só aqui, no "olhar à
  // toa" sem ninguém mexendo o mouse, cada cabeça ganha seu próprio
  // timer/alvo aleatório, pra não parecerem clones uma da outra o
  // tempo todo. Hoje nenhuma espécie tem mais de 1 cabeça, então essa
  // segunda via nunca dispara — mas fica pronta pra quando precisar.
  function startIdleLook() {
    idleLookActive = true;
    idleLookStep();
    if (eyesGroups.length > 1) idleLookStepB();
  }
  function stopIdleLook() {
    idleLookActive = false;
    clearTimeout(idleLookTimer);
    clearTimeout(idleLookTimerB);
  }
  function idleLookStep() {
    if (!idleLookActive) return;
    // #33: continua "respirando" (reagenda o próprio timer) mas sem
    // de fato mover os olhos sozinho enquanto o cursor segue "focado"
    // numa área bem pequena.
    if (focusedQuiet) {
      idleLookTimer = setTimeout(idleLookStep, 900 + Math.random() * 1400);
      return;
    }
    var ex = (Math.random() * 2 - 1) * (species === "baby-dino" ? 9 : 30);
    var ey = (Math.random() * 2 - 1) * (species === "baby-dino" ? 6 : 14);
    var el = eyesGroups.length > 1 ? eyesGroups[0] : null;
    if (el) {
      el.style.transition = "transform 0.3s ease-in-out";
      el.style.transform = "translate(" + ex + "px," + ey + "px)";
    } else {
      setEyesTransition("transform 0.3s ease-in-out");
      setEyesTransform("translate(" + ex + "px," + ey + "px)");
    }
    idleLookTimer = setTimeout(idleLookStep, 900 + Math.random() * 1400);
  }
  function idleLookStepB() {
    if (!idleLookActive || !eyesGroups[1]) return;
    var ex = (Math.random() * 2 - 1) * 30;
    var ey = (Math.random() * 2 - 1) * 14;
    eyesGroups[1].style.transition = "transform 0.3s ease-in-out";
    eyesGroups[1].style.transform = "translate(" + ex + "px," + ey + "px)";
    idleLookTimerB = setTimeout(idleLookStepB, 900 + Math.random() * 1400);
  }
  function idleCheckTick() {
    if (!eyeTrackEligible()) {
      if (idleLookActive) stopIdleLook();
      return;
    }
    if (!idleLookActive && performance.now() - getLastMouseMove() > 700) startIdleLook();
  }
  idleCheckInterval = setInterval(idleCheckTick, 400);

  // ---- boceja antes de dormir, ronca baixinho e de vez em quando
  // solta uma "bolha de sonho" curtinha enquanto dorme ----
  function startZzz() {
    if (!zzzEl) {
      zzzEl = document.createElement("div");
      zzzEl.className = "pm-zzz";
      zzzEl.textContent = "Z Z Z";
      mascot.appendChild(zzzEl);
    }
    zzzEl.classList.add("pm-visible");
    snoreStep();
  }
  function stopZzz() {
    clearTimeout(zzzTimer);
    if (zzzEl) zzzEl.classList.remove("pm-visible");
  }
  function snoreStep() {
    if (!isResting()) return;
    audio.tone(90 + Math.random() * 10, 0.3, "sine", 0.05, 0);
    if (Math.random() < 0.3) bubble.queue(randomFrom(DREAM_BITS), 1800);
    zzzTimer = setTimeout(snoreStep, 2600 + Math.random() * 1800);
  }

  // ---- dorme se ficar muito tempo sem nenhuma interação ----
  function enterResting() {
    if (isResting() || restingPending || getState() !== STATE.WALKING) return;
    restingPending = true;
    mascot.classList.add("pm-yawning");
    audio.tone(220, 0.25, "triangle", 0.08, 0);
    // ---- guardado em yawnTimer (em vez de descartar o id) pra
    // destroy()/pause() poderem cancelar — sem isso, destruir ou
    // pausar a instância bem no meio desse meio-segundo de bocejo
    // deixava esse callback disparando depois mesmo assim, recriando
    // ".pm-resting"/"pm-zzz" e emitindo "sleep" numa instância já
    // morta/pausada. ----
    yawnTimer = setTimeout(function () {
      yawnTimer = null;
      mascot.classList.remove("pm-yawning");
      restingPending = false;
      enterRestingNow();
    }, 500);
  }
  function enterRestingNow() {
    if (isResting() || getState() !== STATE.WALKING) return;
    setResting(true);
    cancelFrame(getRafId());
    clearPatrolTimer();
    clearSpeciesVisual();
    mascot.classList.add("pm-resting");
    setEyesTransition("none");
    setEyesTransform("scaleY(0.12)");
    startZzz();
    if (updateAria) updateAria();
    emit("sleep", {});
  }
  function wakeFromResting() {
    if (!isResting()) return;
    setResting(false);
    stopZzz();
    mascot.classList.remove("pm-resting");
    setEyesTransform("");
    if (updateAria) updateAria();
    if (getState() === STATE.WALKING) {
      startPatrolSegment();
      mascot.classList.add("pm-walking");
      startLoop();
    }
    emit("wake", {});
    if (stats) {
      stats.wakes++;
      if (checkAchievements) checkAchievements();
    }
  }
  restingWatchdog = setInterval(function () {
    if (getState() === STATE.WALKING && !isResting() && performance.now() - getLastMouseMove() > 45000) {
      enterResting();
    }
    // Baby-dino é "carente": fica triste bem antes de cair no sono se
    // ninguém mexer o mouse. Volta ao normal sozinho na próxima
    // movimentação (ver onEyeTrackMouseMove).
    if (
      species === "baby-dino" &&
      !dinoNeglected &&
      !isResting() &&
      getState() !== STATE.HIDDEN &&
      getState() !== STATE.PEEKING &&
      performance.now() - getLastMouseMove() > 20000
    ) {
      dinoNeglected = true;
      setMouth("sad");
    }
  }, 2000);

  function destroy() {
    clearTimeout(peekTimer);
    clearPeekLookTimers();
    clearTimeout(idleLookTimer);
    clearTimeout(idleLookTimerB);
    clearTimeout(zzzTimer);
    clearTimeout(yawnTimer);
    clearInterval(idleCheckInterval);
    clearInterval(restingWatchdog);
    mascot.removeEventListener("animationend", endPeek);
    document.removeEventListener("mousemove", onEyeTrackMouseMove);
  }
  // ---- pausa/retomada completa (ver #26-viewport em mascot.js):
  // idleCheckInterval (setInterval criado uma vez, pra sempre),
  // peekLookTimers/idleLookTimer/idleLookTimerB (ciclo de "espiada"/
  // "olhar à toa") e o timer de soneca/zzz — todos parados de
  // verdade, cada um recomeçando sua própria janela do zero ao
  // retomar (mesmo padrão de pauseAmbientTimers em mascot.js).
  // restingWatchdog fica de fora de propósito: é só uma comparação de
  // timestamps (custo desprezível) que, corretamente, continua
  // podendo colocar a instância pra "dormir" sozinha por inatividade
  // mesmo invisível — reduz atividade ainda mais, não o contrário. ----
  function pause() {
    idlePaused = true;
    clearTimeout(peekTimer);
    clearPeekLookTimers();
    clearInterval(idleCheckInterval);
    idleCheckInterval = null;
    stopIdleLook();
    clearTimeout(zzzTimer);
    zzzTimer = null;
    clearTimeout(yawnTimer);
    yawnTimer = null;
    if (restingPending) {
      restingPending = false;
      mascot.classList.remove("pm-yawning");
    }
  }
  function resume() {
    idlePaused = false;
    if (!idleCheckInterval) idleCheckInterval = setInterval(idleCheckTick, 400);
    if (getState() === STATE.HIDDEN) schedulePeek();
    if (isResting()) snoreStep();
  }

  return {
    schedulePeek: schedulePeek,
    cancelPeek: cancelPeek,
    stopIdleLook: stopIdleLook,
    wakeFromResting: wakeFromResting,
    pause: pause,
    resume: resume,
    destroy: destroy,
  };
}
