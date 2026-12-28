// ---- entrada do usuário: clique duplo = modo foto, apertar e soltar
// sem mover = cutucada/comemoração, segurar sem mover = carinho,
// arrastar = segue o cursor. Isolado do resto do createMascot(): só
// precisa do que vem injetado via deps, nunca lê state/edge/rafId
// diretamente — sempre por getter, já que outras partes do sistema
// (locomoção, soneca, etc.) também escrevem nesses valores. ----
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

  function randomFrom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  var dragStart = null;
  var dragOffset = { x: 0, y: 0 };
  var moved = false;
  var pettingNow = false;
  var pressTimer = null;
  var lastClickAt = 0;

  function triggerPhotoMode() {
    cancelAnimationFrame(getRafId());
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
    if (getState() !== STATE.WALKING && getState() !== STATE.JUMPING) return;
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
    cancelAnimationFrame(getRafId());
    clearPatrolTimer();
    if (species === "square") squareClearVisual();
    if (species === "baby-dino") babyDinoClearTail();
    moved = false;
    pettingNow = false;
    dragStart = { x: e.clientX, y: e.clientY };
    var rect = mascot.getBoundingClientRect();
    dragOffset.x = e.clientX - rect.left;
    dragOffset.y = e.clientY - rect.top;
    setState(STATE.DRAGGING);
    setClasses("pm-out pm-dragging");
    audio.sfxGrab();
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
    pos.x = e.clientX + window.scrollX - dragOffset.x;
    pos.y = e.clientY + window.scrollY - dragOffset.y;
    applyPos();
  }
  function onDragEnd() {
    document.removeEventListener("mousemove", onDragMove);
    document.removeEventListener("mouseup", onDragEnd);
    clearTimeout(pressTimer);
    bubble.hide();
    setState(STATE.WALKING);
    setClasses("pm-out pm-walking");
    if (!moved) {
      if (pettingNow) {
        pettingNow = false;
      } else {
        stats.pokes++;
        var annoyed = registerPoke();
        emit("poke", { annoyed: annoyed });
        if (playful) {
          mascot.classList.add("pm-jumping");
          // ---- #47: se ele acabou de comemorar algo, um clique logo
          // em seguida vira um "toca aqui" em vez da cutucada normal ----
          var phrase;
          if (performance.now() - getLastCelebrationAt() < 5000) {
            phrase = t("highfive");
            setMouth("happy");
          } else {
            phrase = annoyed && Math.random() < 0.7 ? strongPokePhrase : randomFrom(pokePhrases);
          }
          bubble.show(phrase, 1800);
          mascot.addEventListener("animationend", function onJumpEnd() {
            mascot.removeEventListener("animationend", onJumpEnd);
            mascot.classList.remove("pm-jumping");
          });
        }
      }
    } else {
      emit("dragend", {});
    }
    // De onde quer que o drag tenha largado o bichinho, provavelmente
    // não tem uma borda embaixo — pula pra achar a mais próxima dali
    // (não uma qualquer).
    resetPatrolCount();
    startJumpTo(pickNearestTarget());
  }

  // ---- #1: suporte a toque, espelhando a mesma lógica do mouse ----
  mascot.addEventListener(
    "touchstart",
    function (e) {
      if (getState() !== STATE.WALKING && getState() !== STATE.JUMPING) return;
      var touch = e.touches[0];
      touchMouseActivity();
      if (isResting()) wakeFromResting();
      cancelAnimationFrame(getRafId());
      clearPatrolTimer();
      if (species === "square") squareClearVisual();
      if (species === "baby-dino") babyDinoClearTail();
      moved = false;
      pettingNow = false;
      dragStart = { x: touch.clientX, y: touch.clientY };
      var rect = mascot.getBoundingClientRect();
      dragOffset.x = touch.clientX - rect.left;
      dragOffset.y = touch.clientY - rect.top;
      setState(STATE.DRAGGING);
      setClasses("pm-out pm-dragging");
      audio.sfxGrab();
      document.addEventListener("touchmove", onTouchMove, { passive: false });
      document.addEventListener("touchend", onTouchEnd);
      clearTimeout(pressTimer);
      pressTimer = setTimeout(function () {
        if (!moved) {
          pettingNow = true;
          setMouth("happy");
          bubble.queue(randomFrom(dict.petted), 1600);
          audio.tone(500, 0.08, "sine", 0.08, 0);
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
  }

  return {
    onDragMove: onDragMove,
    onDragEnd: onDragEnd,
    onTouchMove: onTouchMove,
    onTouchEnd: onTouchEnd,
    destroy: destroy,
  };
}
