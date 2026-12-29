// ---- entrada do usuário: clique duplo = modo foto, apertar e soltar
// sem mover = cutucada/comemoração, segurar sem mover = carinho,
// arrastar = segue o cursor. Isolado do resto do createMascot(): só
// precisa do que vem injetado via deps, nunca lê state/edge/rafId
// diretamente — sempre por getter, já que outras partes do sistema
// (locomoção, soneca, etc.) também escrevem nesses valores. ----
import { cancelFrame } from "./scheduler.js";

export function createInputHandling(deps) {
  var mascot = deps.mascot;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var setState = deps.setState;
  var isResting = deps.isResting;
  var wakeFromResting = deps.wakeFromResting;
  var getRafId = deps.getRafId;
  var clearPatrolTimer = deps.clearPatrolTimer;
  var species = deps.species;
  var squareClearVisual = deps.squareClearVisual;
  var babyDinoClearTail = deps.babyDinoClearTail;
  var setClasses = deps.setClasses;
  var audio = deps.audio;
  var bubble = deps.bubble;
  var setMouth = deps.setMouth;
  var registerPoke = deps.registerPoke;
  var emit = deps.emit;
  var faceTowards = deps.faceTowards;
  var pos = deps.pos;
  var applyPos = deps.applyPos;
  var touchMouseActivity = deps.touchMouseActivity;
  var resetPatrolCount = deps.resetPatrolCount;
  var startJumpTo = deps.startJumpTo;
  var startThrow = deps.startThrow;
  var cancelThrow = deps.cancelThrow;
  var pickNearestTarget = deps.pickNearestTarget;
  var startPatrolSegment = deps.startPatrolSegment;
  var startLoop = deps.startLoop;
  var stats = deps.stats;
  var playful = deps.playful;
  var dict = deps.dict;
  var dragPhrases = deps.dragPhrases;
  var pokePhrases = deps.pokePhrases;
  var strongPokePhrase = deps.strongPokePhrase;
  var getLastCelebrationAt = deps.getLastCelebrationAt;
  var t = deps.t;
  // ---- #linha-de-mira: opção dragGuide (padrão false) — ver
  // createDragGuide/updateDragGuide/removeDragGuide mais abaixo.
  var dragGuide = !!deps.dragGuide;
  var color = deps.color;
  // ---- #conquistas: "poked50" conta cutucadas (ver stats.pokes++
  // logo abaixo) ----
  var checkAchievements = deps.checkAchievements;
  // ---- #afeto: soma pontos em interações positivas e, às vezes, troca
  // a frase padrão por uma exclusiva do patamar atual — ver
  // affection.js (criado em mascot.js, injetado aqui como função, no
  // mesmo padrão de checkAchievements acima) ----
  var affectionAdd = deps.affectionAdd;
  var affectionPickPokePhrase = deps.affectionPickPokePhrase;

  function randomFrom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  var dragStart = null;
  var dragOffset = { x: 0, y: 0 };
  var moved = false;
  var pettingNow = false;
  var pressTimer = null;
  var lastClickAt = 0;

  // ---- #linha-de-mira: options.dragGuide (booleana, padrão false) —
  // enquanto state===DRAGGING, uma linha pontilhada simples (<svg><line>
  // com stroke-dasharray) do ponto onde o arrasto começou até a posição
  // atual do cursor. Desligada por padrão: só existe pra quem ligar
  // explicitamente. Usa coordenadas de viewport (position:fixed), não
  // de página — é só um guia visual, não precisa acompanhar o scroll
  // com precisão de pixel. ----
  var dragGuideEl = null;
  var dragGuideLine = null;
  function createDragGuide(x, y) {
    if (!dragGuide) return;
    removeDragGuide();
    dragGuideEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    dragGuideEl.setAttribute("class", "pm-drag-guide");
    dragGuideEl.style.cssText =
      "position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:999996;overflow:visible;";
    dragGuideLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
    dragGuideLine.setAttribute("x1", x);
    dragGuideLine.setAttribute("y1", y);
    dragGuideLine.setAttribute("x2", x);
    dragGuideLine.setAttribute("y2", y);
    dragGuideLine.setAttribute("stroke", color || "#333");
    dragGuideLine.setAttribute("stroke-width", "2");
    dragGuideLine.setAttribute("stroke-dasharray", "6 6");
    dragGuideLine.setAttribute("opacity", "0.65");
    dragGuideEl.appendChild(dragGuideLine);
    document.body.appendChild(dragGuideEl);
  }
  function updateDragGuide(x, y) {
    if (!dragGuideLine) return;
    dragGuideLine.setAttribute("x2", x);
    dragGuideLine.setAttribute("y2", y);
  }
  function removeDragGuide() {
    if (dragGuideEl) dragGuideEl.remove();
    dragGuideEl = null;
    dragGuideLine = null;
  }

  // ---- #física-de-arremesso: só as últimas amostras (dentro de uma
  // janela bem curta) contam pra velocidade de soltura — um dedo/mouse
  // que andou rápido e parou um instante antes de soltar não deve
  // "herdar" a velocidade antiga do meio do arrasto. ----
  var THROW_HISTORY_WINDOW_MS = 100;
  // ---- #4-throwIntensity: escalado pela opção pública (padrão 1 —
  // mesmo valor de sempre); já vem clampada em mascot.js (0.25-3),
  // então não precisa validar de novo aqui. ----
  var THROW_MIN_SPEED = 480 * (deps.throwIntensity || 1); // px/s — abaixo disso, solta suave como sempre (comportamento antigo)
  var moveHistory = [];
  // Descarta amostras velhas o bastante pra já não dizer nada sobre a
  // velocidade agora — sem o chão (length>1) de antes, que sempre
  // deixava pelo menos 1 amostra viva mesmo se ela já estivesse velha.
  // Chamado tanto a cada mousemove quanto (o que importa de verdade)
  // na hora de soltar: se a mão ficou parada segurando por um tempo
  // antes de soltar, nenhum mousemove novo chega pra limpar a janela
  // sozinho — sem podar de novo bem na soltura, a velocidade antiga de
  // um flick de muito antes ficaria "grudada" e seria usada por engano.
  function pruneMoveHistory(now) {
    while (moveHistory.length && now - moveHistory[0].t > THROW_HISTORY_WINDOW_MS) {
      moveHistory.shift();
    }
  }
  function recordMoveSample(x, y) {
    var now = performance.now();
    moveHistory.push({ x: x, y: y, t: now });
    pruneMoveHistory(now);
  }
  function releaseVelocity() {
    pruneMoveHistory(performance.now());
    if (moveHistory.length < 2) return { vx: 0, vy: 0 };
    var first = moveHistory[0];
    var last = moveHistory[moveHistory.length - 1];
    var dt = (last.t - first.t) / 1000;
    if (dt <= 0) return { vx: 0, vy: 0 };
    return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
  }

  function triggerPhotoMode() {
    cancelFrame(getRafId());
    clearPatrolTimer();
    if (species === "square") squareClearVisual();
    if (species === "baby-dino") babyDinoClearTail();
    setState(STATE.WALKING);
    mascot.classList.add("pm-posing");
    setMouth("happy");
    var flash = document.createElement("div");
    flash.className = "pm-flash";
    document.body.appendChild(flash);
    audio.tone(700, 0.05, "square", 0.1, 0);
    bubble.queue("📸", 1200);
    setTimeout(function () {
      flash.remove();
    }, 260);
    setTimeout(function () {
      mascot.classList.remove("pm-posing");
      if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      if (getState() === STATE.WALKING) {
        startPatrolSegment();
        mascot.classList.add("pm-walking");
        startLoop();
      }
    }, 1500);
  }

  mascot.addEventListener("mousedown", function (e) {
    // ---- #física-de-arremesso: ele nunca deveria ficar "intangível"
    // enquanto está voando, arrastando no chão ou tonto/desmaiado —
    // dá pra pegá-lo a qualquer momento do arremesso, cancelando a
    // física em andamento (sem o duplo-clique de modo foto nesse
    // caso: não faz sentido nesse meio-tempo). ----
    if (getState() === STATE.THROWN) {
      e.preventDefault();
      touchMouseActivity();
      cancelThrow();
      setState(STATE.WALKING);
    } else if (getState() !== STATE.WALKING && getState() !== STATE.JUMPING) {
      return;
    } else {
      e.preventDefault();
      touchMouseActivity();
      if (isResting()) wakeFromResting();
      var nowTs = performance.now();
      if (nowTs - lastClickAt < 320) {
        lastClickAt = 0;
        triggerPhotoMode();
        return;
      }
      lastClickAt = nowTs;
    }
    cancelFrame(getRafId());
    clearPatrolTimer();
    if (species === "square") squareClearVisual();
    if (species === "baby-dino") babyDinoClearTail();
    moved = false;
    pettingNow = false;
    dragStart = { x: e.clientX, y: e.clientY };
    moveHistory.length = 0;
    recordMoveSample(e.clientX, e.clientY);
    var rect = mascot.getBoundingClientRect();
    dragOffset.x = e.clientX - rect.left;
    dragOffset.y = e.clientY - rect.top;
    setState(STATE.DRAGGING);
    setClasses("pm-out pm-dragging");
    audio.sfxGrab();
    createDragGuide(e.clientX, e.clientY);
    document.addEventListener("mousemove", onDragMove);
    document.addEventListener("mouseup", onDragEnd);
    // ---- #43: segurar sem mover (em vez de clicar rápido) é carinho,
    // não cutucada ----
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function () {
      if (!moved) {
        pettingNow = true;
        setMouth("happy");
        bubble.queue(randomFrom(dict.petted), 1600);
        audio.tone(500, 0.08, "sine", 0.08, 0);
        // ---- #afeto: carinho (clicar e segurar) conta como interação
        // positiva ----
        if (affectionAdd) affectionAdd(2);
      }
    }, 450);
  });
  function onDragMove(e) {
    var dx = e.clientX - dragStart.x;
    var dy = e.clientY - dragStart.y;
    if (!moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
      moved = true;
      clearTimeout(pressTimer);
      stats.drags++;
      emit("dragstart", {});
      if (playful) bubble.show(randomFrom(dragPhrases));
    }
    faceTowards(e.movementX || 0);
    recordMoveSample(e.clientX, e.clientY);
    updateDragGuide(e.clientX, e.clientY);
    pos.x = e.clientX + window.scrollX - dragOffset.x;
    pos.y = e.clientY + window.scrollY - dragOffset.y;
    applyPos();
  }
  function onDragEnd() {
    document.removeEventListener("mousemove", onDragMove);
    document.removeEventListener("mouseup", onDragEnd);
    clearTimeout(pressTimer);
    removeDragGuide();
    bubble.hide();
    if (!moved) {
      setState(STATE.WALKING);
      setClasses("pm-out pm-walking");
      if (pettingNow) {
        pettingNow = false;
      } else {
        stats.pokes++;
        if (checkAchievements) checkAchievements();
        var annoyed = registerPoke();
        emit("poke", { annoyed: annoyed });
        // ---- #47: se ele acabou de comemorar algo, um clique logo em
        // seguida vira um "toca aqui" em vez da cutucada normal ----
        var isHighFive = performance.now() - getLastCelebrationAt() < 5000;
        // ---- #afeto: cutucada que não irrita (+1) ou high-five (+3,
        // em vez de +1 — as duas não se somam) contam como interação
        // positiva; uma que irritou não soma nada — ver affection.js ----
        if (affectionAdd) affectionAdd(isHighFive ? 3 : annoyed ? 0 : 1);
        if (playful) {
          mascot.classList.add("pm-jumping");
          var phrase;
          if (isHighFive) {
            phrase = t("highfive");
            setMouth("happy");
          } else if (annoyed && Math.random() < 0.7) {
            phrase = strongPokePhrase;
          } else {
            phrase = affectionPickPokePhrase ? affectionPickPokePhrase(randomFrom(pokePhrases)) : randomFrom(pokePhrases);
          }
          bubble.show(phrase, 1800);
          mascot.addEventListener("animationend", function onJumpEnd() {
            mascot.removeEventListener("animationend", onJumpEnd);
            mascot.classList.remove("pm-jumping");
          });
        }
      }
      resetPatrolCount();
      startJumpTo(pickNearestTarget());
      return;
    }
    emit("dragend", {});
    // ---- #física-de-arremesso: soltar rápido demais joga ele na
    // direção do movimento (física de verdade — ver startThrow em
    // mascot.js) em vez do antigo "cai suave no lugar mais próximo".
    // Abaixo do limiar, continua exatamente como antes. ----
    var v = releaseVelocity();
    var speed = Math.hypot(v.vx, v.vy);
    resetPatrolCount();
    if (speed >= THROW_MIN_SPEED) {
      startThrow(v.vx, v.vy);
    } else {
      setState(STATE.WALKING);
      setClasses("pm-out pm-walking");
      startJumpTo(pickNearestTarget());
    }
  }

  // ---- #1: suporte a toque, espelhando a mesma lógica do mouse ----
  mascot.addEventListener(
    "touchstart",
    function (e) {
      var touch = e.touches[0];
      // ---- #física-de-arremesso: mesmo motivo do mousedown — pode
      // pegar a qualquer momento do arremesso. ----
      if (getState() === STATE.THROWN) {
        touchMouseActivity();
        cancelThrow();
        setState(STATE.WALKING);
      } else if (getState() !== STATE.WALKING && getState() !== STATE.JUMPING) {
        return;
      } else {
        touchMouseActivity();
        if (isResting()) wakeFromResting();
      }
      cancelFrame(getRafId());
      clearPatrolTimer();
      if (species === "square") squareClearVisual();
      if (species === "baby-dino") babyDinoClearTail();
      moved = false;
      pettingNow = false;
      dragStart = { x: touch.clientX, y: touch.clientY };
      moveHistory.length = 0;
      recordMoveSample(touch.clientX, touch.clientY);
      var rect = mascot.getBoundingClientRect();
      dragOffset.x = touch.clientX - rect.left;
      dragOffset.y = touch.clientY - rect.top;
      setState(STATE.DRAGGING);
      setClasses("pm-out pm-dragging");
      audio.sfxGrab();
      createDragGuide(touch.clientX, touch.clientY);
      document.addEventListener("touchmove", onTouchMove, { passive: false });
      document.addEventListener("touchend", onTouchEnd);
      clearTimeout(pressTimer);
      pressTimer = setTimeout(function () {
        if (!moved) {
          pettingNow = true;
          setMouth("happy");
          bubble.queue(randomFrom(dict.petted), 1600);
          audio.tone(500, 0.08, "sine", 0.08, 0);
          // ---- #afeto: carinho (clicar e segurar) conta como
          // interação positiva ----
          if (affectionAdd) affectionAdd(2);
        }
      }, 450);
    },
    { passive: true }
  );
  function onTouchMove(e) {
    e.preventDefault();
    var touch = e.touches[0];
    onDragMove({ clientX: touch.clientX, clientY: touch.clientY, movementX: touch.clientX - dragStart.x });
  }
  function onTouchEnd() {
    document.removeEventListener("touchmove", onTouchMove);
    document.removeEventListener("touchend", onTouchEnd);
    onDragEnd();
  }

  function destroy() {
    clearTimeout(pressTimer);
    removeDragGuide();
  }

  return {
    onDragMove: onDragMove,
    onDragEnd: onDragEnd,
    onTouchMove: onTouchMove,
    onTouchEnd: onTouchEnd,
    destroy: destroy,
  };
}
