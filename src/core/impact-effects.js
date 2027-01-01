// ---- pequenos efeitos "de impacto" sem estado próprio: partículas ao
// emergir, confete (dança/comemoração), tropeço, e o susto de clicar
// fora dele — tudo side-effect puro em cima do DOM/áudio/balão, sem
// nunca mexer no loop de locomoção. Por isso fica fora daqui
// dance()/fleeFromCursor(), que cancelam/reiniciam o rAF e por isso
// continuam em mascot.js. ----
import { scheduleFrame } from "./scheduler.js";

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

  // ---- #sem-esticar-a-pagina: --pm-dx/--pm-dy viram um transform CSS
  // (ver pm-particle-burst/pm-confetti-fall no CSS), e um transform sem
  // limite CONTA pro scrollWidth/scrollHeight do documento mesmo sem
  // nenhum overflow:visible explícito — perto de uma borda (ex.: o
  // próprio mascote ricocheteando bem na parede direita do arremesso),
  // a explosão de partículas empurrava a página pra ficar mais larga
  // que a viewport por ~600ms (no mobile isso aparece como a página
  // "esticando"/dando zoom out sozinha em vez de só mostrar o baque).
  // Encurta o alcance na mesma direção em vez de cancelar o efeito —
  // longe de qualquer borda, nunca entra em ação. ----
  function clampTravel(originPx, deltaPx, axis, finalMultiplier) {
    var mult = finalMultiplier || 1;
    var min = (axis === "x" ? window.scrollX : window.scrollY) + 4;
    var max = min + (axis === "x" ? window.innerWidth : window.innerHeight) - 8;
    var finalPx = originPx + deltaPx * mult;
    if (finalPx > max) return (max - originPx) / mult;
    if (finalPx < min) return (min - originPx) / mult;
    return deltaPx;
  }

  function spawnParticles(x, y) {
    for (var i = 0; i < 10; i++) {
      var angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9;
      var dist = 18 + Math.random() * 46;
      var dx = clampTravel(x, Math.cos(angle) * dist, "x");
      var dy = clampTravel(y, Math.sin(angle) * dist, "y");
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
      // #sem-esticar-a-pagina: o keyframe final soma --pm-dx * 1.4 (ver
      // pm-confetti-fall no CSS) — o clamp precisa prever esse alcance
      // real, não só o valor bruto aqui.
      p.style.setProperty("--pm-dx", clampTravel(cx, (Math.random() * 2 - 1) * 70, "x", 1.4) + "px");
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

  // ---- #rastro-de-voo: cópia semi-transparente e decrescente do
  // sprite, deixada pra trás a cada poucos quadros durante o voo
  // rápido do arremesso (ver throwStep em mascot.js, que já limita a
  // FREQUÊNCIA de chamada — aqui só falta tetar a QUANTIDADE viva ao
  // mesmo tempo, TRAIL_MAX, e garantir que cada uma suma sozinha).
  // Clona só o .pm-svg (não o .pm-mascot inteiro) pra não duplicar
  // balão/fantasia/outros overlays — e copia as variáveis de cor
  // (custom properties, só elas, nunca o style inteiro, que poderia
  // trazer junto um "transition" inline de setSize() em andamento e
  // brigar com a transição de opacidade do próprio rastro) do
  // elemento real pro clone, senão fill:var(--pm-color) não acharia
  // nada herdado (o clone vai direto pro <body>, fora de .pm-mascot).
  var TRAIL_MAX = 5;
  var TRAIL_LIFE_MS = 260;
  var trailEls = [];
  function spawnTrail(x, y, sizePx) {
    var svgEl = mascot.querySelector(".pm-svg");
    if (!svgEl) return;
    while (trailEls.length >= TRAIL_MAX) {
      var oldest = trailEls.shift();
      if (oldest.parentNode) oldest.remove();
    }
    var cs = window.getComputedStyle(mascot);
    var el = document.createElement("div");
    el.className = "pm-trail";
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.style.width = sizePx + "px";
    el.style.height = sizePx + "px";
    el.style.setProperty("--pm-color", cs.getPropertyValue("--pm-color"));
    el.style.setProperty("--pm-color-2", cs.getPropertyValue("--pm-color-2"));
    el.style.setProperty("--pm-eye-color", cs.getPropertyValue("--pm-eye-color"));
    var svgClone = svgEl.cloneNode(true);
    // Preserva a direção (espelhamento) que o .pm-facing-left normalmente
    // dá via CSS (que exige a classe no próprio .pm-mascot ancestral,
    // ausente aqui) — direto no clone, pra não deixar o rastro sempre
    // "olhando" pra direita mesmo arremessado indo pra esquerda.
    if (mascot.classList.contains("pm-facing-left")) {
      svgClone.style.transform = "scaleX(-1)";
    }
    el.appendChild(svgClone);
    document.body.appendChild(el);
    trailEls.push(el);
    // Começa opaco (ver .pm-trail no CSS) e só move pra opacity:0 no
    // quadro seguinte — sem esse adiamento de 1 frame, a transição de
    // opacidade nunca dispara (o navegador aplicaria os dois estados
    // no mesmo paint).
    scheduleFrame(function () {
      el.classList.add("pm-trail-fade");
    });
    setTimeout(function () {
      var idx = trailEls.indexOf(el);
      if (idx !== -1) trailEls.splice(idx, 1);
      el.remove();
    }, TRAIL_LIFE_MS);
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
    // Sem isso, destruir a instância em pleno voo (arremesso) deixava
    // pra trás qualquer rastro ainda vivo, órfão no <body> pro resto
    // da vida da página (o setTimeout de cada um nunca mais tem efeito
    // nenhum depois de já ter sido removido aqui).
    trailEls.forEach(function (el) {
      el.remove();
    });
    trailEls.length = 0;
  }

  return {
    spawnParticles: spawnParticles,
    spawnConfetti: spawnConfetti,
    spawnTireMark: spawnTireMark,
    spawnTrail: spawnTrail,
    playStumble: playStumble,
    startle: startle,
    destroy: destroy,
  };
}
