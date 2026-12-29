// ---- pequenos efeitos "de enfeite" que só pisca/tocam de vez em
// quando, sem depender de locomoção: aceno de braço, momento de
// espelho, piscar de olhos, glitch do robot, chilro do baby-dino,
// comentário de troca de período do dia, e a folha que cai e pode ser
// "pega". Isolado do resto do createMascot() porque cada um é só um
// setTimeout que se reagenda e mexe em classes/som/balão — nenhum
// deles sobrevive sozinho a um pulo/queda/arrasto no meio (quem chama
// start/stop decide isso). armWaveTimer/mirrorTimer/periodCheckTimer/
// leafTimer continuam acessíveis em pauseAmbientTimers/
// resumeAmbientTimersIfNeeded/finishReturn/destroy em mascot.js, por
// isso cada um tem seu próprio par schedule/stop aqui, em vez de um
// destroy() único cobrindo tudo. ----
export function createAmbientFx(deps) {
  var mascot = deps.mascot;
  var mascotSvg = deps.mascotSvg;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var isResting = deps.isResting;
  var species = deps.species;
  var setMirrorActive = deps.setMirrorActive;
  var audio = deps.audio;
  var bubble = deps.bubble;
  var setMouth = deps.setMouth;
  var emit = deps.emit;
  var t = deps.t;
  var pos = deps.pos;
  var getSize = deps.getSize;
  var applyAmbientAccessories = deps.applyAmbientAccessories;
  var getLastPeriodBucket = deps.getLastPeriodBucket;
  var setLastPeriodBucket = deps.setLastPeriodBucket;
  // #carnaval: confete caindo ao redor enquanto a fantasia de Carnaval
  // estiver ativa — reaproveita o mesmo spawnConfetti() de effects.js
  // (já usado na dança do Konami Code e no react("happy")) em vez de
  // duplicar o sistema de partículas.
  var spawnConfetti = deps.spawnConfetti;
  // ---- #acessibilidade: opção cirúrgica (distinta de
  // prefers-reduced-motion, que já desliga o recurso inteiro) — só
  // suprime o "glitch" abaixo (troca rápida de opacidade/filtro), o
  // resto da deambulação de enfeite (aceno, espelho, piscar etc.)
  // continua normal mesmo com ela ligada. ----
  var reducedFlash = deps.reducedFlash;

  var armWaveTimer = null;
  var mirrorTimer = null;
  var blinkTimer = null;
  var glitchTimer = null;
  var dinoRoarTimer = null;
  var periodCheckTimer = null;
  var leafTimer = null;
  var carnivalConfettiTimer = null;

  // ---- braços: acenam de vez em quando, não o tempo todo ----
  function scheduleArmWave() {
    clearTimeout(armWaveTimer);
    armWaveTimer = setTimeout(function () {
      if ((getState() === STATE.WALKING || getState() === STATE.JUMPING) && !isResting()) {
        mascot.classList.add("pm-waving");
        setTimeout(function () {
          mascot.classList.remove("pm-waving");
        }, 950);
      }
      scheduleArmWave();
    }, 3500 + Math.random() * 5000);
  }

  // ---- #9: de vez em quando, um momento de "espelho" com o mouse ----
  function scheduleMirrorMoment() {
    clearTimeout(mirrorTimer);
    mirrorTimer = setTimeout(function () {
      if (getState() === STATE.WALKING && !isResting()) {
        setMirrorActive(true);
        setTimeout(function () {
          setMirrorActive(false);
          if (getState() === STATE.WALKING) mascotSvg.style.transform = "";
        }, 2800);
      }
      scheduleMirrorMoment();
    }, 14000 + Math.random() * 16000);
  }

  // ---- #11: pisca os olhos de vez em quando, parado ou andando ----
  function scheduleBlink() {
    clearTimeout(blinkTimer);
    blinkTimer = setTimeout(function () {
      if (getState() !== STATE.HIDDEN && getState() !== STATE.PEEKING && !isResting()) {
        mascot.classList.add("pm-blinking");
        setTimeout(function () {
          mascot.classList.remove("pm-blinking");
        }, 120);
      }
      scheduleBlink();
    }, 2500 + Math.random() * 4000);
  }

  // ---- robot: "glitch" visual ocasional ----
  function scheduleGlitch() {
    clearTimeout(glitchTimer);
    glitchTimer = setTimeout(function () {
      if (!reducedFlash && getState() !== STATE.HIDDEN && getState() !== STATE.PEEKING && !isResting() && Math.random() < 0.5) {
        mascot.classList.add("pm-glitching");
        setTimeout(function () {
          mascot.classList.remove("pm-glitching");
        }, 220);
      }
      scheduleGlitch();
    }, 6000 + Math.random() * 9000);
  }

  // ---- baby-dino: chilro/rugido fofo ocasional, sem motivo aparente —
  // boca abre + som sintetizado curto ----
  function sfxChirp() {
    audio.sweep(320, 820, 0.09, 0.13, "triangle");
    audio.tone(480, 0.07, "triangle", 0.1, 0.08);
  }
  function scheduleDinoRoar() {
    clearTimeout(dinoRoarTimer);
    dinoRoarTimer = setTimeout(function () {
      if (getState() !== STATE.HIDDEN && getState() !== STATE.PEEKING && !isResting() && Math.random() < 0.5) {
        mascot.classList.add("pm-roaring");
        sfxChirp();
        setTimeout(function () {
          mascot.classList.remove("pm-roaring");
        }, 260);
      }
      scheduleDinoRoar();
    }, 7000 + Math.random() * 10000);
  }

  // ---- #40: se a sessão atravessar de manhã pra tarde (etc.), um
  // comentário extra, além do que já diz ao sair ----
  function schedulePeriodCheck() {
    clearTimeout(periodCheckTimer);
    periodCheckTimer = setTimeout(function () {
      applyAmbientAccessories();
      if (getState() === STATE.WALKING && !isResting()) {
        var hour = new Date().getHours();
        var bucket = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
        var lastBucket = getLastPeriodBucket();
        if (lastBucket && bucket !== lastBucket) bubble.queue(t(bucket), 1600);
        setLastPeriodBucket(bucket);
      }
      schedulePeriodCheck();
    }, 5 * 60 * 1000);
  }

  // ---- #41: de vez em quando, uma folha cai por perto — se ele
  // continuar parado bem embaixo quando ela chegar ao chão, "pega" ----
  function spawnLeaf() {
    if (getState() !== STATE.WALKING || isResting()) return;
    var size = getSize();
    var leaf = document.createElement("div");
    leaf.className = "pm-leaf";
    var startX = pos.x + size / 2 + (Math.random() * 160 - 80);
    leaf.style.left = startX + "px";
    leaf.style.top = pos.y - 220 + "px";
    document.body.appendChild(leaf);
    leaf.addEventListener("animationend", function () {
      var leafRect = leaf.getBoundingClientRect();
      leaf.remove();
      if (getState() !== STATE.WALKING || isResting()) return;
      var mr = mascot.getBoundingClientRect();
      if (Math.abs(leafRect.left - (mr.left + mr.width / 2)) < size * 0.6) {
        mascot.classList.add("pm-waving");
        setMouth("happy");
        bubble.queue(t("caught"), 1300);
        emit("catch", {});
        setTimeout(function () {
          mascot.classList.remove("pm-waving");
          if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
        }, 900);
      }
    });
  }
  function scheduleLeaf() {
    clearTimeout(leafTimer);
    leafTimer = setTimeout(function () {
      spawnLeaf();
      scheduleLeaf();
    }, 20000 + Math.random() * 25000);
  }

  // #carnaval: confete periódico enquanto anda por aí com a fantasia
  // de Carnaval ativa (checa a própria classe, que não muda depois de
  // criado — ver applyCostume() em appearance.js — em vez de guardar
  // esse estado duplicado aqui).
  function scheduleCarnivalConfetti() {
    clearTimeout(carnivalConfettiTimer);
    carnivalConfettiTimer = setTimeout(function () {
      if (mascot.classList.contains("pm-costume-carnival") && getState() === STATE.WALKING && !isResting()) {
        spawnConfetti();
      }
      scheduleCarnivalConfetti();
    }, 6000 + Math.random() * 6000);
  }
  function stopCarnivalConfetti() {
    clearTimeout(carnivalConfettiTimer);
  }

  function stopArmWave() {
    clearTimeout(armWaveTimer);
  }
  function stopMirror() {
    clearTimeout(mirrorTimer);
  }
  function stopPeriodCheck() {
    clearTimeout(periodCheckTimer);
  }
  function stopLeaf() {
    clearTimeout(leafTimer);
  }

  function destroy() {
    clearTimeout(armWaveTimer);
    clearTimeout(mirrorTimer);
    clearTimeout(blinkTimer);
    clearTimeout(glitchTimer);
    clearTimeout(dinoRoarTimer);
    clearTimeout(leafTimer);
    clearTimeout(periodCheckTimer);
    clearTimeout(carnivalConfettiTimer);
  }

  return {
    scheduleArmWave: scheduleArmWave,
    scheduleMirrorMoment: scheduleMirrorMoment,
    scheduleBlink: scheduleBlink,
    scheduleGlitch: scheduleGlitch,
    scheduleDinoRoar: scheduleDinoRoar,
    schedulePeriodCheck: schedulePeriodCheck,
    scheduleLeaf: scheduleLeaf,
    scheduleCarnivalConfetti: scheduleCarnivalConfetti,
    stopArmWave: stopArmWave,
    stopMirror: stopMirror,
    stopPeriodCheck: stopPeriodCheck,
    stopLeaf: stopLeaf,
    stopCarnivalConfetti: stopCarnivalConfetti,
    destroy: destroy,
  };
}
