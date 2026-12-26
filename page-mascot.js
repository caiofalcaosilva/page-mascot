/*
  page-mascot — um bichinho pixelado que mora atrás de um elemento
  qualquer da sua página (uma foto, uma logo, um botão — você escolhe),
  espia de tempos em tempos e, se clicado, sai pra passear pelas bordas
  dos elementos da página, até resolver voltar sozinho ou ser chamado
  de volta. Zero dependências, nenhum arquivo de áudio/imagem externo
  (o som é sintetizado na hora via Web Audio API) — só estes dois
  arquivos (.css + .js), sem build step.

  Uso mínimo:
    <link rel="stylesheet" href="page-mascot.css">
    <script src="page-mascot.js" defer></script>
    <img id="minha-foto" src="...">
    <script>
      PageMascot.init({ trigger: "#minha-foto" });
    </script>

  Ou, sem nenhuma linha de JS extra, marque o elemento direto no HTML:
    <img src="..." data-page-mascot>

  Veja o README.md para a lista completa de opções.
*/
(function (global) {
  "use strict";

  // ---------------------------------------------------------------------
  // Textos padrão por idioma (pt/en/es). "lang" escolhe o conjunto;
  // pokePhrases/dragPhrases/goodbyeMessage continuam podendo ser
  // sobrescritos individualmente via opções.
  // ---------------------------------------------------------------------
  var I18N = {
    pt: {
      goodbye: "Até mais!",
      greet: "Oi!",
      morning: "Bom dia!",
      afternoon: "Boa tarde!",
      evening: "Boa noite!",
      longAway: "Quanto tempo!",
      poke: [
        "Ei, o que você está fazendo?",
        "Pare com isso, cara.",
        "Ai! Isso coça.",
        "De novo não...",
        "Vou fingir que não senti isso.",
        "Para de cutucar!",
        "Tá rindo de quê?",
        "Eu tenho sentimentos, sabia?",
        "Clica mais uma vez, eu desafio.",
        "Hmpf.",
        "Isso não tem graça.",
        "Vou contar até três...",
        "Para, sério.",
        "Eu também sei pular, viu?",
        "Vou ter que chamar Caio aqui pra você parar com isso?",
      ],
      drag: [
        "Me solta!",
        "Põe eu no chão!",
        "Isso não é legal.",
        "Solta, solta, solta!",
        "Eu não sou brinquedo!",
        "Cadê meu advogado?",
        "Você vai se arrepender disso.",
        "SOLTA EU AGORA.",
        "Isso é sequestro.",
        "Eu mordo, viu?",
      ],
    },
    en: {
      goodbye: "See ya!",
      greet: "Hey!",
      morning: "Good morning!",
      afternoon: "Good afternoon!",
      evening: "Good evening!",
      longAway: "Long time no see!",
      poke: [
        "Hey, what are you doing?",
        "Cut it out.",
        "Ow! That tickles.",
        "Not again...",
        "I'll pretend I didn't feel that.",
        "Stop poking me!",
        "What are you laughing at?",
        "I have feelings, you know?",
        "Poke me again, I dare you.",
        "Hmpf.",
        "That's not funny.",
        "I'm counting to three...",
        "Stop it, seriously.",
        "I can jump too, you know.",
        "Should I call Caio over here to make you stop?",
      ],
      drag: [
        "Let me go!",
        "Put me down!",
        "This isn't cool.",
        "Let go, let go, let go!",
        "I'm not a toy!",
        "Where's my lawyer?",
        "You're gonna regret this.",
        "LET GO OF ME NOW.",
        "This is kidnapping.",
        "I bite, you know.",
      ],
    },
    es: {
      goodbye: "¡Hasta luego!",
      greet: "¡Hola!",
      morning: "¡Buenos días!",
      afternoon: "¡Buenas tardes!",
      evening: "¡Buenas noches!",
      longAway: "¡Cuánto tiempo!",
      poke: [
        "Oye, ¿qué estás haciendo?",
        "Para con eso.",
        "¡Ay! Eso hace cosquillas.",
        "Otra vez no...",
        "Voy a fingir que no sentí eso.",
        "¡Deja de molestarme!",
        "¿De qué te ríes?",
        "Tengo sentimientos, ¿sabías?",
        "Hazlo otra vez, te reto.",
        "Hmpf.",
        "Eso no tiene gracia.",
        "Voy a contar hasta tres...",
        "Para, en serio.",
        "Yo también sé saltar, ¿eh?",
        "¿Tengo que llamar a Caio para que pares?",
      ],
      drag: [
        "¡Suéltame!",
        "¡Bájame!",
        "Esto no es nada lindo.",
        "¡Suelta, suelta, suelta!",
        "¡No soy un juguete!",
        "¿Dónde está mi abogado?",
        "Te vas a arrepentir de esto.",
        "SUÉLTAME AHORA.",
        "Esto es un secuestro.",
        "Yo muerdo, ¿eh?",
      ],
    },
  };

  // ---------------------------------------------------------------------
  // Aparência do bichinho — um único desenho (sem sistema de skins).
  // ---------------------------------------------------------------------
  var MASCOT_SVG =
    '<svg class="pm-svg" viewBox="0 0 400 400">' +
    '<g class="pm-torso">' +
    '<rect class="pm-px" x="70" y="90" width="260" height="62"/>' +
    '<rect class="pm-px pm-arm-left" x="10" y="152" width="60" height="63"/>' +
    '<rect class="pm-px" x="70" y="152" width="260" height="63"/>' +
    '<rect class="pm-px pm-arm-right" x="330" y="152" width="60" height="63"/>' +
    '<rect class="pm-px" x="70" y="215" width="260" height="61"/>' +
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="96" y="104" width="44" height="12"/>' +
    '<rect class="pm-eyebrow pm-eyebrow-right" x="260" y="104" width="44" height="12"/>' +
    "</g>" +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="108" y="120" width="32" height="32"/>' +
    '<rect class="pm-eye" x="260" y="120" width="32" height="32"/>' +
    "</g>" +
    '<rect class="pm-mouth" x="172" y="156" width="56" height="12"/>' +
    "</g>" +
    '<g class="pm-leg-left">' +
    '<rect class="pm-px" x="70" y="276" width="35" height="69"/>' +
    '<rect class="pm-px" x="135" y="276" width="35" height="69"/>' +
    "</g>" +
    '<g class="pm-leg-right">' +
    '<rect class="pm-px" x="230" y="276" width="35" height="69"/>' +
    '<rect class="pm-px" x="295" y="276" width="35" height="69"/>' +
    "</g>" +
    "</svg>";

  function resolveEl(x) {
    if (!x) return null;
    if (typeof x === "string") return document.querySelector(x);
    if (x && x.nodeType === 1) return x;
    return null;
  }

  // Envolve o elemento marcado num wrapper nosso (position:relative +
  // isolation:isolate), pra: (1) o bichinho ter uma âncora de
  // posicionamento mesmo que o elemento original seja estático; (2) um
  // possível overflow:hidden no elemento original não cortar a espiada;
  // (3) o z-index negativo do estado escondido não vazar pra fora desse
  // elemento. O elemento original continua exatamente onde estava, só
  // ganha um pai novo — nenhum estilo dele é tocado além do cursor.
  function wrapAnchor(el) {
    var cs = getComputedStyle(el);
    var wrapperEl = document.createElement(/^(inline|none)/.test(cs.display) ? "span" : "div");
    wrapperEl.className = "pm-anchor";
    wrapperEl.style.display = /^(block|flex|grid|table|list-item)/.test(cs.display) ? "block" : "inline-block";
    el.parentNode.insertBefore(wrapperEl, el);
    wrapperEl.appendChild(el);
    return wrapperEl;
  }

  function elVisible(el) {
    var r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
  }

  // Registro global de instâncias ativas, usado só pra feature #6:
  // bichinhos de páginas/âncoras diferentes se "notarem" quando perto.
  var REGISTRY = (global.__pageMascotRegistry = global.__pageMascotRegistry || []);

  function createMascot(triggers, opts) {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return {
        emerge: function () {},
        hide: function () {},
        destroy: function () {},
        getStats: function () {
          return { pokes: 0, drags: 0, emerges: 0 };
        },
        setMuted: function () {
          return true;
        },
        isMuted: function () {
          return true;
        },
      };
    }

    var size = opts.size || 44;
    var color = opts.color || "#f15b45";
    var eyeColor = opts.eyeColor;
    var bubbleBg = opts.bubbleBg;
    var bubbleFg = opts.bubbleFg;
    var landingSelectors = opts.landingSelectors || "a, button, [data-pm-landing]";
    var musicNotes = opts.musicNotes || [392, 523, 659, 523, 392, 523, 659, 784, 698, 659, 523, 392, 659, 523, 392, 330];
    var lang = I18N[opts.lang] ? opts.lang : "pt";
    var dict = I18N[lang];
    var goodbyeMessage = opts.goodbyeMessage || dict.goodbye;
    var pokePhrases = opts.pokePhrases || dict.poke;
    var dragPhrases = opts.dragPhrases || dict.drag;
    var strongPokePhrase = pokePhrases[pokePhrases.length - 1];
    var playful = opts.playful !== false;
    var debugEnabled = !!opts.debug;
    var rememberSeen = opts.rememberSeen !== false;
    var storageKeySuffix = opts.storageKey || "default";

    // ---- âncora(s): o(s) elemento(s) marcado(s) como gatilho ----
    var anchors = triggers.map(function (el) {
      var wrapperEl = wrapAnchor(el);
      var originalCursor = el.style.cursor;
      el.style.cursor = "pointer";
      return { triggerEl: el, wrapper: wrapperEl, originalCursor: originalCursor };
    });
    function activeAnchor() {
      for (var i = 0; i < anchors.length; i++) {
        if (elVisible(anchors[i].wrapper)) return anchors[i];
      }
      return anchors[0];
    }
    function isOwnElement(elC) {
      for (var i = 0; i < anchors.length; i++) {
        if (elC === anchors[i].triggerEl || anchors[i].wrapper.contains(elC)) return true;
      }
      return false;
    }

    var mascot = document.createElement("div");
    mascot.className = "pm-mascot pm-hidden";
    mascot.setAttribute("aria-hidden", "true");
    mascot.style.setProperty("--pm-size", size + "px");
    mascot.innerHTML = '<div class="pm-bubble"></div><div class="pm-costume"></div>' + MASCOT_SVG;
    mascot.style.setProperty("--pm-color", color);
    if (eyeColor) mascot.style.setProperty("--pm-eye-color", eyeColor);
    if (bubbleBg) mascot.style.setProperty("--pm-bubble-bg", bubbleBg);
    if (bubbleFg) mascot.style.setProperty("--pm-bubble-fg", bubbleFg);
    anchors[0].wrapper.appendChild(mascot);

    var bubbleEl = mascot.querySelector(".pm-bubble");
    var mascotSvg = mascot.querySelector(".pm-svg");
    var eyesGroup = mascot.querySelector(".pm-eyes");

    // ---- #12: fantasia sazonal ----
    function applyCostume() {
      mascot.classList.remove("pm-costume-party", "pm-costume-winter");
      var mode = opts.costume || "auto";
      if (mode === "none") return;
      if (mode === "party" || mode === "winter") {
        mascot.classList.add("pm-costume-" + mode);
        return;
      }
      var now = new Date();
      var mm = String(now.getMonth() + 1);
      if (mm.length < 2) mm = "0" + mm;
      var dd = String(now.getDate());
      if (dd.length < 2) dd = "0" + dd;
      if (opts.birthday && opts.birthday === mm + "-" + dd) {
        mascot.classList.add("pm-costume-party");
        return;
      }
      var month = now.getMonth() + 1;
      var day = now.getDate();
      if ((month === 12 && day >= 15) || (month === 1 && day <= 5)) {
        mascot.classList.add("pm-costume-winter");
      }
    }
    applyCostume();

    var STATE = {
      HIDDEN: "hidden",
      PEEKING: "peeking",
      LAUNCHING: "launching",
      WALKING: "walking",
      JUMPING: "jumping",
      FALLING: "falling",
      DRAGGING: "dragging",
      RETURNING: "returning",
    };
    var state = STATE.HIDDEN;
    var resting = false;
    var mirrorActive = false;

    // Distância, na altura da própria caixa do bichinho, do topo até a
    // linha dos pés no desenho — usada pra alinhar os pés com a borda
    // que ele está "pisando". Escala com o tamanho configurado.
    var FEET_OFFSET = 38 * (size / 44);
    var SPEED = 105; // px/s andando pela borda
    var JUMP_SPEED = 420; // px/s equivalente, pro pulo entre elementos

    var pos = { x: 0, y: 0 };
    var target = { x: 0, y: 0 };
    var edge = { y: 0, minX: 0, maxX: 0 };
    var patrolCount = 0;
    var patrolLimit = 2;
    var lastHiddenAt = 0;
    var lastMouseMove = 0;
    var stats = { pokes: 0, drags: 0, emerges: 0 };

    var peekTimer = null;
    var peekLookTimers = [];
    var patrolTimer = null;
    var bubbleTimer = null;
    var armWaveTimer = null;
    var homesickTimer = null;
    var mirrorTimer = null;
    var annoyedTimer = null;
    var footstepTimer = null;
    var restingWatchdog = null;
    var greetCheckTimer = null;
    var greetCooldownUntil = 0;

    var rafId = null;
    var lastFrame = null;
    var jumpFrom = { x: 0, y: 0 };
    var jumpStart = 0;
    var jumpDuration = 450;
    var jumpArriveCallback = null;
    var returnFrom = { x: 0, y: 0 };
    var returnStart = 0;
    var returnDuration = 850;

    var dragOffset = { x: 0, y: 0 };
    var dragStart = null;
    var moved = false;

    var idleLookActive = false;
    var idleLookTimer = null;
    var idleCheckInterval = null;

    function randomFrom(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    }
    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }
    function lerp(a, b, t) {
      return a + (b - a) * t;
    }
    function clampX(x) {
      return clamp(x, 10, window.innerWidth - 10 - size);
    }

    // Classes que representam um estado independente da máquina de
    // estados principal (humor, fantasia) e por isso não podem ser
    // perdidas quando uma transição de estado (andar/pular/etc.) chama
    // setClasses() — do contrário, por exemplo, o "pm-annoyed" de um
    // cutucão desaparecia no mesmo instante em que o pulo de reação
    // começava, porque esse pulo também chama setClasses().
    var STICKY_CLASSES = [
      "pm-annoyed",
      "pm-mood-happy",
      "pm-mood-sad",
      "pm-mood-surprised",
      "pm-costume-party",
      "pm-costume-winter",
    ];
    function setClasses(extra) {
      var sticky = STICKY_CLASSES.filter(function (c) {
        return mascot.classList.contains(c);
      });
      mascot.className = "pm-mascot" + (extra ? " " + extra : "") + (sticky.length ? " " + sticky.join(" ") : "");
    }

    // ---- #18: eventos customizados, pra quem quiser plugar analytics
    // ou reações próprias sem mexer no core ----
    function emit(name, detail) {
      var ev;
      try {
        ev = new CustomEvent("pagemascot:" + name, { detail: detail || {}, bubbles: true });
      } catch (e) {
        return;
      }
      activeAnchor().triggerEl.dispatchEvent(ev);
    }

    // ---- #28/#29: textos ----
    function t(key) {
      return dict[key];
    }

    // ---- #26: lembrar visitas anteriores (menos intrusivo com o tempo) ----
    var STORAGE_KEY = "page-mascot:seen:" + storageKeySuffix;
    var MUTE_KEY = "page-mascot:muted:" + storageKeySuffix;
    var hasSeenBefore = false;
    try {
      if (rememberSeen && window.localStorage) {
        hasSeenBefore = !!localStorage.getItem(STORAGE_KEY);
        localStorage.setItem(STORAGE_KEY, String(Date.now()));
      }
    } catch (e) {
      /* localStorage indisponível (modo privado etc.) — segue sem persistir */
    }
    var PEEK_INTERVAL = hasSeenBefore ? 12000 : 5000;

    // ---- #13: volume e mudo persistente ----
    var muted = opts.sound === false;
    if (!muted) {
      try {
        if (window.localStorage && localStorage.getItem(MUTE_KEY) === "1") muted = true;
      } catch (e) {
        /* ignora */
      }
    }
    var musicEnabled = opts.music !== false;
    var volume = typeof opts.volume === "number" ? clamp(opts.volume, 0, 1) : 1;

    // ---- áudio: tudo sintetizado na hora (osciladores 8-bit), sem
    // nenhum arquivo de música/som de terceiros. Só inicializa no
    // primeiro clique (gesto do usuário), por causa da autoplay policy
    // dos navegadores. ----
    var audioCtx = null;
    var musicPlaying = false;
    var musicTimer = null;
    var MUSIC_NOTE_DUR = 0.16;

    function ensureAudio() {
      if (muted) return null;
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    }
    function tone(freq, dur, type, vol, when) {
      var ctx = ensureAudio();
      if (!ctx) return;
      var t0 = ctx.currentTime + (when || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || "square";
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime((vol || 0.15) * volume, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }
    function sweep(from, to, dur, vol) {
      var ctx = ensureAudio();
      if (!ctx) return;
      var t0 = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(from, t0);
      osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      gain.gain.setValueAtTime((vol || 0.16) * volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.02);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
    }
    function sfxEmerge() {
      tone(220, 0.09, "square", 0.14, 0);
      tone(440, 0.09, "square", 0.14, 0.09);
      tone(660, 0.14, "square", 0.14, 0.18);
    }
    function sfxJump() {
      sweep(320, 760, 0.12, 0.15);
    }
    function sfxLand() {
      tone(130, 0.08, "square", 0.12, 0);
    }
    function sfxGrab() {
      tone(190, 0.06, "square", 0.13, 0);
      tone(150, 0.08, "square", 0.11, 0.05);
    }
    function sfxPipe() {
      sweep(520, 90, 0.42, 0.17);
    }
    function sfxSuck(durationSeconds) {
      sweep(240, 980, durationSeconds, 0.15);
    }
    function sfxBubble() {
      tone(900, 0.04, "square", 0.07, 0);
    }
    function sfxStep() {
      tone(100 + Math.random() * 24, 0.03, "square", 0.045, 0);
    }
    function scheduleMusic() {
      if (!musicPlaying) return;
      var ctx = ensureAudio();
      if (!ctx) return;
      for (var i = 0; i < musicNotes.length; i++) {
        tone(musicNotes[i], MUSIC_NOTE_DUR * 0.85, "triangle", 0.05, i * MUSIC_NOTE_DUR);
      }
      musicTimer = setTimeout(scheduleMusic, musicNotes.length * MUSIC_NOTE_DUR * 1000);
    }
    function startMusic() {
      if (!musicEnabled || musicPlaying) return;
      ensureAudio();
      musicPlaying = true;
      scheduleMusic();
    }
    function stopMusic() {
      musicPlaying = false;
      clearTimeout(musicTimer);
    }
    // ---- #15: passinhos, só enquanto andando de verdade ----
    footstepTimer = setInterval(function () {
      if (mascot.classList.contains("pm-walking") && !resting) sfxStep();
    }, 300);

    function rectPage(el) {
      var r = el.getBoundingClientRect();
      return {
        left: r.left + window.scrollX,
        top: r.top + window.scrollY,
        right: r.right + window.scrollX,
        bottom: r.bottom + window.scrollY,
        width: r.width,
        height: r.height,
      };
    }

    function homeSpot() {
      var r = rectPage(activeAnchor().wrapper);
      return { x: r.left + r.width / 2 - size / 2, y: r.top - 8 };
    }

    function applyPos() {
      mascot.style.left = pos.x + "px";
      mascot.style.top = pos.y + "px";
    }

    function faceTowards(dx) {
      if (dx < -1) mascot.classList.add("pm-facing-left");
      else if (dx > 1) mascot.classList.remove("pm-facing-left");
    }

    // ---- balão de fala ----
    function showBubble(text, autoHideMs) {
      bubbleEl.textContent = text;
      bubbleEl.classList.add("pm-visible");
      sfxBubble();
      clearTimeout(bubbleTimer);
      if (autoHideMs) {
        bubbleTimer = setTimeout(function () {
          bubbleEl.classList.remove("pm-visible");
        }, autoHideMs);
      }
    }
    function hideBubble() {
      clearTimeout(bubbleTimer);
      bubbleEl.classList.remove("pm-visible");
    }

    // ---- #11: expressões (boca) ----
    function setMouth(mood) {
      mascot.classList.remove("pm-mood-happy", "pm-mood-sad", "pm-mood-surprised");
      if (mood && mood !== "neutral") mascot.classList.add("pm-mood-" + mood);
    }

    // ---- #2: fica "de saco cheio" se cutucado demais, rápido demais ----
    var pokeTimestamps = [];
    function registerPoke() {
      var now = performance.now();
      pokeTimestamps.push(now);
      pokeTimestamps = pokeTimestamps.filter(function (ts) {
        return now - ts < 8000;
      });
      if (pokeTimestamps.length >= 3) {
        mascot.classList.add("pm-annoyed");
        setMouth("sad");
        clearTimeout(annoyedTimer);
        annoyedTimer = setTimeout(function () {
          mascot.classList.remove("pm-annoyed");
          setMouth("neutral");
        }, 4000);
        return true;
      }
      setMouth("surprised");
      setTimeout(function () {
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      }, 500);
      return false;
    }

    // ---- partículas da explosão de saída ----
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

    // ---- espiada periódica + olhar, enquanto escondido ----
    function clearPeekLookTimers() {
      for (var i = 0; i < peekLookTimers.length; i++) clearTimeout(peekLookTimers[i]);
      peekLookTimers = [];
    }
    function startPeekLook() {
      clearPeekLookTimers();
      eyesGroup.style.transition = "transform 0.25s ease-out";
      peekLookTimers.push(
        setTimeout(function () {
          eyesGroup.style.transform = "translateX(-30px)";
        }, 380)
      );
      peekLookTimers.push(
        setTimeout(function () {
          eyesGroup.style.transform = "translateX(0)";
        }, 1150)
      );
      peekLookTimers.push(
        setTimeout(function () {
          eyesGroup.style.transform = "translateX(30px)";
        }, 1550)
      );
      peekLookTimers.push(
        setTimeout(function () {
          eyesGroup.style.transform = "translateX(0)";
        }, 2150)
      );
    }
    function schedulePeek() {
      clearTimeout(peekTimer);
      peekTimer = setTimeout(function () {
        if (state !== STATE.HIDDEN) return;
        state = STATE.PEEKING;
        setClasses("pm-hidden pm-peeking");
        startPeekLook();
        mascot.addEventListener("animationend", endPeek);
      }, PEEK_INTERVAL);
    }
    function endPeek() {
      mascot.removeEventListener("animationend", endPeek);
      if (state !== STATE.PEEKING) return;
      state = STATE.HIDDEN;
      setClasses("pm-hidden");
      schedulePeek();
    }

    // ---- acompanhar o mouse com os olhos, só enquanto ele se move;
    // parado, olha sozinho pra onde quiser (#2 já cobre humor, aqui é
    // só o rastreamento normal) ----
    function eyeTrackEligible() {
      return (state === STATE.WALKING || state === STATE.JUMPING || state === STATE.DRAGGING) && !resting;
    }
    function onEyeTrackMouseMove(e) {
      lastMouseMove = performance.now();
      if (resting) wakeFromResting();
      if (idleLookActive) stopIdleLook();
      if (!eyeTrackEligible()) return;
      var r = mascot.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      // translateX/Y aqui rodam dentro do <svg> (viewBox 400x400 exibido
      // em ~44px), então "1px" de transform vale só ~0.11px reais — os
      // números precisam ser bem maiores que o efeito final que se quer
      // na tela, e o teto é a margem até os olhos saírem do bloco da
      // cabeça (~38 unidades de cada lado).
      var ex = clamp((e.clientX - cx) * 0.25, -30, 30);
      var ey = clamp((e.clientY - cy) * 0.25, -18, 18);
      eyesGroup.style.transition = "none";
      eyesGroup.style.transform = "translate(" + ex + "px," + ey + "px)";
      // ---- #9: modo espelho — além dos olhos, o corpo todo acompanha
      // um pouco o mouse por uns segundos, de vez em quando ----
      if (mirrorActive && state === STATE.WALKING) {
        var mx = clamp((e.clientX - window.innerWidth / 2) * 0.01, -5, 5);
        mascotSvg.style.transform = "translateX(" + mx + "px)";
      }
    }
    document.addEventListener("mousemove", onEyeTrackMouseMove);

    // ---- mouse parado: olha sozinho pra onde quiser, de vez em quando ----
    function startIdleLook() {
      idleLookActive = true;
      idleLookStep();
    }
    function stopIdleLook() {
      idleLookActive = false;
      clearTimeout(idleLookTimer);
    }
    function idleLookStep() {
      if (!idleLookActive) return;
      var ex = (Math.random() * 2 - 1) * 30;
      var ey = (Math.random() * 2 - 1) * 14;
      eyesGroup.style.transition = "transform 0.3s ease-in-out";
      eyesGroup.style.transform = "translate(" + ex + "px," + ey + "px)";
      idleLookTimer = setTimeout(idleLookStep, 900 + Math.random() * 1400);
    }
    idleCheckInterval = setInterval(function () {
      if (!eyeTrackEligible()) {
        if (idleLookActive) stopIdleLook();
        return;
      }
      if (!idleLookActive && performance.now() - lastMouseMove > 700) startIdleLook();
    }, 400);

    // ---- #4: dorme se ficar muito tempo sem nenhuma interação ----
    function enterResting() {
      if (resting || state !== STATE.WALKING) return;
      resting = true;
      cancelAnimationFrame(rafId);
      clearTimeout(patrolTimer);
      mascot.classList.add("pm-resting");
      eyesGroup.style.transition = "none";
      eyesGroup.style.transform = "scaleY(0.12)";
      emit("sleep", {});
    }
    function wakeFromResting() {
      if (!resting) return;
      resting = false;
      mascot.classList.remove("pm-resting");
      eyesGroup.style.transform = "";
      if (state === STATE.WALKING) {
        target = pickWaypointInEdge();
        mascot.classList.add("pm-walking");
        startLoop();
      }
      emit("wake", {});
    }
    restingWatchdog = setInterval(function () {
      if (state === STATE.WALKING && !resting && performance.now() - lastMouseMove > 45000) {
        enterResting();
      }
    }, 2000);

    // ---- #5: reage (se assusta) quando algo fora dele é clicado ----
    function startle() {
      if (resting) wakeFromResting();
      setMouth("surprised");
      mascot.classList.add("pm-startled");
      setTimeout(function () {
        mascot.classList.remove("pm-startled");
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      }, 260);
      emit("startle", {});
    }
    function onDocumentClick(e) {
      lastMouseMove = performance.now();
      if (state !== STATE.WALKING && state !== STATE.JUMPING) return;
      if (mascot.contains(e.target) || isOwnElement(e.target)) return;
      if (Math.random() < 0.15) startle();
    }
    document.addEventListener("click", onDocumentClick);

    // ---- sair da âncora: estouro + partículas, depois pulo pro 1º poleiro ----
    function emerge() {
      clearTimeout(peekTimer);
      clearPeekLookTimers();
      mascot.removeEventListener("animationend", endPeek);
      var anchor = activeAnchor();
      var r = rectPage(anchor.wrapper);
      // Acima da borda de cima da âncora (não em cima dela, nem na
      // linha da borda) — senão o pulo de saída e as partículas acabam
      // acontecendo "dentro" dela em vez de por cima.
      var spot = { x: r.left + r.width / 2 - size / 2, y: r.top - size - 10 };
      // Enquanto dentro de .pm-anchor (position:relative), left/top
      // seriam relativos a ela, não à página — precisa sair pra ser
      // filho direto do body antes de usar coordenadas de página.
      document.body.appendChild(mascot);
      pos.x = spot.x;
      pos.y = spot.y;
      mascot.style.bottom = "auto";
      mascot.style.marginLeft = "0";
      applyPos();
      spawnParticles(r.left + r.width / 2, r.top - 4);
      sfxEmerge();
      startMusic();
      stats.emerges++;
      setMouth("happy");
      // ---- #29: saudação contextual (hora do dia / "quanto tempo") ----
      if (Math.random() < 0.5) {
        var msg;
        if (lastHiddenAt > 0 && performance.now() - lastHiddenAt > 120000) {
          msg = t("longAway");
        } else {
          var hour = new Date().getHours();
          msg = hour < 12 ? t("morning") : hour < 18 ? t("afternoon") : t("evening");
        }
        showBubble(msg, 1600);
      }
      emit("emerge", {});
      state = STATE.LAUNCHING;
      setClasses("pm-out pm-launching");
      mascot.addEventListener("animationend", onLaunchEnd);
    }
    function onLaunchEnd() {
      mascot.removeEventListener("animationend", onLaunchEnd);
      if (state !== STATE.LAUNCHING) return;
      setMouth("neutral");
      patrolCount = 0;
      patrolLimit = 2 + Math.floor(Math.random() * 3);
      startJumpTo(pickJumpTarget());
      scheduleArmWave();
      scheduleHomesickCheck();
      scheduleMirrorMoment();
    }

    // ---- escolher elementos e pontos nas bordas deles ----
    function candidates() {
      var all = document.querySelectorAll(landingSelectors);
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var list = [];
      for (var i = 0; i < all.length; i++) {
        var elC = all[i];
        if (isOwnElement(elC)) continue;
        var r = elC.getBoundingClientRect();
        if (r.width > 20 && r.top < vh && r.bottom > 0 && r.left < vw && r.right > 0) {
          list.push(elC);
        }
      }
      return list;
    }
    function pickWaypointInEdge() {
      var span = Math.max(1, edge.maxX - edge.minX);
      return { x: clampX(edge.minX + Math.random() * span), y: edge.y };
    }
    function pickJumpTarget() {
      var els = candidates();
      var r = els.length ? rectPage(els[Math.floor(Math.random() * els.length)]) : null;
      if (!r) {
        var vw = window.innerWidth;
        edge = { y: pos.y, minX: clampX(vw * 0.2), maxX: clampX(vw * 0.8) };
      } else {
        var useBottom = Math.random() < 0.4;
        var y = useBottom ? r.bottom - FEET_OFFSET : r.top - FEET_OFFSET;
        edge = { y: y, minX: r.left + 4, maxX: Math.max(r.left + 8, r.right - 4) };
      }
      return pickWaypointInEdge();
    }
    // Igual pickJumpTarget, mas escolhe o elemento mais perto da posição
    // atual em vez de um aleatório — usado quando soltar o arrasto (ir
    // pro ponto mais próximo de onde foi largado) e na correção de
    // scroll (voltar pra área visível mais próxima, não qualquer uma).
    function pickNearestTarget() {
      var els = candidates();
      if (!els.length) {
        edge = { y: pos.y, minX: clampX(pos.x - 180), maxX: clampX(pos.x + 180) };
        return pickWaypointInEdge();
      }
      var best = null;
      var bestDist = Infinity;
      for (var i = 0; i < els.length; i++) {
        var r = rectPage(els[i]);
        var cx = r.left + r.width / 2;
        var cy = r.top - FEET_OFFSET;
        var d = Math.hypot(cx - pos.x, cy - pos.y);
        if (d < bestDist) {
          bestDist = d;
          best = r;
        }
      }
      edge = { y: best.top - FEET_OFFSET, minX: best.left + 4, maxX: Math.max(best.left + 8, best.right - 4) };
      return pickWaypointInEdge();
    }

    // ---- #19: overlay de depuração (mostra a borda em uso e o estado) ----
    var debugEdgeEl = null;
    var debugLabelEl = null;
    if (debugEnabled) {
      debugEdgeEl = document.createElement("div");
      debugEdgeEl.style.cssText =
        "position:absolute;height:2px;background:#ff2d78;pointer-events:none;z-index:999997;";
      debugLabelEl = document.createElement("div");
      debugLabelEl.style.cssText =
        "position:absolute;font:11px monospace;background:#000;color:#0f8;padding:2px 4px;" +
        "pointer-events:none;z-index:999997;white-space:nowrap;";
      document.body.appendChild(debugEdgeEl);
      document.body.appendChild(debugLabelEl);
    }
    function updateDebug() {
      if (!debugEnabled) return;
      debugEdgeEl.style.left = edge.minX + "px";
      debugEdgeEl.style.top = edge.y + "px";
      debugEdgeEl.style.width = Math.max(0, edge.maxX - edge.minX) + "px";
      debugLabelEl.style.left = pos.x + "px";
      debugLabelEl.style.top = pos.y - 16 + "px";
      debugLabelEl.textContent = "state:" + state + " skin:" + skin;
    }

    // ---- andar pela borda atual (linear, velocidade constante) ----
    function startLoop() {
      lastFrame = null;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(walkStep);
    }
    function walkStep(ts) {
      if (state !== STATE.WALKING || resting) return;
      if (lastFrame == null) lastFrame = ts;
      var dt = Math.min((ts - lastFrame) / 1000, 0.1);
      lastFrame = ts;

      var dx = target.x - pos.x;
      var dist = Math.abs(dx);

      if (dist < 3) {
        mascot.classList.remove("pm-walking");
        patrolTimer = setTimeout(function () {
          if (state !== STATE.WALKING || resting) return;
          patrolCount++;
          if (patrolCount >= patrolLimit) {
            patrolCount = 0;
            patrolLimit = 2 + Math.floor(Math.random() * 3);
            startJumpTo(pickJumpTarget());
          } else {
            target = pickWaypointInEdge();
            mascot.classList.add("pm-walking");
            startLoop();
          }
        }, 500 + Math.random() * 1400);
        return;
      }

      faceTowards(dx);
      pos.x += (dx / dist) * SPEED * dt;
      pos.y = edge.y;
      applyPos();
      updateDebug();
      rafId = requestAnimationFrame(walkStep);
    }

    // ---- pular de uma borda pra outra (arco de verdade, não reta) ----
    // onArrive opcional: se passado, substitui o "retoma a patrulha"
    // padrão ao pousar (usado só pra ida voluntária até a âncora).
    function startJumpTo(dest, onArrive) {
      cancelAnimationFrame(rafId);
      clearTimeout(patrolTimer);
      jumpFrom.x = pos.x;
      jumpFrom.y = pos.y;
      target = dest;
      jumpArriveCallback = onArrive || null;
      var dist = Math.hypot(target.x - jumpFrom.x, target.y - jumpFrom.y);
      jumpDuration = clamp(dist / JUMP_SPEED, 0.28, 0.9) * 1000;
      jumpStart = performance.now();
      faceTowards(target.x - jumpFrom.x);
      state = STATE.JUMPING;
      setClasses("pm-out pm-jumping");
      sfxJump();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(jumpStep);
    }
    function jumpStep(ts) {
      if (state !== STATE.JUMPING) return;
      var tt = clamp((ts - jumpStart) / jumpDuration, 0, 1);
      var arc = 46 * Math.sin(tt * Math.PI);
      pos.x = lerp(jumpFrom.x, target.x, tt);
      pos.y = lerp(jumpFrom.y, target.y, tt) - arc;
      applyPos();
      updateDebug();
      if (tt >= 1) {
        sfxLand();
        if (jumpArriveCallback) {
          var cb = jumpArriveCallback;
          jumpArriveCallback = null;
          state = STATE.WALKING;
          setClasses("pm-out");
          cb();
          return;
        }
        state = STATE.WALKING;
        setClasses("pm-out pm-walking");
        target = pickWaypointInEdge();
        startLoop();
        return;
      }
      rafId = requestAnimationFrame(jumpStep);
    }

    // ---- cair girando até a área visível, quando o scroll o deixa acima ----
    function startFallTo(dest) {
      cancelAnimationFrame(rafId);
      clearTimeout(patrolTimer);
      jumpFrom.x = pos.x;
      jumpFrom.y = pos.y;
      target = dest;
      var dist = Math.hypot(target.x - jumpFrom.x, target.y - jumpFrom.y);
      jumpDuration = clamp(dist / 520, 0.3, 1) * 1000;
      jumpStart = performance.now();
      state = STATE.FALLING;
      setClasses("pm-out pm-falling");
      rafId = requestAnimationFrame(fallStep);
    }
    function fallStep(ts) {
      if (state !== STATE.FALLING) return;
      var tt = clamp((ts - jumpStart) / jumpDuration, 0, 1);
      pos.x = lerp(jumpFrom.x, target.x, tt);
      pos.y = lerp(jumpFrom.y, target.y, tt * tt);
      applyPos();
      mascotSvg.style.transform = "rotate(" + tt * 720 + "deg)";
      if (tt >= 1) {
        mascotSvg.style.transform = "";
        sfxLand();
        state = STATE.WALKING;
        setClasses("pm-out pm-walking");
        target = pickWaypointInEdge();
        startLoop();
        return;
      }
      rafId = requestAnimationFrame(fallStep);
    }

    // ---- scroll: se ele sair da área visível, reposiciona ----
    var scrollCheckScheduled = false;
    function onScroll() {
      if (scrollCheckScheduled) return;
      scrollCheckScheduled = true;
      requestAnimationFrame(function () {
        scrollCheckScheduled = false;
        handleScrollCheck();
      });
    }
    function handleScrollCheck() {
      if (state !== STATE.WALKING || resting) return;
      var r = mascot.getBoundingClientRect();
      var vh = window.innerHeight;
      if (r.bottom < 0) {
        clearTimeout(patrolTimer);
        startFallTo(pickNearestTarget());
      } else if (r.top > vh) {
        clearTimeout(patrolTimer);
        startJumpTo(pickNearestTarget());
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });

    // ---- braços: acenam de vez em quando, não o tempo todo ----
    function scheduleArmWave() {
      clearTimeout(armWaveTimer);
      armWaveTimer = setTimeout(function () {
        if ((state === STATE.WALKING || state === STATE.JUMPING) && !resting) {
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
        if (state === STATE.WALKING && !resting) {
          mirrorActive = true;
          setTimeout(function () {
            mirrorActive = false;
            if (state === STATE.WALKING) mascotSvg.style.transform = "";
          }, 2800);
        }
        scheduleMirrorMoment();
      }, 14000 + Math.random() * 16000);
    }

    // ---- de vez em quando, se quiser e a âncora estiver visível, ele
    // volta sozinho (igual o Mário entrando no cano) ----
    function isAnchorVisible() {
      return elVisible(activeAnchor().wrapper);
    }
    function scheduleHomesickCheck() {
      clearTimeout(homesickTimer);
      homesickTimer = setTimeout(function () {
        if (state === STATE.WALKING && !resting && isAnchorVisible() && Math.random() < 0.35) {
          clearTimeout(patrolTimer);
          startPipeHome();
          return;
        }
        scheduleHomesickCheck();
      }, 9000 + Math.random() * 9000);
    }
    function startPipeHome() {
      var r = rectPage(activeAnchor().wrapper);
      var standSpot = { x: r.left + r.width / 2 - size / 2, y: r.top - FEET_OFFSET };
      startJumpTo(standSpot, function () {
        showBubble(goodbyeMessage);
        mascot.classList.add("pm-waving");
        setTimeout(function () {
          hideBubble();
          startPipeDescend();
        }, 1000);
      });
    }
    function startPipeDescend() {
      cancelAnimationFrame(rafId);
      jumpFrom.x = pos.x;
      jumpFrom.y = pos.y;
      var r = rectPage(activeAnchor().wrapper);
      target = { x: pos.x, y: r.top + r.height * 0.35 };
      jumpStart = performance.now();
      jumpDuration = 1300;
      state = STATE.RETURNING;
      // Sem "pm-out" desde já: a base ".pm-mascot" sozinha já é
      // z-index:-1, então ele nasce atrás da âncora a descida inteira,
      // não só na metade do caminho.
      setClasses("pm-pipe");
      sfxPipe();
      rafId = requestAnimationFrame(pipeStep);
    }
    function pipeStep(ts) {
      if (state !== STATE.RETURNING) return;
      var tt = clamp((ts - jumpStart) / jumpDuration, 0, 1);
      pos.y = lerp(jumpFrom.y, target.y, tt);
      applyPos();
      mascotSvg.style.transform = "scale(" + lerp(1, 0.7, tt) + ")";
      if (tt >= 1) {
        finishReturn();
        return;
      }
      rafId = requestAnimationFrame(pipeStep);
    }

    // ---- voltar pra dentro da âncora: sugado, girando, some por trás ----
    function startReturn() {
      cancelAnimationFrame(rafId);
      clearTimeout(patrolTimer);
      document.removeEventListener("mousemove", onDragMove);
      document.removeEventListener("mouseup", onDragEnd);
      hideBubble();
      returnFrom.x = pos.x;
      returnFrom.y = pos.y;
      target = homeSpot();
      returnStart = performance.now();
      var dist = Math.hypot(target.x - returnFrom.x, target.y - returnFrom.y);
      returnDuration = clamp(dist / 260, 0.45, 1.1) * 1000;
      sfxSuck(returnDuration / 1000);
      state = STATE.RETURNING;
      setClasses("pm-out pm-returning");
      rafId = requestAnimationFrame(returnStep);
    }
    function returnStep(ts) {
      if (state !== STATE.RETURNING) return;
      var tt = clamp((ts - returnStart) / returnDuration, 0, 1);
      var eased = tt * tt * tt; // acelera com a aproximação, como sugado
      pos.x = lerp(returnFrom.x, target.x, eased);
      pos.y = lerp(returnFrom.y, target.y, eased);
      applyPos();
      mascotSvg.style.transform = "rotate(" + tt * 1080 + "deg) scale(" + lerp(1, 0.2, eased) + ")";
      if (tt > 0.72 && mascot.classList.contains("pm-out")) {
        // Nos últimos instantes, derruba pro fundo (z-index da base,
        // -1) pra parecer que ele mergulha por trás da âncora, não por
        // cima.
        mascot.classList.remove("pm-out");
      }
      if (tt >= 1) {
        finishReturn();
        return;
      }
      rafId = requestAnimationFrame(returnStep);
    }
    function finishReturn() {
      clearTimeout(armWaveTimer);
      clearTimeout(homesickTimer);
      clearTimeout(mirrorTimer);
      mirrorActive = false;
      stopMusic();
      stopIdleLook();
      resting = false;
      state = STATE.HIDDEN;
      lastHiddenAt = performance.now();
      mascotSvg.style.transform = "";
      eyesGroup.style.transition = "";
      eyesGroup.style.transform = "";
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

    // ---- clicar (pulo) ou arrastar o bichinho ----
    mascot.addEventListener("mousedown", function (e) {
      if (state !== STATE.WALKING && state !== STATE.JUMPING) return;
      e.preventDefault();
      lastMouseMove = performance.now();
      if (resting) wakeFromResting();
      cancelAnimationFrame(rafId);
      clearTimeout(patrolTimer);
      moved = false;
      dragStart = { x: e.clientX, y: e.clientY };
      var rect = mascot.getBoundingClientRect();
      dragOffset.x = e.clientX - rect.left;
      dragOffset.y = e.clientY - rect.top;
      state = STATE.DRAGGING;
      setClasses("pm-out pm-dragging");
      sfxGrab();
      document.addEventListener("mousemove", onDragMove);
      document.addEventListener("mouseup", onDragEnd);
    });
    function onDragMove(e) {
      var dx = e.clientX - dragStart.x;
      var dy = e.clientY - dragStart.y;
      if (!moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        moved = true;
        stats.drags++;
        emit("dragstart", {});
        if (playful) showBubble(randomFrom(dragPhrases));
      }
      faceTowards(e.movementX || 0);
      pos.x = e.clientX + window.scrollX - dragOffset.x;
      pos.y = e.clientY + window.scrollY - dragOffset.y;
      applyPos();
    }
    function onDragEnd() {
      document.removeEventListener("mousemove", onDragMove);
      document.removeEventListener("mouseup", onDragEnd);
      hideBubble();
      state = STATE.WALKING;
      setClasses("pm-out pm-walking");
      if (!moved) {
        stats.pokes++;
        var annoyed = registerPoke();
        emit("poke", { annoyed: annoyed });
        if (playful) {
          mascot.classList.add("pm-jumping");
          var phrase = annoyed && Math.random() < 0.7 ? strongPokePhrase : randomFrom(pokePhrases);
          showBubble(phrase, 1800);
          mascot.addEventListener("animationend", function onJumpEnd() {
            mascot.removeEventListener("animationend", onJumpEnd);
            mascot.classList.remove("pm-jumping");
          });
        }
      } else {
        emit("dragend", {});
      }
      // De onde quer que o drag tenha largado o bichinho, provavelmente
      // não tem uma borda embaixo — pula pra achar a mais próxima dali
      // (não uma qualquer).
      patrolCount = 0;
      startJumpTo(pickNearestTarget());
    }

    // ---- #1: suporte a toque, espelhando a mesma lógica do mouse ----
    mascot.addEventListener(
      "touchstart",
      function (e) {
        if (state !== STATE.WALKING && state !== STATE.JUMPING) return;
        var touch = e.touches[0];
        lastMouseMove = performance.now();
        if (resting) wakeFromResting();
        cancelAnimationFrame(rafId);
        clearTimeout(patrolTimer);
        moved = false;
        dragStart = { x: touch.clientX, y: touch.clientY };
        var rect = mascot.getBoundingClientRect();
        dragOffset.x = touch.clientX - rect.left;
        dragOffset.y = touch.clientY - rect.top;
        state = STATE.DRAGGING;
        setClasses("pm-out pm-dragging");
        sfxGrab();
        document.addEventListener("touchmove", onTouchMove, { passive: false });
        document.addEventListener("touchend", onTouchEnd);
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

    // ---- #22: pausa quando a aba sai de foco, retoma de onde parou ----
    function resumeLoopIfNeeded() {
      if (state === STATE.WALKING && !resting) {
        lastFrame = null;
        rafId = requestAnimationFrame(walkStep);
      } else if (state === STATE.JUMPING) {
        jumpStart = performance.now();
        rafId = requestAnimationFrame(jumpStep);
      } else if (state === STATE.FALLING) {
        jumpStart = performance.now();
        rafId = requestAnimationFrame(fallStep);
      } else if (state === STATE.RETURNING) {
        if (mascot.classList.contains("pm-pipe")) {
          jumpStart = performance.now();
          rafId = requestAnimationFrame(pipeStep);
        } else {
          returnStart = performance.now();
          rafId = requestAnimationFrame(returnStep);
        }
      }
    }
    function onVisibilityChange() {
      if (document.hidden) cancelAnimationFrame(rafId);
      else resumeLoopIfNeeded();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);

    // ---- #6: bichinhos de outras instâncias se notam quando perto ----
    var selfHandle = {
      getPos: function () {
        return pos;
      },
      getState: function () {
        return state;
      },
    };
    REGISTRY.push(selfHandle);
    greetCheckTimer = setInterval(function () {
      if (state !== STATE.WALKING || resting) return;
      var now = performance.now();
      if (now < greetCooldownUntil) return;
      for (var i = 0; i < REGISTRY.length; i++) {
        var other = REGISTRY[i];
        if (other === selfHandle) continue;
        if (other.getState() !== STATE.WALKING) continue;
        var op = other.getPos();
        var d = Math.hypot(op.x - pos.x, op.y - pos.y);
        if (d < 70) {
          greetCooldownUntil = now + 15000;
          showBubble(t("greet"), 1200);
          emit("greet", {});
          break;
        }
      }
    }, 1500);

    // ---- clicar no(s) elemento(s) marcado(s): solta ou chama de volta ----
    function onTriggerClick() {
      if (state === STATE.HIDDEN || state === STATE.PEEKING) emerge();
      else if (state === STATE.WALKING || state === STATE.JUMPING || state === STATE.DRAGGING) startReturn();
    }
    anchors.forEach(function (a) {
      a.triggerEl.addEventListener("click", onTriggerClick);
    });

    setClasses("pm-hidden");
    schedulePeek();

    // ---- API pública desta instância ----
    return {
      emerge: function () {
        if (state === STATE.HIDDEN || state === STATE.PEEKING) emerge();
      },
      hide: function () {
        if (state !== STATE.HIDDEN && state !== STATE.PEEKING) startReturn();
      },
      getStats: function () {
        return { pokes: stats.pokes, drags: stats.drags, emerges: stats.emerges };
      },
      setMuted: function (v) {
        muted = typeof v === "boolean" ? v : !muted;
        try {
          if (window.localStorage) localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
        } catch (e) {
          /* ignora */
        }
        if (muted) stopMusic();
        else if (state !== STATE.HIDDEN && state !== STATE.PEEKING) startMusic();
        return muted;
      },
      isMuted: function () {
        return muted;
      },
      destroy: function () {
        clearTimeout(peekTimer);
        clearPeekLookTimers();
        clearTimeout(patrolTimer);
        clearTimeout(bubbleTimer);
        clearTimeout(armWaveTimer);
        clearTimeout(homesickTimer);
        clearTimeout(mirrorTimer);
        clearTimeout(annoyedTimer);
        clearTimeout(musicTimer);
        clearTimeout(idleLookTimer);
        clearInterval(idleCheckInterval);
        clearInterval(footstepTimer);
        clearInterval(restingWatchdog);
        clearInterval(greetCheckTimer);
        cancelAnimationFrame(rafId);
        document.removeEventListener("mousemove", onEyeTrackMouseMove);
        document.removeEventListener("mousemove", onDragMove);
        document.removeEventListener("mouseup", onDragEnd);
        document.removeEventListener("touchmove", onTouchMove);
        document.removeEventListener("touchend", onTouchEnd);
        document.removeEventListener("click", onDocumentClick);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        window.removeEventListener("scroll", onScroll);
        var idx = REGISTRY.indexOf(selfHandle);
        if (idx >= 0) REGISTRY.splice(idx, 1);
        if (debugEdgeEl) debugEdgeEl.remove();
        if (debugLabelEl) debugLabelEl.remove();
        anchors.forEach(function (a) {
          a.triggerEl.removeEventListener("click", onTriggerClick);
          a.triggerEl.style.cursor = a.originalCursor;
          a.wrapper.parentNode.insertBefore(a.triggerEl, a.wrapper);
          a.wrapper.remove();
        });
        mascot.remove();
      },
    };
  }

  var PageMascot = {
    /**
     * Cria uma instância do bichinho ancorada num elemento da página (ou
     * em vários, se options.trigger for uma lista — útil quando a mesma
     * logo aparece no header e no footer, por exemplo).
     * options.trigger (obrigatório): seletor CSS, Element, ou array dos
     * dois — o(s) objeto(s) que o usuário clica pra trazer/voltar o
     * bichinho.
     * Veja o README.md para a lista completa de opções.
     * Retorna { emerge, hide, destroy, getStats, setMuted, isMuted } ou
     * null se nenhum trigger foi encontrado.
     */
    init: function (options) {
      options = options || {};
      var raw = options.trigger;
      var els;
      if (Array.isArray(raw)) {
        els = raw.map(resolveEl).filter(Boolean);
      } else {
        var one = resolveEl(raw);
        els = one ? [one] : [];
      }
      if (!els.length) {
        if (window.console) console.error("[page-mascot] trigger não encontrado:", raw);
        return null;
      }
      return createMascot(els, options);
    },
  };

  global.PageMascot = PageMascot;

  // Auto-init declarativo: qualquer elemento com o atributo
  // data-page-mascot vira um trigger sozinho, sem precisar chamar
  // PageMascot.init() manualmente. O valor do atributo pode ser um
  // JSON com opções, por exemplo:
  //   <img src="..." data-page-mascot='{"color":"#4287f5","skin":"cat"}'>
  function autoInit() {
    var nodes = document.querySelectorAll("[data-page-mascot]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var options = { trigger: el };
      var raw = el.getAttribute("data-page-mascot");
      if (raw) {
        try {
          var parsed = JSON.parse(raw);
          for (var k in parsed) options[k] = parsed[k];
        } catch (e) {
          /* atributo sem JSON válido: ignora, usa só os padrões */
        }
      }
      PageMascot.init(options);
    }
  }
  if (document.readyState !== "loading") autoInit();
  else document.addEventListener("DOMContentLoaded", autoInit);
})(window);
