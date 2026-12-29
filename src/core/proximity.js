// ---- reações à proximidade do cursor fora do próprio corpo: modo
// "arisco" (foge se o cursor fica perto demais por tempo demais),
// "quase caiu" (sobressalto rápido se o cursor só passa perto) e
// esquivar de um drag-and-drop de arquivo. Os três só observam o
// cursor e, quando decidem agir, chamam startJumpTo/pickJumpTarget
// (que ficam em mascot.js, por serem do núcleo da locomoção) —
// edge/lastMouseX/Y/patrolTimer continuam em mascot.js também, e
// chegam aqui via getter/setter, como em outros módulos. ----
export function createProximityReactions(deps) {
  var mascot = deps.mascot;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var isResting = deps.isResting;
  var setMouth = deps.setMouth;
  var emit = deps.emit;
  var bubble = deps.bubble;
  var dict = deps.dict;
  var randomFrom = deps.randomFrom;
  var shy = deps.shy;
  var startJumpTo = deps.startJumpTo;
  var pickJumpTarget = deps.pickJumpTarget;
  var getMouseXY = deps.getMouseXY;
  var setMouseXY = deps.setMouseXY;
  var getEdge = deps.getEdge;
  var setEdge = deps.setEdge;
  var stopPatrol = deps.stopPatrol;

  var nearMissCooldownUntil = 0;
  var shyNearSince = 0;
  var shyCooldownUntil = 0;
  var shyCheckInterval = null;

  function fleeFromCursor() {
    stopPatrol();
    setMouth("surprised");
    if (Math.random() < 0.6) bubble.queue(randomFrom(dict.scared), 1400);
    emit("flee", {});
    startJumpTo(pickFarJumpTarget());
  }
  // Igual pickJumpTarget, mas tenta algumas vezes e fica com o poleiro
  // mais longe do cursor, em vez de um aleatório — é assim que ele
  // escolhe pra onde fugir.
  function pickFarJumpTarget() {
    var best = null;
    var bestEdge = null;
    var bestDist = -1;
    var mouse = getMouseXY();
    for (var i = 0; i < 4; i++) {
      var candidate = pickJumpTarget();
      var d = Math.hypot(candidate.x - mouse.x, candidate.y - mouse.y);
      if (d > bestDist) {
        bestDist = d;
        best = candidate;
        bestEdge = getEdge();
      }
    }
    setEdge(bestEdge);
    return best;
  }
  function shyCheckTick() {
    if (getState() !== STATE.WALKING || isResting()) {
      shyNearSince = 0;
      return;
    }
    var now = performance.now();
    if (now < shyCooldownUntil) return;
    var r = mascot.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var cy = r.top + r.height / 2;
    var mouse = getMouseXY();
    var d = Math.hypot(mouse.x - cx, mouse.y - cy);
    if (d < 70) {
      if (!shyNearSince) shyNearSince = now;
      else if (now - shyNearSince > 1200) {
        shyNearSince = 0;
        shyCooldownUntil = now + 6000;
        fleeFromCursor();
      }
    } else {
      shyNearSince = 0;
    }
  }
  if (shy) {
    shyCheckInterval = setInterval(shyCheckTick, 250);
  }

  // ---- #3: "quase caiu" — um sobressalto rápido se o cursor passar
  // perto, sem chegar ao raio do #31 (sempre ativo, independente da
  // opção "shy") ----
  function nearMissTick() {
    if (getState() !== STATE.WALKING || isResting()) return;
    var now = performance.now();
    if (now < nearMissCooldownUntil) return;
    var r = mascot.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var cy = r.top + r.height / 2;
    var mouse = getMouseXY();
    var d = Math.hypot(mouse.x - cx, mouse.y - cy);
    if (d < 110 && d >= 70) {
      nearMissCooldownUntil = now + 4000;
      setMouth("surprised");
      setTimeout(function () {
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      }, 400);
    }
  }
  var nearMissInterval = setInterval(nearMissTick, 300);

  // ---- #9: sai do caminho se um drag-and-drop de arquivo passar perto ----
  function onWindowDragOver(e) {
    if (getState() !== STATE.WALKING || isResting()) return;
    if (performance.now() < nearMissCooldownUntil) return;
    var r = mascot.getBoundingClientRect();
    var d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    if (d < 90) {
      nearMissCooldownUntil = performance.now() + 3000;
      setMouseXY(e.clientX, e.clientY);
      stopPatrol();
      startJumpTo(pickFarJumpTarget());
    }
  }
  window.addEventListener("dragover", onWindowDragOver);

  function destroy() {
    clearInterval(shyCheckInterval);
    clearInterval(nearMissInterval);
    window.removeEventListener("dragover", onWindowDragOver);
  }
  // ---- pausa/retomada completa (ver #26-viewport em mascot.js): os
  // dois setInterval são criados uma vez na construção e rodam pra
  // sempre — aqui param/retomam de verdade, sem perder nenhum estado
  // (shyNearSince/shyCooldownUntil/nearMissCooldownUntil continuam
  // intactos; só a batida periódica some enquanto invisível). ----
  function pause() {
    clearInterval(shyCheckInterval);
    shyCheckInterval = null;
    clearInterval(nearMissInterval);
    nearMissInterval = null;
  }
  function resume() {
    if (shy && !shyCheckInterval) shyCheckInterval = setInterval(shyCheckTick, 250);
    if (!nearMissInterval) nearMissInterval = setInterval(nearMissTick, 300);
  }

  return {
    pause: pause,
    resume: resume,
    destroy: destroy,
  };
}
