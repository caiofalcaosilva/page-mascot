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
  // estiver ativa — reaproveita o mesmo spawnConfetti() de impact-effects.js
  // (já usado na dança do Konami Code e no react("happy")) em vez de
  // duplicar o sistema de partículas.
  var spawnConfetti = deps.spawnConfetti;
  // #baby-dino-espirro: reaproveita spawnParticles (impact-effects.js) pra uma
  // partícula pequena na hora do espirro — ver scheduleDinoSneeze mais
  // abaixo.
  var spawnParticles = deps.spawnParticles;
  // ---- #sem-esticar-a-pagina: left/top (não transform) além da borda
  // direita/inferior da viewport conta pro scrollWidth/scrollHeight do
  // documento (a esquerda/acima de 0, não — o navegador não cria
  // "scroll negativo" — por isso só as duas abaixo precisam de clamp).
  // Mesmo espírito do clampTravel em impact-effects.js, mas pra uma posição
  // ABSOLUTA de nascimento (poeira do magnetic, folha ambiente), não
  // um deslocamento relativo. ----
  function clampSpawnX(x) {
    var max = window.scrollX + window.innerWidth - 4;
    return x > max ? max : x;
  }
  function clampSpawnY(y) {
    var max = window.scrollY + window.innerHeight - 4;
    return y > max ? max : y;
  }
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
  // #robot-led-parado: diferente do glitch (rápido, estroboscópico),
  // essa luzinha é um fade lento — acende só depois de MUITO tempo sem
  // andar de verdade.
  var robotLedTimer = null;
  var robotLedObserver = null;
  var robotLedWasWalking = true;
  // #baby-dino-espirro: espirro raro, bem espaçado.
  var dinoSneezeTimer = null;
  // #magnetic-poeira: poeira ambiente sutil, puxada pro corpo enquanto anda.
  var magneticDustTimer = null;
  var slimeDripTimer = null;
  var cactoFlowerTimer = null;
  var cactoSpineTimer = null;
  var ufoBeamTimer = null;
  var ufoBeepTimer = null;
  var bubbleRiseTimer = null;
  var bubbleGlugTimer = null;
  // ---- os setTimeout "de remover classe" aninhados dentro dos
  // callbacks acima (ex. tirar .pm-waving/.pm-glitching/.pm-sneezing
  // de volta alguns ms depois) não tinham variável própria nem entrada
  // em destroy() — rastreados aqui só pra isso, sem mudar nenhum
  // comportamento (são sempre descartáveis; destruir no meio só evita
  // que mexam em classList de um nó já fora do DOM). ----
  var pendingClassTimers = [];
  function track(id) {
    pendingClassTimers.push(id);
    return id;
  }

  // ---- braços: acenam de vez em quando, não o tempo todo ----
  function scheduleArmWave() {
    clearTimeout(armWaveTimer);
    armWaveTimer = setTimeout(function () {
      if ((getState() === STATE.WALKING || getState() === STATE.JUMPING) && !isResting()) {
        mascot.classList.add("pm-waving");
        track(
          setTimeout(function () {
            mascot.classList.remove("pm-waving");
          }, 950)
        );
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
        track(
          setTimeout(function () {
            setMirrorActive(false);
            if (getState() === STATE.WALKING) mascotSvg.style.transform = "";
          }, 2800)
        );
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
        track(
          setTimeout(function () {
            mascot.classList.remove("pm-blinking");
          }, 120)
        );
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
        track(
          setTimeout(function () {
            mascot.classList.remove("pm-glitching");
          }, 220)
        );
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
        track(
          setTimeout(function () {
            mascot.classList.remove("pm-roaring");
          }, 260)
        );
      }
      scheduleDinoRoar();
    }, 7000 + Math.random() * 10000);
  }

  // ---- robot: luzinha ("LED") que começa a piscar BEM devagar (fade
  // de 2.6s por ciclo, nunca um pisca-pisca rápido — isso é o que o
  // distingue do glitch acima) depois de ficar muito tempo parado de
  // verdade (sem ".pm-walking" — cobre tanto a soneca por inatividade
  // quanto qualquer outra pausa longa), e some assim que volta a andar.
  // Em vez de um polling periódico (que pode "furar" rajadas curtas de
  // caminhada entre pausas de patrulha, contando tempo parado que nunca
  // foi contínuo de verdade), observa só a TRANSIÇÃO real da classe
  // ".pm-walking" via MutationObserver — o timer de ROBOT_LED_IDLE_
  // THRESHOLD_MS só nasce quando ela some, e é cancelado no instante
  // em que reaparece, então sempre mede um intervalo parado contínuo
  // de verdade, não uma amostragem. ----
  var ROBOT_LED_IDLE_THRESHOLD_MS = 25000; // ~25s parado até começar a piscar
  function armRobotLedTimer() {
    clearTimeout(robotLedTimer);
    robotLedTimer = setTimeout(function () {
      if (getState() !== STATE.HIDDEN && getState() !== STATE.PEEKING) mascot.classList.add("pm-led-blinking");
    }, ROBOT_LED_IDLE_THRESHOLD_MS);
  }
  function onRobotWalkClassChange() {
    var walking = mascot.classList.contains("pm-walking");
    if (walking === robotLedWasWalking) return;
    robotLedWasWalking = walking;
    if (walking) {
      clearTimeout(robotLedTimer);
      mascot.classList.remove("pm-led-blinking");
    } else {
      armRobotLedTimer();
    }
  }
  function scheduleRobotLed() {
    stopRobotLed();
    robotLedWasWalking = mascot.classList.contains("pm-walking");
    if (!robotLedWasWalking) armRobotLedTimer();
    if (window.MutationObserver) {
      robotLedObserver = new MutationObserver(onRobotWalkClassChange);
      robotLedObserver.observe(mascot, { attributes: true, attributeFilter: ["class"] });
    }
  }
  function stopRobotLed() {
    clearTimeout(robotLedTimer);
    if (robotLedObserver) robotLedObserver.disconnect();
    robotLedObserver = null;
    robotLedWasWalking = true;
    mascot.classList.remove("pm-led-blinking");
  }

  // ---- baby-dino: espirro raro, puramente charme — a cabeça recua de
  // leve e "explode" pra frente rápido (ver .pm-sneezing no CSS), com
  // um som curtinho (tone()) e uma partícula pequena. Bem mais raro que
  // o chilro (minutos, não segundos). ----
  var DINO_SNEEZE_MIN_MS = 2 * 60 * 1000;
  var DINO_SNEEZE_MAX_MS = 4 * 60 * 1000;
  function sfxSneeze() {
    audio.tone(190, 0.04, "triangle", 0.07, 0);
    audio.tone(540, 0.06, "triangle", 0.1, 0.05);
  }
  function scheduleDinoSneeze() {
    clearTimeout(dinoSneezeTimer);
    dinoSneezeTimer = setTimeout(function () {
      if (getState() !== STATE.HIDDEN && getState() !== STATE.PEEKING && !isResting()) {
        mascot.classList.add("pm-sneezing");
        sfxSneeze();
        if (spawnParticles) {
          var size = getSize();
          spawnParticles(pos.x + size * 0.75, pos.y + size * 0.3);
        }
        track(
          setTimeout(function () {
            mascot.classList.remove("pm-sneezing");
          }, 420)
        );
      }
      scheduleDinoSneeze();
    }, DINO_SNEEZE_MIN_MS + Math.random() * (DINO_SNEEZE_MAX_MS - DINO_SNEEZE_MIN_MS));
  }

  // ---- magnetic: poeira ambiente sutil, puxada em direção ao corpo
  // enquanto anda (nenhum data-pm-magnetic existe nesta branch — ver
  // README/mascot.js — então é só poeira do ar mesmo, não algo
  // "metálico" específico da página). Cada partícula nasce um pouco
  // afastada do corpo e converge pra ele, sumindo ao "ser absorvida"
  // (ver pm-magnet-dust-pull no CSS). ----
  function spawnMagneticDust() {
    if (getState() !== STATE.WALKING || isResting()) return;
    var size = getSize();
    var dust = document.createElement("div");
    dust.className = "pm-magnet-dust";
    var angle = Math.random() * Math.PI * 2;
    var startDist = size * 1.3 + Math.random() * size * 0.7;
    var cx = pos.x + size / 2;
    var cy = pos.y + size / 2;
    var startX = clampSpawnX(cx + Math.cos(angle) * startDist);
    var startY = clampSpawnY(cy + Math.sin(angle) * startDist);
    dust.style.left = startX + "px";
    dust.style.top = startY + "px";
    dust.style.setProperty("--pm-dx", cx - startX + "px");
    dust.style.setProperty("--pm-dy", cy - startY + "px");
    document.body.appendChild(dust);
    dust.addEventListener("animationend", function () {
      dust.remove();
    });
  }
  function scheduleMagneticDust() {
    clearTimeout(magneticDustTimer);
    magneticDustTimer = setTimeout(function () {
      spawnMagneticDust();
      scheduleMagneticDust();
    }, 900 + Math.random() * 1300);
  }
  function stopMagneticDust() {
    clearTimeout(magneticDustTimer);
  }

  // ---- slime: borbulha/goteja sozinho de vez em quando, puro
  // ambiente (igual a poeira do magnetic acima) — uma gotinha solta
  // que escorrega pra baixo e some, sem afetar comportamento. Lê a cor
  // atual (--pm-color) e copia pro próprio elemento, já que ele vive
  // solto em document.body (fora da árvore de ".pm-mascot" que define
  // essa variável), mesma técnica do rastro de voo em impact-effects.js. ----
  function spawnSlimeDrop() {
    if (getState() !== STATE.WALKING || isResting()) return;
    var size = getSize();
    var drop = document.createElement("div");
    drop.className = "pm-slime-drop";
    drop.style.left = pos.x + size / 2 + "px";
    drop.style.top = pos.y + size * 0.92 + "px";
    drop.style.setProperty("--pm-color", window.getComputedStyle(mascot).getPropertyValue("--pm-color"));
    document.body.appendChild(drop);
    drop.addEventListener("animationend", function () {
      drop.remove();
    });
  }
  function scheduleSlimeDrip() {
    clearTimeout(slimeDripTimer);
    slimeDripTimer = setTimeout(function () {
      spawnSlimeDrop();
      scheduleSlimeDrip();
    }, 8000 + Math.random() * 14000);
  }
  function stopSlimeDrip() {
    clearTimeout(slimeDripTimer);
  }

  // ---- cacto: duas rea­ções ambiente independentes, bem espaçadas no
  // tempo — florzinha rara que desabrocha e murcha no topo do tronco
  // (puro charme, nenhuma função), e um espinho ocasional que se solta
  // e cai (igual a folha abaixo, mas sem a brincadeira de "pegar"). ----
  var CACTO_FLOWER_MIN_MS = 2 * 60 * 1000;
  var CACTO_FLOWER_MAX_MS = 4 * 60 * 1000;
  function spawnCactoFlower() {
    if (getState() !== STATE.WALKING || isResting()) return;
    var size = getSize();
    var flower = document.createElement("div");
    flower.className = "pm-cacto-flower";
    flower.style.left = pos.x + size / 2 - 7 + "px";
    flower.style.top = pos.y - 6 + "px";
    document.body.appendChild(flower);
    flower.addEventListener("animationend", function () {
      flower.remove();
    });
  }
  function scheduleCactoFlower() {
    clearTimeout(cactoFlowerTimer);
    cactoFlowerTimer = setTimeout(function () {
      spawnCactoFlower();
      scheduleCactoFlower();
    }, CACTO_FLOWER_MIN_MS + Math.random() * (CACTO_FLOWER_MAX_MS - CACTO_FLOWER_MIN_MS));
  }
  function stopCactoFlower() {
    clearTimeout(cactoFlowerTimer);
  }
  function spawnCactoSpine() {
    if (getState() !== STATE.WALKING || isResting()) return;
    var size = getSize();
    var spine = document.createElement("div");
    spine.className = "pm-cacto-spine";
    spine.style.left = pos.x + size * 0.5 + (Math.random() * size * 0.5 - size * 0.25) + "px";
    spine.style.top = pos.y + size * 0.25 + Math.random() * size * 0.4 + "px";
    document.body.appendChild(spine);
    spine.addEventListener("animationend", function () {
      spine.remove();
    });
  }
  function scheduleCactoSpine() {
    clearTimeout(cactoSpineTimer);
    cactoSpineTimer = setTimeout(function () {
      spawnCactoSpine();
      scheduleCactoSpine();
    }, 20000 + Math.random() * 25000);
  }
  function stopCactoSpine() {
    clearTimeout(cactoSpineTimer);
  }

  // ---- ufo: duas reações ambiente independentes — feixe de luz
  // cônico que desce por um instante e some (tipo abdução, puro
  // charme visual), e um bipe/zumbido sci-fi curto, sem motivo
  // aparente, só som (sem nenhum elemento visual, diferente de todo
  // o resto desta seção). ----
  var UFO_BEAM_MIN_MS = 45000;
  var UFO_BEAM_MAX_MS = 90000;
  function spawnUfoBeam() {
    if (getState() !== STATE.WALKING || isResting()) return;
    var size = getSize();
    var beam = document.createElement("div");
    beam.className = "pm-ufo-beam";
    beam.style.left = pos.x + size * 0.3 + "px";
    beam.style.top = pos.y + size * 0.85 + "px";
    beam.style.width = size * 0.4 + "px";
    beam.style.height = size * 0.9 + "px";
    document.body.appendChild(beam);
    beam.addEventListener("animationend", function () {
      beam.remove();
    });
  }
  function scheduleUfoBeam() {
    clearTimeout(ufoBeamTimer);
    ufoBeamTimer = setTimeout(function () {
      spawnUfoBeam();
      scheduleUfoBeam();
    }, UFO_BEAM_MIN_MS + Math.random() * (UFO_BEAM_MAX_MS - UFO_BEAM_MIN_MS));
  }
  function stopUfoBeam() {
    clearTimeout(ufoBeamTimer);
  }
  function sfxUfoBeep() {
    audio.tone(880, 0.05, "square", 0.08, 0);
    audio.tone(660, 0.05, "square", 0.08, 0.08);
    audio.tone(990, 0.06, "square", 0.07, 0.16);
  }
  function scheduleUfoBeep() {
    clearTimeout(ufoBeepTimer);
    ufoBeepTimer = setTimeout(function () {
      if (getState() === STATE.WALKING && !isResting() && Math.random() < 0.5) sfxUfoBeep();
      scheduleUfoBeep();
    }, 8000 + Math.random() * 12000);
  }
  function stopUfoBeep() {
    clearTimeout(ufoBeepTimer);
  }

  // ---- fish-in-bubble: duas reações ambiente independentes — uma
  // bolhinha pequena que sobe da bolha principal e some perto do topo
  // (puro charme visual, mesma técnica da gotinha do slime, só subindo
  // em vez de escorregando) e um "glub-glub" curto e grave, sem motivo
  // aparente, só som (igual o bipe do ufo). ----
  function spawnBubbleRise() {
    if (getState() !== STATE.WALKING || isResting()) return;
    var size = getSize();
    var drop = document.createElement("div");
    drop.className = "pm-bubble-rise";
    drop.style.left = pos.x + size * (0.35 + Math.random() * 0.3) + "px";
    drop.style.top = pos.y + size * 0.55 + "px";
    document.body.appendChild(drop);
    drop.addEventListener("animationend", function () {
      drop.remove();
    });
  }
  function scheduleBubbleRise() {
    clearTimeout(bubbleRiseTimer);
    bubbleRiseTimer = setTimeout(function () {
      spawnBubbleRise();
      scheduleBubbleRise();
    }, 6000 + Math.random() * 10000);
  }
  function stopBubbleRise() {
    clearTimeout(bubbleRiseTimer);
  }
  function sfxBubbleGlug() {
    audio.tone(220, 0.07, "sine", 0.07, 0);
    audio.tone(180, 0.08, "sine", 0.07, 0.09);
  }
  function scheduleBubbleGlug() {
    clearTimeout(bubbleGlugTimer);
    bubbleGlugTimer = setTimeout(function () {
      if (getState() === STATE.WALKING && !isResting() && Math.random() < 0.5) sfxBubbleGlug();
      scheduleBubbleGlug();
    }, 9000 + Math.random() * 14000);
  }
  function stopBubbleGlug() {
    clearTimeout(bubbleGlugTimer);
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
    var startX = clampSpawnX(pos.x + size / 2 + (Math.random() * 160 - 80));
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
        track(
          setTimeout(function () {
            mascot.classList.remove("pm-waving");
            if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
          }, 900)
        );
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
    clearTimeout(robotLedTimer);
    if (robotLedObserver) robotLedObserver.disconnect();
    clearTimeout(dinoSneezeTimer);
    clearTimeout(magneticDustTimer);
    clearTimeout(slimeDripTimer);
    clearTimeout(cactoFlowerTimer);
    clearTimeout(cactoSpineTimer);
    clearTimeout(ufoBeamTimer);
    clearTimeout(ufoBeepTimer);
    clearTimeout(bubbleRiseTimer);
    clearTimeout(bubbleGlugTimer);
    pendingClassTimers.forEach(clearTimeout);
    pendingClassTimers.length = 0;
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
    scheduleRobotLed: scheduleRobotLed,
    stopRobotLed: stopRobotLed,
    scheduleDinoSneeze: scheduleDinoSneeze,
    scheduleMagneticDust: scheduleMagneticDust,
    stopMagneticDust: stopMagneticDust,
    scheduleSlimeDrip: scheduleSlimeDrip,
    stopSlimeDrip: stopSlimeDrip,
    scheduleCactoFlower: scheduleCactoFlower,
    stopCactoFlower: stopCactoFlower,
    scheduleCactoSpine: scheduleCactoSpine,
    stopCactoSpine: stopCactoSpine,
    scheduleUfoBeam: scheduleUfoBeam,
    stopUfoBeam: stopUfoBeam,
    scheduleUfoBeep: scheduleUfoBeep,
    stopUfoBeep: stopUfoBeep,
    scheduleBubbleRise: scheduleBubbleRise,
    stopBubbleRise: stopBubbleRise,
    scheduleBubbleGlug: scheduleBubbleGlug,
    stopBubbleGlug: stopBubbleGlug,
    stopArmWave: stopArmWave,
    stopMirror: stopMirror,
    stopPeriodCheck: stopPeriodCheck,
    stopLeaf: stopLeaf,
    stopCarnivalConfetti: stopCarnivalConfetti,
    destroy: destroy,
  };
}
