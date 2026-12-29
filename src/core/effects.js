// ---- pequenos efeitos "de impacto" sem estado próprio: partículas ao
// emergir, confete (dança/comemoração), tropeço, e o susto de clicar
// fora dele — tudo side-effect puro em cima do DOM/áudio/balão, sem
// nunca mexer no loop de locomoção. Por isso fica fora daqui
// dance()/fleeFromCursor(), que cancelam/reiniciam o rAF e por isso
// continuam em mascot.js. ----
export function createEffects(deps) {
  var mascot = deps.mascot;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var isResting = deps.isResting;
  var wakeFromResting = deps.wakeFromResting;
  var setMouth = deps.setMouth;
  var emit = deps.emit;
  var audio = deps.audio;
  var bubble = deps.bubble;
  var dict = deps.dict;
  var randomFrom = deps.randomFrom;
  var isOwnElement = deps.isOwnElement;
  var touchMouseActivity = deps.touchMouseActivity;

  function spawnParticles(x, y) {
    for (var i = 0; i < 10; i++) {
      var angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9;
      var dist = 18 + Math.random() * 46;
      var dx = Math.cos(angle) * dist;
      var dy = Math.sin(angle) * dist;
      var p = document.createElement("div");
      p.className = "pm-particle";
      p.style.left = x + "px";
      p.style.top = y + "px";
      p.style.setProperty("--pm-dx", dx + "px");
      p.style.setProperty("--pm-dy", dy + "px");
      document.body.appendChild(p);
      (function (el) {
        setTimeout(function () {
          el.remove();
        }, 600);
      })(p);
    }
  }

  // ---- #28: confete colorido — na dança do Konami Code e no
  // react("happy") público (ideia #22) ----
  var CONFETTI_COLORS = ["#ff6ec7", "#ffd54a", "#4fd1c5", "#7c83fd", "#ff8a3d"];
  function spawnConfetti() {
    var r = mascot.getBoundingClientRect();
    var cx = r.left + window.scrollX + r.width / 2;
    var cy = r.top + window.scrollY;
    for (var i = 0; i < 14; i++) {
      var p = document.createElement("div");
      p.className = "pm-confetti";
      p.style.left = cx + "px";
      p.style.top = cy + "px";
      p.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      p.style.setProperty("--pm-dx", (Math.random() * 2 - 1) * 70 + "px");
      p.style.setProperty("--pm-dy", -40 - Math.random() * 60 + "px");
      p.style.setProperty("--pm-rot", Math.random() * 720 - 360 + "deg");
      document.body.appendChild(p);
      (function (el) {
        setTimeout(function () {
          el.remove();
        }, 900);
      })(p);
    }
  }

  // ---- #circle-marca-de-pneu: traço sutil e semi-transparente deixado
  // periodicamente na "borda" (chão) enquanto o circle rola de verdade
  // (ver circleAdvance em species-movement.js) — some sozinho via
  // transição de opacidade do CSS, mesmo padrão de criação/limpeza de
  // elemento temporário de spawnParticles/spawnConfetti acima. ----
  function spawnTireMark(x, y) {
    var m = document.createElement("div");
    m.className = "pm-tire-mark";
    m.style.left = x + "px";
    m.style.top = y + "px";
    document.body.appendChild(m);
    setTimeout(function () {
      m.classList.add("pm-tire-mark-fade");
    }, 1200);
    setTimeout(function () {
      m.remove();
    }, 2600);
  }

  function playStumble(sayPhrase) {
    mascot.classList.add("pm-stumble");
    audio.tone(160, 0.05, "square", 0.08, 0);
    setTimeout(function () {
      mascot.classList.remove("pm-stumble");
    }, 420);
    if (sayPhrase && Math.random() < 0.5) bubble.queue(randomFrom(dict.stumble), 1300);
  }

  // ---- #5: reage (se assusta) quando algo fora dele é clicado ----
  function startle() {
    if (isResting()) wakeFromResting();
    setMouth("surprised");
    mascot.classList.add("pm-startled");
    setTimeout(function () {
      mascot.classList.remove("pm-startled");
      if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
    }, 260);
    emit("startle", {});
  }
  function onDocumentClick(e) {
    touchMouseActivity();
    if (getState() !== STATE.WALKING && getState() !== STATE.JUMPING) return;
    if (mascot.contains(e.target) || isOwnElement(e.target)) return;
    if (Math.random() < 0.15) startle();
  }
  document.addEventListener("click", onDocumentClick);

  function destroy() {
    document.removeEventListener("click", onDocumentClick);
  }

  return {
    spawnParticles: spawnParticles,
    spawnConfetti: spawnConfetti,
    spawnTireMark: spawnTireMark,
    playStumble: playStumble,
    startle: startle,
    destroy: destroy,
  };
}
