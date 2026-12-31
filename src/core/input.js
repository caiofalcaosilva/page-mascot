// ---- entrada do usuário: clique duplo = modo foto, apertar e soltar
// sem mover = cutucada/comemoração, segurar sem mover = carinho,
// arrastar = segue o cursor. Isolado do resto do createMascot(): só
// precisa do que vem injetado via deps, nunca lê state/edge/rafId
// diretamente — sempre por getter, já que outras partes do sistema
// (locomoção, soneca, etc.) também escrevem nesses valores. ----
import { cancelFrame, scheduleFrame } from "./scheduler.js";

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
  var clearSpeciesVisual = deps.clearSpeciesVisual;
  var slimeSplatImpact = deps.slimeSplatImpact;
  var bubbleSqueezeImpact = deps.bubbleSqueezeImpact;
  var setClasses = deps.setClasses;
  var audio = deps.audio;
  var bubble = deps.bubble;
  var setMouth = deps.setMouth;
  var registerPoke = deps.registerPoke;
  var emit = deps.emit;
  var faceTowards = deps.faceTowards;
  var pos = deps.pos;
  var applyPos = deps.applyPos;
  var size = deps.size;
  var speciesTorso = deps.speciesTorso;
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
  // ---- #25: avisa awareness.js (via mascot.js) que levou um carinho
  // de verdade — é o único jeito de "lavar" a sujeira de negligência ----
  var onPetted = deps.onPetted;
  // ---- #9/#43: abuso de arremesso — enquanto "de mal" (isSulking), um
  // carinho de verdade ainda conta (é o único jeito de ser perdoado),
  // mas a cutucada rápida normal fica sem efeito nenhum (nem reação
  // alegre, nem afeto, nem conquista); "arisco" (isWary) só troca a
  // frase da cutucada normal por uma mais desconfiada, sem bloquear
  // mais nada. Ver registerSevereThrow/registerGentlePetForGrudge em
  // mascot.js. ----
  var isSulking = deps.isSulking || function () {
    return false;
  };
  var isWary = deps.isWary || function () {
    return false;
  };
  // ---- #21: avisa mascot.js que foi solto (sem velocidade de
  // arremesso) nalgum ponto — mascot.js decide se isso caiu perto
  // demais de outra instância (empilhamento/totem) ----
  var onSoftRelease = deps.onSoftRelease;

  function randomFrom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  var dragStart = null;
  var dragOffset = { x: 0, y: 0 };
  var moved = false;
  var pettingNow = false;
  var pressTimer = null;
  var lastClickAt = 0;

  // ---- #arrasto-físico: o corpo não teleporta mais pra cima do cursor
  // a cada mousemove — ele persegue um alvo (dragTarget, mesma conta de
  // sempre: cursor + scroll - ponto onde foi pego) com atraso elástico
  // (dragStep, seu próprio laço de rAF via scheduleFrame, independente
  // do rAF principal de locomoção que já fica cancelado durante o
  // arrasto). Isso sozinho já dá: sensação de peso (segue com uma
  // "mola", não grudado), suaviza o jitter do touch (que não tinha
  // tratamento nenhum antes) e serve de base pra tudo mais abaixo —
  // balanço de pêndulo e squash/stretch são calculados em cima da
  // velocidade real do CORPO pós-atraso (dragPrev*), não da velocidade
  // crua do cursor. Espécies que flutuam livre (ghost/ufo/
  // fish-in-bubble) seguem mais devagar/molenga — não tem perna
  // nenhuma plantando no chão, então "peso" nelas é mais "boiar"
  // mesmo. ----
  var dragFloaty = species === "ghost" || species === "ufo" || species === "fish-in-bubble";
  var DRAG_FOLLOW_RATE = dragFloaty ? 5 : 10; // 1/constante-de-tempo em segundos — maior = alcança o cursor mais rápido
  var DRAG_MAX_TILT_DEG = dragFloaty ? 9 : 16;
  var DRAG_TILT_K = 0.016; // grau de inclinação por px/s de velocidade horizontal do corpo
  var DRAG_FACE_MIN_SPEED = 25; // px/s — abaixo disso não vira de lado (sem isso, tremedeira perto de v=0 fica piscando de lado)
  var DRAG_SPEED_NORM = 1500; // px/s pra chegar no esticão máximo
  var DRAG_MAX_STRETCH = dragFloaty ? 0.08 : 0.14;
  var dragTarget = { x: 0, y: 0 };
  var dragPrevX = 0;
  var dragPrevY = 0;
  var dragLastFrame = null;
  var dragRafId = null;

  function dragStep(ts) {
    if (getState() !== STATE.DRAGGING) {
      dragRafId = null;
      return;
    }
    if (dragLastFrame == null) dragLastFrame = ts;
    var dt = Math.min((ts - dragLastFrame) / 1000, 0.1);
    dragLastFrame = ts;
    var followT = dt > 0 ? 1 - Math.exp(-DRAG_FOLLOW_RATE * dt) : 1;
    pos.x += (dragTarget.x - pos.x) * followT;
    pos.y += (dragTarget.y - pos.y) * followT;
    // ---- #arrasto-físico: não dá mais pra arrastar o corpo pra fora
    // da viewport visível — antes só era corrigido depois de soltar
    // (física de arremesso); agora o próprio arrasto já para na borda,
    // mesmo que o cursor continue indo além dela (o alvo "estica" pra
    // lá, o corpo fica preso na borda, como se segurasse na ponta de
    // um elástico). ----
    var minX = window.scrollX + 2;
    var maxX = window.scrollX + window.innerWidth - size - 2;
    var minY = window.scrollY + 2;
    var maxY = window.scrollY + window.innerHeight - size - 2;
    if (maxX > minX) pos.x = clamp(pos.x, minX, maxX);
    if (maxY > minY) pos.y = clamp(pos.y, minY, maxY);
    applyPos();

    var vx = dt > 0 ? (pos.x - dragPrevX) / dt : 0;
    var vy = dt > 0 ? (pos.y - dragPrevY) / dt : 0;
    dragPrevX = pos.x;
    dragPrevY = pos.y;

    if (Math.abs(vx) > DRAG_FACE_MIN_SPEED) faceTowards(vx);

    // ---- #arrasto-físico: balanço de pêndulo (inclina pro lado
    // oposto ao da velocidade — "atrasado" em relação ao topo, que é
    // onde o cursor segura) + squash/stretch (estica no eixo que está
    // se movendo rápido, levemente achatado no outro) — tudo num único
    // transform em cima de .pm-torso, nunca de .pm-svg (esse já é
    // usado pelo flip de direção via CSS, e um style.transform inline
    // aqui o sobrescreveria por completo). ----
    var tiltDeg = clamp(-vx * DRAG_TILT_K, -DRAG_MAX_TILT_DEG, DRAG_MAX_TILT_DEG);
    var stretchX = clamp(Math.abs(vx) / DRAG_SPEED_NORM, 0, 1) * DRAG_MAX_STRETCH;
    var stretchY = clamp(Math.abs(vy) / DRAG_SPEED_NORM, 0, 1) * DRAG_MAX_STRETCH;
    var sx = 1 + stretchX - stretchY * 0.5;
    var sy = 1 + stretchY - stretchX * 0.5;
    speciesTorso.style.transform = "rotate(" + tiltDeg.toFixed(2) + "deg) scale(" + sx.toFixed(3) + "," + sy.toFixed(3) + ")";

    dragRafId = scheduleFrame(dragStep);
  }

  // ---- #arrasto-físico: setup comum a mousedown/touchstart — extraído
  // pra não duplicar a inicialização nova (dragTarget/dragPrev*/
  // dragStep) nos dois handlers, que já duplicavam entre si o resto do
  // começo do arrasto. ----
  function beginDrag(clientX, clientY) {
    cancelFrame(getRafId());
    clearPatrolTimer();
    clearSpeciesVisual();
    moved = false;
    pettingNow = false;
    dragStart = { x: clientX, y: clientY };
    moveHistory.length = 0;
    recordMoveSample(clientX, clientY);
    var rect = mascot.getBoundingClientRect();
    dragOffset.x = clientX - rect.left;
    dragOffset.y = clientY - rect.top;
    setState(STATE.DRAGGING);
    setClasses("pm-out pm-dragging");
    audio.sfxGrab();
    createDragGuide(clientX, clientY);
    // ---- #arrasto-físico: começa exatamente onde o corpo já está (o
    // offset acima garante erro zero no primeiro frame) — pivô de
    // rotação do torso muda pro topo (50% 0%) só durante o arrasto:
    // pendurado pelo topo (perto de onde o cursor pegou), balançando
    // por baixo, em vez do pivô padrão (50% 100%, pé fixo) que as
    // outras animações (tropeço, tontura, etc.) usam pro corpo com os
    // pés no chão. ----
    dragTarget.x = pos.x;
    dragTarget.y = pos.y;
    dragPrevX = pos.x;
    dragPrevY = pos.y;
    dragLastFrame = null;
    speciesTorso.style.transformOrigin = "50% 0%";
    cancelFrame(dragRafId);
    dragRafId = scheduleFrame(dragStep);
  }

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
    clearSpeciesVisual();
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

  // ---- #sem-menu-de-contexto: sem essa guarda, um clique direito no
  // mascote abria o menu nativo do navegador por cima da interação —
  // bloqueando-o aqui, o botão direito vira um atalho só dele (ver
  // #carinho-no-clique-direito abaixo) em vez de ficar inútil.
  mascot.addEventListener("contextmenu", function (e) {
    e.preventDefault();
  });

  // ---- reação de carinho em si, compartilhada entre segurar o
  // clique esquerdo sem mover (pressTimer abaixo) e o clique direito
  // instantâneo (#carinho-no-clique-direito) ----
  function playPetReaction() {
    // ---- #9: enquanto "de mal" (sulking), o carinho ainda CONTA pro
    // perdão (ver onPetted -> registerGentlePetForGrudge em mascot.js)
    // mas a reação na hora fica fria em vez de alegre, até perdoar de
    // vez — isSulking() já reflete o estado ATUALIZADO depois dessa
    // chamada, então um "último carinho que perdoa" já aparece feliz.
    if (onPetted) onPetted();
    if (isSulking()) {
      setMouth("neutral");
      bubble.queue(randomFrom(dict.sulkingReaction), 1600);
      audio.tone(260, 0.08, "sine", 0.05, 0);
      return;
    }
    setMouth("happy");
    bubble.queue(randomFrom(dict.petted), 1600);
    audio.tone(500, 0.08, "sine", 0.08, 0);
    // ---- #afeto: carinho conta como interação positiva ----
    if (affectionAdd) affectionAdd(2);
  }

  mascot.addEventListener("mousedown", function (e) {
    // ---- #carinho-no-clique-direito: botão direito não tinha
    // nenhuma ação própria — vira um atalho pro carinho instantâneo,
    // sem precisar segurar como no clique esquerdo. Mesma reação de
    // depois de qualquer interação que solta o bichinho (volta a
    // andar rumo ao alvo mais próximo), sem passar pelo fluxo de
    // arrasto (não faz sentido arrastar com o botão direito).
    if (e.button === 2) {
      if (getState() !== STATE.WALKING && getState() !== STATE.JUMPING) return;
      e.preventDefault();
      touchMouseActivity();
      if (isResting()) wakeFromResting();
      playPetReaction();
      resetPatrolCount();
      startJumpTo(pickNearestTarget());
      return;
    }
    if (e.button !== 0) return;
    // ---- #física-de-arremesso: ele nunca deveria ficar "intangível"
    // enquanto está voando, arrastando no chão ou tonto/desmaiado —
    // dá pra pegá-lo a qualquer momento do arremesso, cancelando a
    // física em andamento (sem o duplo-clique de modo foto nesse
    // caso: não faz sentido nesse meio-tempo). ----
    if (getState() === STATE.THROWN) {
      e.preventDefault();
      touchMouseActivity();
      // ---- #10: só é um "susto de verdade ao acordar" quando ele
      // ainda estava tonto/desmaiado DE FATO (não qualquer meio-
      // caminho genérico do arremesso, como voando ou deslizando) —
      // ver pm-fainted/pm-dizzy em mascot.js (playThrowImpactReaction).
      // Lido ANTES de cancelThrow()/setState(), que reconstroem o
      // className do zero (setClasses, dentro de beginDrag logo
      // abaixo) e removeriam essas classes de qualquer forma.
      var wasFaintedOrDizzy = mascot.classList.contains("pm-fainted") || mascot.classList.contains("pm-dizzy");
      cancelThrow();
      setState(STATE.WALKING);
      if (wasFaintedOrDizzy) {
        setMouth("surprised");
        audio.tone(900, 0.06, "square", 0.1, 0);
        bubble.show(randomFrom(dict.wokeStartled), 1800);
      }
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
    beginDrag(e.clientX, e.clientY);
    document.addEventListener("mousemove", onDragMove);
    document.addEventListener("mouseup", onDragEnd);
    // ---- #43: segurar sem mover (em vez de clicar rápido) é carinho,
    // não cutucada ----
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function () {
      if (!moved) {
        pettingNow = true;
        playPetReaction();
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
    recordMoveSample(e.clientX, e.clientY);
    updateDragGuide(e.clientX, e.clientY);
    // ---- #arrasto-físico: só atualiza o alvo — quem de fato move
    // pos/aplica no DOM e decide pra que lado virar é o dragStep (seu
    // próprio rAF), com atraso elástico em vez de grudar no cursor.
    dragTarget.x = e.clientX + window.scrollX - dragOffset.x;
    dragTarget.y = e.clientY + window.scrollY - dragOffset.y;
  }
  function onDragEnd() {
    document.removeEventListener("mousemove", onDragMove);
    document.removeEventListener("mouseup", onDragEnd);
    clearTimeout(pressTimer);
    removeDragGuide();
    bubble.hide();
    cancelFrame(dragRafId);
    dragRafId = null;
    speciesTorso.style.transform = "";
    speciesTorso.style.transformOrigin = "";
    if (!moved) {
      setState(STATE.WALKING);
      setClasses("pm-out pm-walking");
      if (pettingNow) {
        pettingNow = false;
      } else if (isSulking()) {
        // ---- #9: cutucada normal enquanto "de mal" não conta pra
        // nada (sem stats/afeto/conquista) — só mostra a frase fria.
        // Carinho de verdade continua funcionando normalmente (ver
        // playPetReaction), é o único jeito de ser perdoado.
        bubble.show(randomFrom(dict.sulkingReaction), 1600);
      } else {
        stats.pokes++;
        if (checkAchievements) checkAchievements();
        var annoyed = registerPoke();
        emit("poke", { annoyed: annoyed });
        if (species === "slime") slimeSplatImpact();
        if (species === "fish-in-bubble") bubbleSqueezeImpact();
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
          } else if (isWary()) {
            // ---- #43: "arisco" só troca a frase por uma mais
            // desconfiada — não bloqueia stats/afeto/conquista, só a
            // fala muda de tom até decair sozinho.
            phrase = randomFrom(dict.warySkittish);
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
      // ---- #21: solto (sem velocidade de arremesso) bem em cima de
      // outra instância — ver onSoftRelease em mascot.js ----
      if (onSoftRelease) onSoftRelease(pos.x, pos.y);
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
        // ---- #10: mesmo susto-de-verdade-ao-acordar do mousedown acima ----
        var wasFaintedOrDizzyTouch = mascot.classList.contains("pm-fainted") || mascot.classList.contains("pm-dizzy");
        cancelThrow();
        setState(STATE.WALKING);
        if (wasFaintedOrDizzyTouch) {
          setMouth("surprised");
          audio.tone(900, 0.06, "square", 0.1, 0);
          bubble.show(randomFrom(dict.wokeStartled), 1800);
        }
      } else if (getState() !== STATE.WALKING && getState() !== STATE.JUMPING) {
        return;
      } else {
        touchMouseActivity();
        if (isResting()) wakeFromResting();
      }
      beginDrag(touch.clientX, touch.clientY);
      document.addEventListener("touchmove", onTouchMove, { passive: false });
      document.addEventListener("touchend", onTouchEnd);
      clearTimeout(pressTimer);
      pressTimer = setTimeout(function () {
        if (!moved) {
          pettingNow = true;
          playPetReaction();
        }
      }, 450);
    },
    { passive: true }
  );
  function onTouchMove(e) {
    e.preventDefault();
    var touch = e.touches[0];
    onDragMove({ clientX: touch.clientX, clientY: touch.clientY });
  }
  function onTouchEnd() {
    document.removeEventListener("touchmove", onTouchMove);
    document.removeEventListener("touchend", onTouchEnd);
    onDragEnd();
  }

  function destroy() {
    clearTimeout(pressTimer);
    removeDragGuide();
    cancelFrame(dragRafId);
    // ---- se destruído em pleno arrasto, os listeners em document
    // (ligados em mousedown/touchstart) nunca seriam removidos pelo
    // onDragEnd/onTouchEnd normal — remove aqui pra não deixá-los
    // rodando pra sempre numa instância já morta. ----
    document.removeEventListener("mousemove", onDragMove);
    document.removeEventListener("mouseup", onDragEnd);
    document.removeEventListener("touchmove", onTouchMove);
    document.removeEventListener("touchend", onTouchEnd);
  }

  return {
    onDragMove: onDragMove,
    onDragEnd: onDragEnd,
    onTouchMove: onTouchMove,
    onTouchEnd: onTouchEnd,
    destroy: destroy,
  };
}
