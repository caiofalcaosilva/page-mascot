import { I18N } from "../i18n.js";
import { SPECIES } from "../species/index.js";
import { REGISTRY } from "../registry.js";
import { requestAttention } from "../features/attention.js";
import { resolveEl, wrapAnchor, elVisible } from "../utils/dom.js";

export function createMascot(triggers, opts) {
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
        say: function () {},
        react: function () {},
        getMood: function () {
          return "hidden";
        },
        setSize: function () {},
      };
    }

    var size = opts.size || 44;
    var color = opts.color || "#f15b45";
    var eyeColor = opts.eyeColor;
    var bubbleBg = opts.bubbleBg;
    var bubbleFg = opts.bubbleFg;
    var landingSelectors = opts.landingSelectors || "a, button, [data-pm-landing]";
    var species = SPECIES.hasOwnProperty(opts.species) ? opts.species : "classic";
    var speciesDef = SPECIES[species];
    var SOUND = speciesDef.sound;
    // musicNotes só existe quando alguém sobrescreve a melodia pela API
    // pública — nesse caso ignora a composição (lead+baixo) própria da
    // espécie e toca só essa lista plana, num passo fixo (ver
    // scheduleMusic mais abaixo).
    var musicNotes = opts.musicNotes || null;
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
    var shy = !!opts.shy;
    var scrollMode = opts.scrollMode === "float" ? "float" : "snap";
    var attentionAlert = opts.attentionAlert !== false;
    var maxInstances = opts.maxInstances || 24;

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
    mascot.className = "pm-mascot pm-hidden pm-species-" + species;
    mascot.setAttribute("aria-hidden", "true");
    mascot.style.setProperty("--pm-size", size + "px");
    mascot.innerHTML =
      '<div class="pm-bubble"></div><div class="pm-costume"><i class="pm-costume-trim"></i></div>' + speciesDef.svg;
    mascot.style.setProperty("--pm-color", color);
    // Tom secundário (pernas/sapato), derivado da cor principal — só pra
    // não ficar tudo de uma cor lisa só. Se "color" não for um hex (ex.
    // nome de cor CSS, rgb()), shadeColor devolve a própria cor sem
    // quebrar nada, só sem o efeito.
    mascot.style.setProperty("--pm-color-2", shadeColor(color, -28));
    if (eyeColor) mascot.style.setProperty("--pm-eye-color", eyeColor);
    if (bubbleBg) mascot.style.setProperty("--pm-bubble-bg", bubbleBg);
    if (bubbleFg) mascot.style.setProperty("--pm-bubble-fg", bubbleFg);
    anchors[0].wrapper.appendChild(mascot);

    var bubbleEl = mascot.querySelector(".pm-bubble");
    var mascotSvg = mascot.querySelector(".pm-svg");
    // magnetic tem 2 cabeças, cada uma com seu próprio ".pm-eyes" (só os 2
    // olhos daquela cabeça, pra não estragar a caixa do blink — ver nota
    // em MAGNETIC_SVG); todo mundo mais tem só 1. setEyesTransform/
    // setEyesTransition aplicam em todos de uma vez, então olhar pro
    // cursor/piscar/espiar/dançar continuam idênticos nas duas cabeças
    // sem nenhuma mudança nesses outros lugares — só idleLookStep() trata
    // o magnetic diferente, pra cada cabeça vagar sozinha (ver lá).
    var eyesGroups = mascot.querySelectorAll(".pm-eyes");
    function setEyesTransform(tr) {
      for (var i = 0; i < eyesGroups.length; i++) eyesGroups[i].style.transform = tr;
    }
    function setEyesTransition(tr) {
      for (var i = 0; i < eyesGroups.length; i++) eyesGroups[i].style.transition = tr;
    }
    var speciesTorso = mascot.querySelector(".pm-torso");
    var circleSpinEl = mascot.querySelector(".pm-circle-spin");
    var dinoTailEl = mascot.querySelector(".pm-tail");

    // ---- #12: fantasia sazonal ----
    var COSTUMES = ["party", "winter", "halloween", "valentine"];
    function applyCostume() {
      var i;
      for (i = 0; i < COSTUMES.length; i++) mascot.classList.remove("pm-costume-" + COSTUMES[i]);
      var mode = opts.costume || "auto";
      if (mode === "none") return;
      if (mode !== "auto") {
        if (COSTUMES.indexOf(mode) !== -1) mascot.classList.add("pm-costume-" + mode);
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
      if (month === 10 && day >= 25) {
        mascot.classList.add("pm-costume-halloween");
      } else if (month === 2 && day >= 10 && day <= 14) {
        mascot.classList.add("pm-costume-valentine");
      } else if ((month === 12 && day >= 15) || (month === 1 && day <= 5)) {
        mascot.classList.add("pm-costume-winter");
      }
    }
    applyCostume();

    function isBirthdayToday() {
      if (!opts.birthday) return false;
      var now = new Date();
      var mm = String(now.getMonth() + 1);
      if (mm.length < 2) mm = "0" + mm;
      var dd = String(now.getDate());
      if (dd.length < 2) dd = "0" + dd;
      return opts.birthday === mm + "-" + dd;
    }

    // ---- #33/#34: acessórios ambientais (não são fantasia sazonal —
    // reagem ao tema do sistema e à hora do relógio, não à data) ----
    function applyAmbientAccessories() {
      mascot.classList.toggle("pm-theme-dark", !!(themeMql && themeMql.matches));
      var hour = new Date().getHours();
      mascot.classList.toggle("pm-night-owl", hour >= 23 || hour < 5);
    }
    if (window.matchMedia) {
      themeMql = window.matchMedia("(prefers-color-scheme: dark)");
      applyAmbientAccessories();
      if (themeMql.addEventListener) themeMql.addEventListener("change", applyAmbientAccessories);
    } else {
      applyAmbientAccessories();
    }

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
    // Baby-dino fica "triste" se ficar tempo demais sem nenhum
    // movimento de mouse (ver dinoNeglectWatchdog mais abaixo).
    var dinoNeglected = false;

    // Distância, na altura da própria caixa do bichinho, do topo até a
    // linha dos pés no desenho — usada pra alinhar os pés com a borda
    // que ele está "pisando". Escala com o tamanho configurado e com a
    // proporção de cada espécie (feetRatio — ver registro SPECIES).
    var FEET_OFFSET = speciesDef.feetRatio * size;
    // Quanto maior o bichinho, mais pesada a passada — sem isso, um
    // tamanho grande (opts.size) deslizava rápido demais pro próprio
    // peso visual do corpo.
    var SPEED = 105 / Math.max(1, Math.sqrt(size / 44));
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
    var edgePeekTimer = null;
    var annoyedTimer = null;
    var footstepTimer = null;
    var restingWatchdog = null;
    var greetCheckTimer = null;
    var greetCooldownUntil = 0;
    var danceTimer = null;

    // ---- estado das novas reações de comportamento (lista de 50 ideias) ----
    var standingEl = null; // elemento em que ele está pisando agora, se algum
    var lastLandingEl = null; // último elemento escolhido, pra não repetir
    var visitCounts = typeof WeakMap !== "undefined" ? new WeakMap() : null;
    var blinkTimer = null;
    var glitchTimer = null;
    var dinoRoarTimer = null;
    var zzzTimer = null;
    var zzzEl = null;
    var bubbleQueue = [];
    var bubbleBusy = false;
    var lastCelebrationAt = 0;
    var pressTimer = null;
    var pressStartPos = null;
    var pettingNow = false;
    var footprintOnLeft = false;
    var leafTimer = null;
    var bottomCommented = false;
    var lastPeriodBucket = null;
    var periodCheckTimer = null;
    var contentObserver = null;
    var removalObserver = null;
    var themeMql = null;
    var nearMissCooldownUntil = 0;
    var bubbleQueueTimer = null;
    var focusFollowCooldownUntil = 0;
    var contentCuriosityCooldownUntil = 0;
    var formReactCooldownUntil = 0;
    var lastClickAt = 0;
    var publicApi = null;
    var destroyed = false;
    var DREAM_BITS = ["💤", "🦋", "🍪", "⭐", "zzz..."];
    // Instâncias além desse número só ficam disponíveis (clicável,
    // espiada) mas não entram na deambulação "de enfeite" (aceno,
    // espelho, volta sozinha etc.) — sem isso, uma página com dezenas de
    // gatilhos acumularia timers demais.
    var dormant = REGISTRY.length >= maxInstances;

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
    function shadeColor(hex, amt) {
      if (typeof hex !== "string") return hex;
      var c = hex.replace("#", "");
      if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
      if (!/^[0-9a-fA-F]{6}$/.test(c)) return hex;
      var num = parseInt(c, 16);
      var r = clamp((num >> 16) + amt, 0, 255);
      var g = clamp(((num >> 8) & 0xff) + amt, 0, 255);
      var b = clamp((num & 0xff) + amt, 0, 255);
      return "#" + (0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1);
    }
    function isNearMascot(el, maxDist) {
      if (!el || !el.getBoundingClientRect) return false;
      var r = el.getBoundingClientRect();
      var mr = mascot.getBoundingClientRect();
      var d = Math.hypot(r.left + r.width / 2 - (mr.left + mr.width / 2), r.top + r.height / 2 - (mr.top + mr.height / 2));
      return d < maxDist;
    }
    function playStumble(sayPhrase) {
      mascot.classList.add("pm-stumble");
      tone(160, 0.05, "square", 0.08, 0);
      setTimeout(function () {
        mascot.classList.remove("pm-stumble");
      }, 420);
      if (sayPhrase && Math.random() < 0.5) queueBubble(randomFrom(dict.stumble), 1300);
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
      "pm-costume-halloween",
      "pm-costume-valentine",
      "pm-dancing",
      "pm-theme-dark",
      "pm-night-owl",
      // A classe da espécie é fixa pra vida toda da instância, mas
      // setClasses() reconstrói mascot.className do zero a cada
      // transição de estado — sem estar aqui, ela se perderia no
      // primeiro pulo/queda/etc. e o bichinho voltaria a ser o clássico
      // visualmente (perderia a arte e a cor secundária certas).
      "pm-species-" + species,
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
    var MUSIC_NOTE_DUR = SOUND.musicNoteDur || 0.16;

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
    function sweep(from, to, dur, vol, wave) {
      var ctx = ensureAudio();
      if (!ctx) return;
      var t0 = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = wave || "square";
      osc.frequency.setValueAtTime(from, t0);
      osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      gain.gain.setValueAtTime((vol || 0.16) * volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.02);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
    }
    // ---- toca uma lista de notas {freq,dur,at,wave?,vol?} da espécie,
    // cada uma na sua onda (ou na onda geral da espécie, se não disser
    // a sua própria) — usado por emerge/grab/land/jump "blip" ----
    function playNotes(list) {
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        tone(n.freq, n.dur, n.wave || SOUND.wave, n.vol, n.at || 0);
      }
    }
    function sfxEmerge() {
      playNotes(SOUND.emerge);
    }
    function sfxJump() {
      var j = SOUND.jump;
      if (!j) return;
      if (j.style === "blip") playNotes(j.notes);
      else sweep(j.from, j.to, j.dur, j.vol, SOUND.wave);
    }
    function sfxLand() {
      playNotes(SOUND.land);
    }
    function sfxGrab() {
      playNotes(SOUND.grab);
    }
    function sfxPipe() {
      sweep(520, 90, 0.42, 0.17, SOUND.wave);
    }
    function sfxSuck(durationSeconds) {
      sweep(240, 980, durationSeconds, 0.15, SOUND.wave);
    }
    function sfxBubble() {
      tone(900, 0.04, SOUND.wave, 0.07, 0);
    }
    function sfxStep() {
      var s = SOUND.step;
      if (!s) return;
      tone(s.min + Math.random() * (s.max - s.min), s.dur, SOUND.wave, 0.045, 0);
    }
    // ---- toca uma voz (lead ou baixo) da partitura da espécie, cada
    // nota na sua própria "at" (não numa grade uniforme) ----
    function playMusicVoice(list) {
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        tone(n.freq, n.dur, n.wave || SOUND.musicWave, 0.05, n.at);
      }
    }
    function scheduleMusic() {
      if (!musicPlaying) return;
      var ctx = ensureAudio();
      if (!ctx) return;
      // musicNotes (API pública) sobrescreve a composição própria da
      // espécie por uma lista plana, numa grade uniforme — compatível
      // com versões anteriores, antes de existir lead+baixo por aqui.
      if (musicNotes) {
        for (var i = 0; i < musicNotes.length; i++) {
          tone(musicNotes[i], MUSIC_NOTE_DUR * 0.85, SOUND.musicWave, 0.05, i * MUSIC_NOTE_DUR);
        }
        musicTimer = setTimeout(scheduleMusic, musicNotes.length * MUSIC_NOTE_DUR * 1000);
        return;
      }
      playMusicVoice(SOUND.music.lead);
      playMusicVoice(SOUND.music.bass);
      musicTimer = setTimeout(scheduleMusic, SOUND.music.loop * 1000);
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
      // ---- #34: toda vez que ele tem algo a "dizer" com a aba em
      // segundo plano, pisca título/favicon até alguém voltar a ver ----
      if (attentionAlert) requestAttention();
    }
    function hideBubble() {
      clearTimeout(bubbleTimer);
      bubbleEl.classList.remove("pm-visible");
    }

    // ---- fila de balões: duas reações quase simultâneas não se cortam
    // mais uma à outra, a segunda só aparece depois que a primeira já
    // teve tempo de ser lida ----
    function queueBubble(text, autoHideMs) {
      if (!text) return;
      if (bubbleQueue.length >= 4) bubbleQueue.shift();
      bubbleQueue.push({ text: text, ms: autoHideMs || 1500 });
      processBubbleQueue();
    }
    function processBubbleQueue() {
      if (bubbleBusy || !bubbleQueue.length) return;
      bubbleBusy = true;
      var item = bubbleQueue.shift();
      showBubble(item.text, item.ms);
      clearTimeout(bubbleQueueTimer);
      bubbleQueueTimer = setTimeout(function () {
        bubbleBusy = false;
        processBubbleQueue();
      }, item.ms + 150);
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
    var lastMouseX = 0;
    var lastMouseY = 0;
    function onEyeTrackMouseMove(e) {
      lastMouseMove = performance.now();
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      if (resting) wakeFromResting();
      if (idleLookActive) stopIdleLook();
      // Baby-dino é "carente": sai da tristeza assim que o cursor volta
      // a se mexer (ver dinoNeglectWatchdog mais abaixo).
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
      if (mirrorActive && state === STATE.WALKING) {
        var mx = clamp((e.clientX - window.innerWidth / 2) * 0.01, -5, 5);
        mascotSvg.style.transform = "scaleX(" + faceFlip + ") translateX(" + mx * faceFlip + "px)";
      }
    }
    document.addEventListener("mousemove", onEyeTrackMouseMove);

    // ---- mouse parado: olha sozinho pra onde quiser, de vez em quando ----
    // #magnetic-olhos-independentes: as 2 cabeças têm cada uma seu próprio
    // ".pm-eyes" (ver eyesGroups acima) — olhando pro cursor, as duas
    // recebem o mesmo translate (idêntico, via setEyesTransform) porque é
    // isso que pedem; só aqui, no "olhar à toa" sem ninguém mexendo o
    // mouse, cada cabeça tem seu próprio timer/alvo aleatório, pra não
    // parecerem clones uma da outra o tempo todo.
    var idleLookTimerB = null;
    function startIdleLook() {
      idleLookActive = true;
      idleLookStep();
      if (species === "magnetic" && eyesGroups.length > 1) idleLookStepB();
    }
    function stopIdleLook() {
      idleLookActive = false;
      clearTimeout(idleLookTimer);
      clearTimeout(idleLookTimerB);
    }
    function idleLookStep() {
      if (!idleLookActive) return;
      var ex = (Math.random() * 2 - 1) * (species === "baby-dino" ? 9 : 30);
      var ey = (Math.random() * 2 - 1) * (species === "baby-dino" ? 6 : 14);
      var el = species === "magnetic" ? eyesGroups[0] : null;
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
    idleCheckInterval = setInterval(function () {
      if (!eyeTrackEligible()) {
        if (idleLookActive) stopIdleLook();
        return;
      }
      if (!idleLookActive && performance.now() - lastMouseMove > 700) startIdleLook();
    }, 400);

    // ---- #12/#13/#14: boceja antes de dormir, ronca baixinho e de vez
    // em quando solta uma "bolha de sonho" curtinha enquanto dorme ----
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
      if (!resting) return;
      tone(90 + Math.random() * 10, 0.3, "sine", 0.05, 0);
      if (Math.random() < 0.3) queueBubble(randomFrom(DREAM_BITS), 1800);
      zzzTimer = setTimeout(snoreStep, 2600 + Math.random() * 1800);
    }

    // ---- #4: dorme se ficar muito tempo sem nenhuma interação ----
    var restingPending = false;
    function enterResting() {
      if (resting || restingPending || state !== STATE.WALKING) return;
      restingPending = true;
      mascot.classList.add("pm-yawning");
      tone(220, 0.25, "triangle", 0.08, 0);
      setTimeout(function () {
        mascot.classList.remove("pm-yawning");
        restingPending = false;
        enterRestingNow();
      }, 500);
    }
    function enterRestingNow() {
      if (resting || state !== STATE.WALKING) return;
      resting = true;
      cancelAnimationFrame(rafId);
      clearTimeout(patrolTimer);
      if (species === "square") squareClearVisual();
      if (species === "baby-dino") babyDinoClearTail();
      mascot.classList.add("pm-resting");
      setEyesTransition("none");
      setEyesTransform("scaleY(0.12)");
      startZzz();
      emit("sleep", {});
    }
    function wakeFromResting() {
      if (!resting) return;
      resting = false;
      stopZzz();
      mascot.classList.remove("pm-resting");
      setEyesTransform("");
      if (state === STATE.WALKING) {
        startPatrolSegment();
        mascot.classList.add("pm-walking");
        startLoop();
      }
      emit("wake", {});
    }
    restingWatchdog = setInterval(function () {
      if (state === STATE.WALKING && !resting && performance.now() - lastMouseMove > 45000) {
        enterResting();
      }
      // Baby-dino é "carente": fica triste bem antes de cair no sono se
      // ninguém mexer o mouse. Volta ao normal sozinho na próxima
      // movimentação (ver onEyeTrackMouseMove).
      if (
        species === "baby-dino" &&
        !dinoNeglected &&
        !resting &&
        state !== STATE.HIDDEN &&
        state !== STATE.PEEKING &&
        performance.now() - lastMouseMove > 20000
      ) {
        dinoNeglected = true;
        setMouth("sad");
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

    // ---- #31: modo "arisco" — foge se o cursor ficar perto demais por
    // tempo demais, em vez de só reagir a cliques fora dele (#5 acima) ----
    var shyNearSince = 0;
    var shyCooldownUntil = 0;
    var shyCheckInterval = null;
    function fleeFromCursor() {
      clearTimeout(patrolTimer);
      setMouth("surprised");
      if (Math.random() < 0.6) queueBubble(randomFrom(dict.scared), 1400);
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
      for (var i = 0; i < 4; i++) {
        var candidate = pickJumpTarget();
        var d = Math.hypot(candidate.x - lastMouseX, candidate.y - lastMouseY);
        if (d > bestDist) {
          bestDist = d;
          best = candidate;
          bestEdge = edge;
        }
      }
      edge = bestEdge;
      return best;
    }
    if (shy) {
      shyCheckInterval = setInterval(function () {
        if (state !== STATE.WALKING || resting) {
          shyNearSince = 0;
          return;
        }
        var now = performance.now();
        if (now < shyCooldownUntil) return;
        var r = mascot.getBoundingClientRect();
        var cx = r.left + r.width / 2;
        var cy = r.top + r.height / 2;
        var d = Math.hypot(lastMouseX - cx, lastMouseY - cy);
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
      }, 250);
    }

    // ---- #3: "quase caiu" — um sobressalto rápido se o cursor passar
    // perto, sem chegar ao raio do #31 (sempre ativo, independente da
    // opção "shy") ----
    var nearMissInterval = setInterval(function () {
      if (state !== STATE.WALKING || resting) return;
      var now = performance.now();
      if (now < nearMissCooldownUntil) return;
      var r = mascot.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var d = Math.hypot(lastMouseX - cx, lastMouseY - cy);
      if (d < 110 && d >= 70) {
        nearMissCooldownUntil = now + 4000;
        setMouth("surprised");
        setTimeout(function () {
          if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
        }, 400);
      }
    }, 300);

    // ---- #9: sai do caminho se um drag-and-drop de arquivo passar perto ----
    function onWindowDragOver(e) {
      if (state !== STATE.WALKING || resting) return;
      if (performance.now() < nearMissCooldownUntil) return;
      var r = mascot.getBoundingClientRect();
      var d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
      if (d < 90) {
        nearMissCooldownUntil = performance.now() + 3000;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        clearTimeout(patrolTimer);
        startJumpTo(pickFarJumpTarget());
      }
    }
    window.addEventListener("dragover", onWindowDragOver);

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
      var hourNow = new Date().getHours();
      lastPeriodBucket = hourNow < 12 ? "morning" : hourNow < 18 ? "afternoon" : "evening";
      // ---- #29/#45/#50: saudação contextual (aniversário > primeira
      // visita > hora do dia / "quanto tempo") ----
      if (isBirthdayToday()) {
        queueBubble(t("birthdayGreeting"), 2200);
      } else if (!hasSeenBefore) {
        mascot.classList.add("pm-waving");
        queueBubble(t("firstVisit"), 2400);
        setTimeout(function () {
          mascot.classList.remove("pm-waving");
        }, 1000);
      } else if (Math.random() < 0.5) {
        var msg;
        if (lastHiddenAt > 0 && performance.now() - lastHiddenAt > 120000) {
          msg = t("longAway");
        } else {
          msg = t(lastPeriodBucket);
        }
        queueBubble(msg, 1600);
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
      if (!dormant) {
        scheduleArmWave();
        scheduleHomesickCheck();
        scheduleMirrorMoment();
        scheduleEdgePeek();
        schedulePeriodCheck();
        scheduleLeaf();
      }
      scheduleBlink();
      if (species === "robot") scheduleGlitch();
      if (species === "baby-dino") scheduleDinoRoar();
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
    // #29: evita cair bem em cima de outra instância que esteja parada
    // perto da mesma altura — tenta algumas vezes antes de desistir e
    // aceitar a sobreposição mesmo assim.
    function pickWaypointInEdge() {
      var span = Math.max(1, edge.maxX - edge.minX);
      var x = clampX(edge.minX + Math.random() * span);
      for (var attempt = 0; attempt < 3; attempt++) {
        var tooClose = false;
        for (var i = 0; i < REGISTRY.length; i++) {
          var other = REGISTRY[i];
          if (other === selfHandle) continue;
          var op = other.getPos();
          if (Math.abs(op.y - edge.y) < 20 && Math.abs(op.x - x) < size * 0.8) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) break;
        x = clampX(edge.minX + Math.random() * span);
      }
      return { x: x, y: edge.y };
    }
    // pos.x é a borda esquerda da caixa do bichinho (size px de largura,
    // sem centralização enquanto "out" — ver emerge()), então o limite
    // direito de onde ele pode andar precisa descontar esse size; senão
    // o corpo dele (pos.x + size) ultrapassa a borda real do elemento.
    // Se o elemento for mais estreito que o bichinho, centraliza nele
    // em vez de deixar transbordar pros dois lados.
    function edgeXBounds(r) {
      var minX = r.left + 4;
      var maxX = r.right - size - 4;
      if (maxX < minX) {
        var mid = r.left + r.width / 2 - size / 2;
        minX = maxX = mid;
      }
      return { minX: minX, maxX: maxX };
    }
    // #4/#7: evita repetir o último elemento visitado quando há outra
    // opção, e de vez em quando prefere o elemento mais visitado até
    // agora ("lugar favorito") em vez de um aleatório qualquer.
    function pickLandingElement() {
      var els = candidates();
      if (els.length > 1 && lastLandingEl) {
        var idx = els.indexOf(lastLandingEl);
        if (idx !== -1) els.splice(idx, 1);
      }
      if (!els.length) return null;
      if (visitCounts && Math.random() < 0.25) {
        var best = els[0];
        var bestCount = visitCounts.get(best) || 0;
        for (var i = 1; i < els.length; i++) {
          var c = visitCounts.get(els[i]) || 0;
          if (c > bestCount) {
            best = els[i];
            bestCount = c;
          }
        }
        if (bestCount > 0) return best;
      }
      return els[Math.floor(Math.random() * els.length)];
    }
    // O ghost ignora elementos-alvo por completo — flutua pra qualquer
    // ponto dentro do viewport visível agora (sem depender de scroll).
    // minX/maxX passam por clampX (que já assume ausência de scroll
    // horizontal, a mesma convenção usada no resto do arquivo); minY/maxY
    // usam scrollY diretamente, já que rolagem vertical é o caso comum.
    function pickGhostFloatTarget() {
      standingEl = null;
      var margin = size * 0.6;
      var minX = clampX(margin);
      var maxX = clampX(window.innerWidth - size - margin);
      var minY = window.scrollY + margin;
      var maxY = window.scrollY + window.innerHeight - size - margin;
      if (maxY < minY) {
        var mid = (minY + maxY) / 2;
        minY = maxY = mid;
      }
      edge = { y: minY + Math.random() * (maxY - minY), minX: minX, maxX: maxX };
      return pickWaypointInEdge();
    }
    // #atração-magnética: em vez de um elemento-alvo qualquer, mira num
    // ponto perto de outra instância existente na página (de qualquer
    // espécie). Retorna null se não houver nenhuma outra, pra quem
    // chamou cair de volta no sorteio normal de elemento-alvo.
    function pickMagneticTarget() {
      var others = [];
      for (var i = 0; i < REGISTRY.length; i++) {
        if (REGISTRY[i] !== selfHandle) others.push(REGISTRY[i]);
      }
      if (!others.length) return null;
      var op = others[Math.floor(Math.random() * others.length)].getPos();
      standingEl = null;
      var span = 70;
      edge = { y: op.y, minX: clampX(op.x - span), maxX: clampX(op.x + span) };
      return pickWaypointInEdge();
    }
    // Baby-dino é "carente": de vez em quando mira perto de onde o
    // cursor está (em vez de um elemento qualquer), igual o magnetic
    // mira perto de outra instância. lastMouseX/Y são coordenadas de
    // viewport (clientX/clientY); somamos o scroll pra virar coordenada
    // de página, que é o que "edge"/"pos" usam no resto do arquivo.
    function pickBabyDinoTarget() {
      standingEl = null;
      var span = 70;
      var my = lastMouseY + window.scrollY;
      var mx = lastMouseX + window.scrollX;
      edge = { y: my, minX: clampX(mx - span), maxX: clampX(mx + span) };
      return pickWaypointInEdge();
    }
    function pickJumpTarget() {
      if (species === "ghost") return pickGhostFloatTarget();
      if (species === "magnetic" && Math.random() < 0.6) {
        var magTarget = pickMagneticTarget();
        if (magTarget) return magTarget;
      }
      if (species === "baby-dino" && Math.random() < 0.55) return pickBabyDinoTarget();
      var chosen = pickLandingElement();
      var r = chosen ? rectPage(chosen) : null;
      if (!r) {
        standingEl = null;
        var vw = window.innerWidth;
        edge = { y: pos.y, minX: clampX(vw * 0.2), maxX: clampX(vw * 0.8 - size) };
      } else {
        standingEl = chosen;
        lastLandingEl = chosen;
        if (visitCounts) visitCounts.set(chosen, (visitCounts.get(chosen) || 0) + 1);
        var useBottom = Math.random() < 0.4;
        var y = useBottom ? r.bottom - FEET_OFFSET : r.top - FEET_OFFSET;
        var xb = edgeXBounds(r);
        edge = { y: y, minX: xb.minX, maxX: xb.maxX };
      }
      return pickWaypointInEdge();
    }
    // Igual pickJumpTarget, mas escolhe o elemento mais perto da posição
    // atual em vez de um aleatório — usado quando soltar o arrasto (ir
    // pro ponto mais próximo de onde foi largado) e na correção de
    // scroll (voltar pra área visível mais próxima, não qualquer uma).
    function pickNearestTarget() {
      if (species === "ghost") return pickGhostFloatTarget();
      var els = candidates();
      if (!els.length) {
        standingEl = null;
        edge = { y: pos.y, minX: clampX(pos.x - 180), maxX: clampX(pos.x + 180 - size) };
        return pickWaypointInEdge();
      }
      var best = null;
      var bestEl = null;
      var bestDist = Infinity;
      for (var i = 0; i < els.length; i++) {
        var r = rectPage(els[i]);
        var cx = r.left + r.width / 2;
        var cy = r.top - FEET_OFFSET;
        var d = Math.hypot(cx - pos.x, cy - pos.y);
        if (d < bestDist) {
          bestDist = d;
          best = r;
          bestEl = els[i];
        }
      }
      standingEl = bestEl;
      lastLandingEl = bestEl;
      if (visitCounts && bestEl) visitCounts.set(bestEl, (visitCounts.get(bestEl) || 0) + 1);
      var xb = edgeXBounds(best);
      edge = { y: best.top - FEET_OFFSET, minX: xb.minX, maxX: xb.maxX };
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
      debugLabelEl.textContent = "state:" + state;
    }

    // ---- locomoção "própria" por espécie ----
    // Ponto único que decide como a posição avança a cada quadro andado.
    // Pro bichinho clássico, continua sendo a reta de sempre (velocidade
    // constante); outras espécies plugam seu próprio jeito de andar
    // aqui, sem precisar duplicar o resto do laço (pausas, tropeço,
    // "lendo", decisão de pular etc., que continuam os mesmos pra todo
    // mundo).
    function advanceGroundMove(dx, dist, dt) {
      if (species === "square") {
        squareAdvance(dx, dist, dt);
        return;
      }
      if (species === "circle") {
        circleAdvance(dx, dist, dt);
        return;
      }
      if (species === "ghost") {
        ghostAdvance(dx, dist, dt);
        return;
      }
      if (species === "robot") {
        robotAdvance(dx, dist, dt);
        return;
      }
      pos.x += (dx / dist) * SPEED * dt;
      pos.y = edge.y;
      if (species === "baby-dino") babyDinoTailUpdate(dx, dt);
    }
    // Cauda do baby-dino: balança com atraso tipo pêndulo, reagindo à
    // direção do movimento (não é física de verdade, só uma interpolação
    // suave em direção a um ângulo-alvo — mesmo espírito das outras
    // "físicas" do pacote). Só atua achando um ângulo-alvo oposto à
    // direção andada; a volta ao repouso é a animação CSS idle (ver
    // pm-dino-tail-idle), que assume assim que .pm-walking sai da classe.
    var dinoTailAngle = 0;
    function babyDinoTailUpdate(dx, dt) {
      if (!dinoTailEl) return;
      var targetAngle = dx > 0 ? -16 : 16;
      dinoTailAngle += (targetAngle - dinoTailAngle) * Math.min(1, dt * 6);
      dinoTailEl.style.transform = "rotate(" + dinoTailAngle.toFixed(2) + "deg)";
    }
    function babyDinoClearTail() {
      if (!dinoTailEl) return;
      dinoTailAngle = 0;
      dinoTailEl.style.transform = "";
    }
    // Começa um novo trecho de caminhada dentro da borda atual — ponto
    // único usado por todo lugar que retoma a patrulha (acordar, voltar
    // de uma pausa, pousar de um pulo, etc.), pra cada espécie poder
    // reagir ao início de um trecho nessa única passagem.
    function startPatrolSegment() {
      if (species === "square") squareBeginSegment();
      if (species === "robot") robotBeginSegment();
      target = pickWaypointInEdge();
    }
    // #rola-ou-pula: decide se uma troca de elemento pode ser feita
    // rolando no chão (só pra espécies com roll:true, lacuna pequena e
    // no mesmo nível) em vez do arco aéreo comum.
    function canRollAcross(fromX, fromY, dest) {
      // O ghost nunca "pula" de um elemento pro outro — ele flutua livre
      // por qualquer ponto da tela, então toda troca de alvo continua
      // dentro do próprio WALKING/ghostAdvance (ver mais abaixo), nunca
      // vira um arco aéreo de verdade.
      if (species === "ghost") return true;
      if (!speciesDef.roll) return false;
      return Math.abs(dest.y - fromY) < 40 && Math.abs(dest.x - fromX) < size * 5;
    }

    // ---- "square": sorteia um estilo de locomoção (tombo, deslize com
    // squash-and-stretch, ou pulinhos) a cada novo trecho de caminhada ----
    var squareStyle = null;
    var squareElapsed = 0;
    var squareTumblePhase = "pause"; // "pause" | "flip"
    var squareTumblePhaseElapsed = 0;
    var squareTumbleStepX0 = 0;
    var squareTumbleStepSize = 0;
    var squareTumbleDir = 1;
    var SQUARE_TUMBLE_FLIP_S = 0.26;
    var SQUARE_TUMBLE_PAUSE_S = 0.16;
    // Ângulo acumulado do cubo, nunca resetado a cada tombo (só quando
    // uma interrupção de verdade acontece, ver squareClearVisual) — é
    // isso que faz os 90° de cada tombo emendarem um no outro (0→90→
    // 180→270→360...) em vez de "despausar" de volta pra 0° toda vez,
    // o que antes criava um pulo seco e nada fluido a cada passo.
    var squareRotationDeg = 0;
    var squareFlipStartDeg = 0;
    var squareSettleTimer = null;
    function squareBeginSegment() {
      squareStyle = randomFrom(["tumble", "slide", "bounce"]);
      squareElapsed = 0;
      squareTumblePhase = "pause";
      squareTumblePhaseElapsed = 0;
      clearTimeout(squareSettleTimer);
      var normalizedDeg = ((squareRotationDeg % 360) + 360) % 360;
      if (squareStyle !== "tumble" && normalizedDeg !== 0) {
        // "slide" e "bounce" nunca foram pensados pra um cubo tombado —
        // ficar deslizando/pulando de lado ou de cabeça pra baixo parece
        // quebrado. Só o "tumble" carrega a rotação de um passo pro
        // outro; os outros dois assentam de volta no upright, suave
        // (sem pulo seco), antes de começar.
        squareRotationDeg = 0;
        mascotSvg.style.transition = "transform 0.2s ease-out";
        mascotSvg.style.transform = squareFacingTransform(0);
        squareSettleTimer = setTimeout(function () {
          mascotSvg.style.transition = "";
        }, 210);
      } else {
        mascotSvg.style.transition = "";
        mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
      }
      speciesTorso.style.transform = "";
    }
    // Só pra interrupções de verdade (pulo, queda, dormir, arrasto, modo
    // foto, dança): aí sim faz sentido voltar pro upright de uma vez,
    // porque o personagem já vai sumir numa animação bem diferente.
    function squareClearVisual() {
      squareRotationDeg = 0;
      mascotSvg.style.transform = "";
      speciesTorso.style.transform = "";
    }
    // Parar de andar (dist<3 no walkStep) é decidido só pela distância em
    // X — pode acontecer bem no meio de um tombo, com squareRotationDeg
    // num ângulo torto (ex: 87.7°, não múltiplo de 90). Se um espelhamento
    // de direção (facing) acontecer depois, nesse ângulo torto, o "flip"
    // vira um pulo visual de verdade (reflexão não combina com rotação
    // arbitrária — ver nota de matemática). Por isso, toda vez que para,
    // arredonda suavemente pro múltiplo de 90 mais próximo antes de poder
    // virar de direção de novo (mesma técnica do circleSettleFlat).
    function squareSettleUpright() {
      var nearest = Math.round(squareRotationDeg / 90) * 90;
      if (nearest === squareRotationDeg) return;
      squareRotationDeg = nearest;
      mascotSvg.style.transition = "transform 0.15s ease-out";
      mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
      clearTimeout(squareSettleTimer);
      squareSettleTimer = setTimeout(function () {
        mascotSvg.style.transition = "";
      }, 160);
    }
    // Os olhos giram junto com o corpo (não se contra-rotacionam), por
    // isso basta girar o .pm-svg inteiro — sem tratamento especial pros
    // olhos. O flip de direção (scaleX, normalmente por CSS via
    // .pm-facing-left) precisa entrar nessa mesma string porque um
    // transform inline sempre ganha da classe CSS.
    function squareFacingTransform(deg) {
      var flip = mascot.classList.contains("pm-facing-left") ? -1 : 1;
      return "scaleX(" + flip + ") rotate(" + deg + "deg)";
    }
    function squareAdvance(dx, dist, dt) {
      var dir = dx > 0 ? 1 : -1;
      squareElapsed += dt;
      if (squareStyle === "tumble") {
        if (squareTumblePhase === "pause") {
          pos.y = edge.y;
          mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
          squareTumblePhaseElapsed += dt;
          if (squareTumblePhaseElapsed >= SQUARE_TUMBLE_PAUSE_S) {
            squareTumblePhase = "flip";
            squareTumblePhaseElapsed = 0;
            squareTumbleDir = dir;
            squareTumbleStepX0 = pos.x;
            squareTumbleStepSize = Math.min(size, dist);
            squareFlipStartDeg = squareRotationDeg;
          }
        } else {
          squareTumblePhaseElapsed += dt;
          var tt = clamp(squareTumblePhaseElapsed / SQUARE_TUMBLE_FLIP_S, 0, 1);
          var deg = squareFlipStartDeg + squareTumbleDir * tt * 90;
          var lift = Math.sin(tt * Math.PI) * size * 0.14;
          pos.x = squareTumbleStepX0 + squareTumbleDir * tt * squareTumbleStepSize;
          pos.y = edge.y - lift;
          mascotSvg.style.transform = squareFacingTransform(deg);
          if (tt >= 1) {
            squareRotationDeg = squareFlipStartDeg + squareTumbleDir * 90;
            squareTumblePhase = "pause";
            squareTumblePhaseElapsed = 0;
          }
        }
        return;
      }
      if (squareStyle === "bounce") {
        pos.x += dir * SPEED * 0.85 * dt;
        var hopT = (squareElapsed % 0.36) / 0.36;
        pos.y = edge.y - Math.abs(Math.sin(hopT * Math.PI)) * size * 0.22;
      } else {
        // "slide": squash-and-stretch ancorado na base (ver
        // transform-origin de .pm-torso no CSS) — sem rotação nem salto.
        pos.x += dir * SPEED * dt;
        pos.y = edge.y;
        var cycleT = (squareElapsed % 0.5) / 0.5;
        var squash = Math.sin(cycleT * Math.PI * 2);
        speciesTorso.style.transform = "scale(" + (1 + squash * 0.18) + "," + (1 - squash * 0.18) + ")";
      }
    }

    // ---- "circle": gira continuamente proporcional à distância andada,
    // feito rodinha de verdade (ângulo = distância / raio). Só o disco
    // (.pm-circle-spin) gira — os olhos (.pm-eyes, fora dessa camada)
    // ficam sempre retos pro observador, sem contra-rotação nenhuma. ----
    var circleRotationDeg = 0;
    var circleSettleTimer = null;
    function spinByDelta(dxMove) {
      circleRotationDeg += (dxMove / (size / 2)) * (180 / Math.PI);
      if (circleSpinEl) circleSpinEl.style.transform = "rotate(" + circleRotationDeg + "deg)";
    }
    // Ao parar de rolar, assenta suavemente no múltiplo de 90° mais perto
    // (o disco é um octógono por retângulos, não um círculo de verdade —
    // uma aresta "chata" alinhada ao eixo garante o mesmo contato com o
    // chão sempre; parado num ângulo qualquer, os "cantos" do octógono
    // alcançam um pouco mais longe que as arestas e ele podia assentar
    // uns pixels fora do lugar). A transição CSS curta também deixa a
    // parada mais fluida em vez de simplesmente travar onde estava.
    function circleSettleFlat() {
      if (!circleSpinEl) return;
      circleRotationDeg = Math.round(circleRotationDeg / 90) * 90;
      circleSpinEl.style.transition = "transform 0.22s ease-out";
      circleSpinEl.style.transform = "rotate(" + circleRotationDeg + "deg)";
      clearTimeout(circleSettleTimer);
      circleSettleTimer = setTimeout(function () {
        if (circleSpinEl) circleSpinEl.style.transition = "";
      }, 230);
    }
    function circleAdvance(dx, dist, dt) {
      var move = (dx > 0 ? 1 : -1) * SPEED * dt;
      pos.x += move;
      pos.y = edge.y;
      spinByDelta(move);
    }

    // ---- "ghost": desliza mais devagar (efeito flutuante) e soma um
    // balanço vertical senoidal contínuo em cima de edge.y — nunca gruda
    // numa linha fixa feito os outros, mesmo parado o bob não para
    // (ver walkStep: o "dist < 3" que encerra o trecho olha só a
    // distância em X, então o bob em Y não atrapalha a chegada). ----
    var ghostBobPhase = 0;
    function ghostAdvance(dx, dist, dt) {
      pos.x += (dx > 0 ? 1 : -1) * SPEED * 0.7 * dt;
      ghostBobPhase += dt;
      pos.y = edge.y + Math.sin(ghostBobPhase * 2.2) * size * 0.12;
    }

    // ---- "robot": passos discretos e secos — para (pausa) num ponto
    // fixo, dá um "passo" rápido (teleporta um pedaço curto), para de
    // novo — nada de deslizar suave feito as outras espécies. ----
    var robotStepPhase = "pause";
    var robotStepElapsed = 0;
    var robotStepX0 = 0;
    var robotStepDir = 1;
    var robotStepSize = 0;
    var ROBOT_PAUSE_S = 0.2;
    var ROBOT_STEP_S = 0.12;
    function robotBeginSegment() {
      robotStepPhase = "pause";
      robotStepElapsed = 0;
    }
    function robotAdvance(dx, dist, dt) {
      pos.y = edge.y;
      robotStepElapsed += dt;
      if (robotStepPhase === "pause") {
        if (robotStepElapsed >= ROBOT_PAUSE_S) {
          robotStepPhase = "step";
          robotStepElapsed = 0;
          robotStepDir = dx > 0 ? 1 : -1;
          robotStepX0 = pos.x;
          robotStepSize = Math.min(size * 0.4, dist);
        }
      } else {
        var tt = clamp(robotStepElapsed / ROBOT_STEP_S, 0, 1);
        pos.x = robotStepX0 + robotStepDir * tt * robotStepSize;
        if (tt >= 1) {
          robotStepPhase = "pause";
          robotStepElapsed = 0;
        }
      }
    }

    // ---- andar pela borda atual (linear, velocidade constante) ----
    function startLoop() {
      lastFrame = null;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(walkStep);
    }
    // #20: "lendo" — olhos varrem de um lado a outro por um tempo, bem
    // mais longo que a pausa normal de patrulha.
    function startReadingPause() {
      mascot.classList.add("pm-reading");
      setEyesTransition("transform 0.4s ease-in-out");
      var step = 0;
      var readStep = function () {
        if (!mascot.classList.contains("pm-reading")) return;
        setEyesTransform("translateX(" + (step % 2 === 0 ? 22 : -22) + "px)");
        step++;
        if (step < 5) {
          setTimeout(readStep, 420);
        } else {
          mascot.classList.remove("pm-reading");
          setEyesTransform("");
          patrolTimer = setTimeout(function () {
            if (state !== STATE.WALKING || resting) return;
            startPatrolSegment();
            mascot.classList.add("pm-walking");
            startLoop();
          }, 300);
        }
      };
      readStep();
    }
    // #46: se o elemento onde pousou estiver desabilitado, um
    // tropeço/confusão — como se reconhecesse que ali não dá pra
    // interagir de verdade.
    function checkLandingReaction() {
      if (standingEl && (standingEl.disabled || standingEl.getAttribute("aria-disabled") === "true")) {
        playStumble(true);
      }
    }
    function walkStep(ts) {
      if (state !== STATE.WALKING || resting) return;
      if (lastFrame == null) lastFrame = ts;
      var dt = Math.min((ts - lastFrame) / 1000, 0.1);
      lastFrame = ts;

      var dx = target.x - pos.x;
      var dist = Math.abs(dx);

      if (dist < 3) {
        // Encaixa exatamente na posição final (em vez de deixar como
        // ficou no último frame de movimento) — algumas espécies
        // calculam pos.y em função do tempo decorrido, não da distância
        // restante (o pulinho do "bounce" do square, por exemplo), então
        // podiam parar no meio de um salto, uns pixels acima do chão
        // certo. O ghost fica de fora de propósito: ele continua
        // boiando mesmo parado (ver ghostAdvance).
        pos.x = target.x;
        if (species !== "ghost") pos.y = edge.y;
        applyPos();
        mascot.classList.remove("pm-walking");
        // Só limpa o esticão do "slide" aqui — a rotação do tombo
        // (squareRotationDeg) continua de onde parou, pra não dar aquele
        // pulo seco de volta pro upright a cada pausa entre passos.
        if (species === "square") {
          speciesTorso.style.transform = "";
          squareSettleUpright();
        }
        if (species === "circle") circleSettleFlat();
        if (species === "baby-dino") babyDinoClearTail();
        // #20: se o lugar onde parou tem bastante texto, às vezes ele
        // para mais um pouco "lendo" em vez da pausa padrão.
        if (
          !resting &&
          standingEl &&
          standingEl.textContent &&
          standingEl.textContent.trim().length > 40 &&
          Math.random() < 0.25
        ) {
          startReadingPause();
          return;
        }
        // #2: tropeço aleatório, só charme — recupera sozinho. Não faz
        // sentido pro ghost, que flutua livre e nunca toca o chão.
        if (!resting && species !== "ghost" && Math.random() < 0.08) playStumble(true);
        patrolTimer = setTimeout(function () {
          if (state !== STATE.WALKING || resting) return;
          patrolCount++;
          if (patrolCount >= patrolLimit) {
            patrolCount = 0;
            patrolLimit = 2 + Math.floor(Math.random() * 3);
            var fromX = pos.x;
            var fromY = pos.y;
            var dest = pickJumpTarget();
            if (canRollAcross(fromX, fromY, dest)) {
              target = dest;
              if (species === "square") squareBeginSegment();
              mascot.classList.add("pm-walking");
              startLoop();
            } else {
              startJumpTo(dest);
            }
          } else {
            startPatrolSegment();
            mascot.classList.add("pm-walking");
            startLoop();
          }
        }, 500 + Math.random() * 1400);
        return;
      }

      // Trava a direção durante o tombo do square: virar no meio de uma
      // rotação em andamento é um espelhamento que nenhuma rotação pura
      // consegue disfarçar (vira um pulo visual) — só reavalia pra onde
      // ele está olhando na pausa entre um tombo e outro.
      if (!(species === "square" && squareStyle === "tumble" && squareTumblePhase === "flip")) {
        faceTowards(dx);
      }
      advanceGroundMove(dx, dist, dt);
      applyPos();
      updateDebug();
      rafId = requestAnimationFrame(walkStep);
    }

    // ---- pular de uma borda pra outra (arco de verdade, não reta) ----
    // onArrive opcional: se passado, substitui o "retoma a patrulha"
    // padrão ao pousar (usado só pra ida voluntária até a âncora).
    // smooth opcional (#35): usado só na correção de scroll no modo
    // "float" — mesma viagem, arco bem mais baixo, sem o salto brusco.
    var jumpSmooth = false;
    function startJumpTo(dest, onArrive, smooth) {
      cancelAnimationFrame(rafId);
      clearTimeout(patrolTimer);
      // Se uma espécie com transform próprio (ex: square mid-tombo) for
      // interrompida bem no meio de um trecho, sem isso o pulo inteiro
      // herdaria esse transform torto/achatado até a próxima caminhada.
      if (species === "square") squareClearVisual();
      if (species === "baby-dino") babyDinoClearTail();
      jumpFrom.x = pos.x;
      jumpFrom.y = pos.y;
      target = dest;
      jumpArriveCallback = onArrive || null;
      jumpSmooth = !!smooth;
      var dist = Math.hypot(target.x - jumpFrom.x, target.y - jumpFrom.y);
      jumpDuration = clamp(dist / JUMP_SPEED, 0.28, 0.9) * 1000 * (jumpSmooth ? 1.6 : 1);
      jumpStart = performance.now();
      faceTowards(target.x - jumpFrom.x);
      state = STATE.JUMPING;
      setClasses("pm-out pm-jumping");
      if (!jumpSmooth) sfxJump();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(jumpStep);
    }
    // #bouncyJump: pulo pelo ar comum (um arco único e suave) vs. quique
    // de bola (3 saltos de altura decrescente) — usado por species com
    // bouncyJump:true (hoje só circle), pra lacunas grandes demais pra
    // rolar (ver canRollAcross).
    function jumpArcHeight(tt) {
      var amp0 = jumpSmooth ? 12 : 46;
      // O ghost nunca faz um arco de verdade — mesmo nos poucos
      // caminhos que ainda usam STATE.JUMPING de verdade (ir pra casa,
      // soltar depois de arrastado, recuperação de scroll), ele só
      // balança suavemente pra cima e pra baixo, como se estivesse
      // flutuando o percurso inteiro.
      if (species === "ghost") return Math.sin(tt * Math.PI * 4) * size * 0.08;
      // hoppyJump: 3 pulinhos de altura IGUAL (não decrescente) ao longo
      // do mesmo voo — diferente do bouncyJump do circle, que simula uma
      // bola perdendo força a cada quique.
      if (speciesDef.hoppyJump) {
        var hopCount = 3;
        var hopIdx = Math.min(hopCount - 1, Math.floor(tt * hopCount));
        var hopT = tt * hopCount - hopIdx;
        return (jumpSmooth ? 10 : 30) * Math.sin(hopT * Math.PI);
      }
      if (!speciesDef.bouncyJump) return amp0 * Math.sin(tt * Math.PI);
      var bounceCount = 3;
      var segIdx = Math.min(bounceCount - 1, Math.floor(tt * bounceCount));
      var segT = tt * bounceCount - segIdx;
      var amp = amp0 * Math.pow(0.5, segIdx);
      return amp * Math.sin(segT * Math.PI);
    }
    function jumpStep(ts) {
      if (state !== STATE.JUMPING) return;
      var tt = clamp((ts - jumpStart) / jumpDuration, 0, 1);
      var arc = jumpArcHeight(tt);
      var newX = lerp(jumpFrom.x, target.x, tt);
      if (species === "circle") spinByDelta(newX - pos.x);
      pos.x = newX;
      pos.y = lerp(jumpFrom.y, target.y, tt) - arc;
      applyPos();
      updateDebug();
      if (tt >= 1) {
        if (!jumpSmooth) sfxLand();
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
        if (species === "magnetic" && isNearOtherInstance(pos.x, pos.y, 90)) {
          startMagnetStick();
          return;
        }
        startPatrolSegment();
        startLoop();
        checkLandingReaction();
        return;
      }
      rafId = requestAnimationFrame(jumpStep);
    }
    // #atração-magnética: sempre que pousa perto o bastante de outra
    // instância (por ter ido atrás dela de propósito, ou só por acaso),
    // "gruda" ali tremendo de leve por um tempo antes de soltar e
    // retomar a patrulha normal — não importa o motivo de ter chegado
    // perto, é assim que o magnetismo reage.
    function isNearOtherInstance(x, y, threshold) {
      for (var i = 0; i < REGISTRY.length; i++) {
        if (REGISTRY[i] === selfHandle) continue;
        var op = REGISTRY[i].getPos();
        if (Math.hypot(op.x - x, op.y - y) < threshold) return true;
      }
      return false;
    }
    function startMagnetStick() {
      mascot.classList.add("pm-magnet-stuck");
      clearTimeout(patrolTimer);
      patrolTimer = setTimeout(function () {
        mascot.classList.remove("pm-magnet-stuck");
        if (state !== STATE.WALKING || resting) return;
        startPatrolSegment();
        mascot.classList.add("pm-walking");
        startLoop();
      }, 1800 + Math.random() * 1400);
    }

    // ---- cair girando até a área visível, quando o scroll o deixa acima ----
    // smooth opcional (#35): no modo "float", em vez de cair girando,
    // ele plana suavemente até a borda visível mais próxima.
    var fallSmooth = false;
    function startFallTo(dest, smooth) {
      cancelAnimationFrame(rafId);
      clearTimeout(patrolTimer);
      if (species === "square") squareClearVisual();
      if (species === "baby-dino") babyDinoClearTail();
      jumpFrom.x = pos.x;
      jumpFrom.y = pos.y;
      target = dest;
      fallSmooth = !!smooth;
      var dist = Math.hypot(target.x - jumpFrom.x, target.y - jumpFrom.y);
      jumpDuration = clamp(dist / (fallSmooth ? 260 : 520), 0.3, 1) * 1000 * (fallSmooth ? 1.5 : 1);
      jumpStart = performance.now();
      state = STATE.FALLING;
      setClasses("pm-out pm-falling");
      rafId = requestAnimationFrame(fallStep);
    }
    function fallStep(ts) {
      if (state !== STATE.FALLING) return;
      var tt = clamp((ts - jumpStart) / jumpDuration, 0, 1);
      pos.x = lerp(jumpFrom.x, target.x, tt);
      pos.y = lerp(jumpFrom.y, target.y, fallSmooth ? tt : tt * tt);
      applyPos();
      if (!fallSmooth) mascotSvg.style.transform = "rotate(" + tt * 720 + "deg)";
      if (tt >= 1) {
        mascotSvg.style.transform = "";
        if (!fallSmooth) sfxLand();
        state = STATE.WALKING;
        setClasses("pm-out pm-walking");
        startPatrolSegment();
        startLoop();
        checkLandingReaction();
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
      var floaty = scrollMode === "float";
      if (r.bottom < 0) {
        clearTimeout(patrolTimer);
        startFallTo(pickNearestTarget(), floaty);
      } else if (r.top > vh) {
        clearTimeout(patrolTimer);
        startJumpTo(pickNearestTarget(), null, floaty);
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });

    // ---- #35: comenta (uma vez por visita) ao chegar perto do fim de
    // uma página comprida ----
    var bottomCheckScheduled = false;
    function onScrollBottomCheck() {
      if (bottomCheckScheduled) return;
      bottomCheckScheduled = true;
      requestAnimationFrame(function () {
        bottomCheckScheduled = false;
        if (bottomCommented || state !== STATE.WALKING || resting) return;
        var doc = document.documentElement;
        var scrolled = window.scrollY + window.innerHeight;
        if (doc.scrollHeight > window.innerHeight * 1.3 && scrolled >= doc.scrollHeight - 40) {
          bottomCommented = true;
          queueBubble(t("bottomOfPage"), 1800);
        }
      });
    }
    window.addEventListener("scroll", onScrollBottomCheck, { passive: true });

    // ---- #8/#38: reposiciona se o redimensionamento da janela (ou o
    // zoom, via visualViewport) deixar ele fora da área visível ----
    var resizeScheduled = false;
    function onWindowResize() {
      if (resizeScheduled) return;
      resizeScheduled = true;
      requestAnimationFrame(function () {
        resizeScheduled = false;
        handleScrollCheck();
      });
    }
    window.addEventListener("resize", onWindowResize);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", onWindowResize);

    // ---- #37: segue o foco do teclado (Tab) quando está andando por aí ----
    function onFocusIn(e) {
      if (state !== STATE.WALKING || resting || dormant) return;
      var el = e.target;
      if (!el || el === document.body || isOwnElement(el) || mascot.contains(el)) return;
      if (performance.now() < focusFollowCooldownUntil) return;
      if (typeof el.getBoundingClientRect !== "function" || !elVisible(el)) return;
      var rv = el.getBoundingClientRect();
      if (rv.width < 10) return;
      focusFollowCooldownUntil = performance.now() + 8000;
      var rp = rectPage(el);
      var xb = edgeXBounds(rp);
      standingEl = el;
      lastLandingEl = el;
      edge = { y: rp.top - FEET_OFFSET, minX: xb.minX, maxX: xb.maxX };
      clearTimeout(patrolTimer);
      startJumpTo(pickWaypointInEdge());
    }
    document.addEventListener("focusin", onFocusIn);

    // ---- #19: reage perto de formulários (comemora ao enviar, fica
    // preocupado quando a validação nativa reprova um campo) ----
    function onFormSubmit(e) {
      if (state !== STATE.WALKING || resting) return;
      if (performance.now() < formReactCooldownUntil) return;
      if (!isNearMascot(e.target, 260)) return;
      formReactCooldownUntil = performance.now() + 6000;
      setMouth("happy");
      queueBubble(t("formHappy"), 1600);
      setTimeout(function () {
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      }, 1600);
    }
    function onFormInvalid(e) {
      if (state !== STATE.WALKING || resting) return;
      if (performance.now() < formReactCooldownUntil) return;
      if (!isNearMascot(e.target, 260)) return;
      formReactCooldownUntil = performance.now() + 6000;
      setMouth("sad");
      queueBubble(t("formSad"), 1600);
      setTimeout(function () {
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      }, 1600);
    }
    document.addEventListener("submit", onFormSubmit, true);
    // "invalid" não borbulha — só chega em quem escuta na fase de captura.
    document.addEventListener("invalid", onFormInvalid, true);

    // ---- #39: se algo quebrar na página (debug apenas), fica preocupado ----
    var onWindowError = null;
    if (debugEnabled) {
      onWindowError = function () {
        if (state === STATE.WALKING || state === STATE.JUMPING) {
          setMouth("sad");
          setTimeout(function () {
            if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
          }, 1200);
        }
      };
      window.addEventListener("error", onWindowError);
    }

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

    // ---- de vez em quando, ele vai até a ponta de onde está, se
    // inclina pra olhar lá embaixo e comenta a altura. Loop próprio (não
    // mexe no walkStep/patrolTimer compartilhado) pra que, se algo
    // interromper no meio do caminho (scroll, arrasto, susto), ele
    // simplesmente pare sem deixar nenhum estado travado ----
    function scheduleEdgePeek() {
      clearTimeout(edgePeekTimer);
      edgePeekTimer = setTimeout(function () {
        // Medo de altura não faz sentido pro ghost: ele flutua livre,
        // nunca está "em cima" de um elemento com uma borda de verdade.
        if (state === STATE.WALKING && !resting && species !== "ghost") startEdgePeek();
        scheduleEdgePeek();
      }, 15000 + Math.random() * 18000);
    }
    function startEdgePeek() {
      clearTimeout(patrolTimer);
      cancelAnimationFrame(rafId);
      var toMin = Math.abs(pos.x - edge.minX);
      var toMax = Math.abs(pos.x - edge.maxX);
      var edgeX = toMin > toMax ? edge.minX : edge.maxX;
      if (species === "square") squareBeginSegment();
      mascot.classList.add("pm-walking");
      edgePeekWalkStep(performance.now(), edgeX);
    }
    function edgePeekWalkStep(ts, edgeX, prevTs) {
      if (state !== STATE.WALKING || resting) return;
      var dt = Math.min((ts - (prevTs == null ? ts : prevTs)) / 1000, 0.1);
      var dx = edgeX - pos.x;
      var dist = Math.abs(dx);
      if (dist < 3) {
        pos.x = edgeX;
        if (species !== "ghost") pos.y = edge.y;
        applyPos();
        mascot.classList.remove("pm-walking");
        if (species === "square") squareClearVisual();
        if (species === "circle") circleSettleFlat();
        if (species === "baby-dino") babyDinoClearTail();
        performEdgePeek();
        return;
      }
      if (!(species === "square" && squareStyle === "tumble" && squareTumblePhase === "flip")) {
        faceTowards(dx);
      }
      advanceGroundMove(dx, dist, dt);
      applyPos();
      updateDebug();
      rafId = requestAnimationFrame(function (nextTs) {
        edgePeekWalkStep(nextTs, edgeX, ts);
      });
    }
    function performEdgePeek() {
      mascot.classList.add("pm-peeking-down");
      setMouth("surprised");
      emit("peek", {});
      setTimeout(function () {
        if (state !== STATE.WALKING) return;
        mascot.classList.remove("pm-peeking-down");
        setMouth("neutral");
        queueBubble(randomFrom(dict.height), 2400);
        startPatrolSegment();
        mascot.classList.add("pm-walking");
        startLoop();
      }, 1500);
    }

    // ---- #11: pisca os olhos de vez em quando, parado ou andando ----
    function scheduleBlink() {
      clearTimeout(blinkTimer);
      blinkTimer = setTimeout(function () {
        if (state !== STATE.HIDDEN && state !== STATE.PEEKING && !resting) {
          mascot.classList.add("pm-blinking");
          setTimeout(function () {
            mascot.classList.remove("pm-blinking");
          }, 120);
        }
        scheduleBlink();
      }, 2500 + Math.random() * 4000);
    }

    // ---- robot: "glitch" visual ocasional (os olhos agora seguem o
    // cursor/olham ocioso igual as outras espécies — ver eyeTrackEligible) ----
    function scheduleGlitch() {
      clearTimeout(glitchTimer);
      glitchTimer = setTimeout(function () {
        if (state !== STATE.HIDDEN && state !== STATE.PEEKING && !resting && Math.random() < 0.5) {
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
      sweep(320, 820, 0.09, 0.13, "triangle");
      tone(480, 0.07, "triangle", 0.1, 0.08);
    }
    function scheduleDinoRoar() {
      clearTimeout(dinoRoarTimer);
      dinoRoarTimer = setTimeout(function () {
        if (state !== STATE.HIDDEN && state !== STATE.PEEKING && !resting && Math.random() < 0.5) {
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
        if (state === STATE.WALKING && !resting) {
          var hour = new Date().getHours();
          var bucket = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
          if (lastPeriodBucket && bucket !== lastPeriodBucket) queueBubble(t(bucket), 1600);
          lastPeriodBucket = bucket;
        }
        schedulePeriodCheck();
      }, 5 * 60 * 1000);
    }

    // ---- #41: de vez em quando, uma folha cai por perto — se ele
    // continuar parado bem embaixo quando ela chegar ao chão, "pega" ----
    function spawnLeaf() {
      if (state !== STATE.WALKING || resting) return;
      var leaf = document.createElement("div");
      leaf.className = "pm-leaf";
      var startX = pos.x + size / 2 + (Math.random() * 160 - 80);
      leaf.style.left = startX + "px";
      leaf.style.top = pos.y - 220 + "px";
      document.body.appendChild(leaf);
      leaf.addEventListener("animationend", function () {
        var leafRect = leaf.getBoundingClientRect();
        leaf.remove();
        if (state !== STATE.WALKING || resting) return;
        var mr = mascot.getBoundingClientRect();
        if (Math.abs(leafRect.left - (mr.left + mr.width / 2)) < size * 0.6) {
          mascot.classList.add("pm-waving");
          setMouth("happy");
          queueBubble(t("caught"), 1300);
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
      if (species === "square") squareClearVisual();
      if (species === "baby-dino") babyDinoClearTail();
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
      clearTimeout(edgePeekTimer);
      mirrorActive = false;
      stopMusic();
      stopIdleLook();
      resting = false;
      state = STATE.HIDDEN;
      lastHiddenAt = performance.now();
      mascotSvg.style.transform = "";
      setEyesTransition("");
      setEyesTransform("");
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
    // ---- #17: "modo foto" — clicar de novo rápido (duplo clique)
    // congela a pose com um flash, em vez do pulinho de cutucada normal.
    // Detectado aqui, no mousedown, e não por um listener de "dblclick"
    // à parte: o segundo clique de um duplo clique já teria disparado o
    // ciclo normal de arrasto/cutucada antes do "dblclick" do navegador
    // sequer existir. ----
    function triggerPhotoMode() {
      cancelAnimationFrame(rafId);
      clearTimeout(patrolTimer);
      if (species === "square") squareClearVisual();
      if (species === "baby-dino") babyDinoClearTail();
      state = STATE.WALKING;
      mascot.classList.add("pm-posing");
      setMouth("happy");
      var flash = document.createElement("div");
      flash.className = "pm-flash";
      document.body.appendChild(flash);
      tone(700, 0.05, "square", 0.1, 0);
      queueBubble("📸", 1200);
      setTimeout(function () {
        flash.remove();
      }, 260);
      setTimeout(function () {
        mascot.classList.remove("pm-posing");
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
        if (state === STATE.WALKING) {
          startPatrolSegment();
          mascot.classList.add("pm-walking");
          startLoop();
        }
      }, 1500);
    }
    mascot.addEventListener("mousedown", function (e) {
      if (state !== STATE.WALKING && state !== STATE.JUMPING) return;
      e.preventDefault();
      lastMouseMove = performance.now();
      if (resting) wakeFromResting();
      var nowTs = performance.now();
      if (nowTs - lastClickAt < 320) {
        lastClickAt = 0;
        triggerPhotoMode();
        return;
      }
      lastClickAt = nowTs;
      cancelAnimationFrame(rafId);
      clearTimeout(patrolTimer);
      if (species === "square") squareClearVisual();
      if (species === "baby-dino") babyDinoClearTail();
      moved = false;
      pettingNow = false;
      dragStart = { x: e.clientX, y: e.clientY };
      var rect = mascot.getBoundingClientRect();
      dragOffset.x = e.clientX - rect.left;
      dragOffset.y = e.clientY - rect.top;
      state = STATE.DRAGGING;
      setClasses("pm-out pm-dragging");
      sfxGrab();
      document.addEventListener("mousemove", onDragMove);
      document.addEventListener("mouseup", onDragEnd);
      // ---- #43: segurar sem mover (em vez de clicar rápido) é carinho,
      // não cutucada ----
      clearTimeout(pressTimer);
      pressTimer = setTimeout(function () {
        if (!moved) {
          pettingNow = true;
          setMouth("happy");
          queueBubble(randomFrom(dict.petted), 1600);
          tone(500, 0.08, "sine", 0.08, 0);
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
      clearTimeout(pressTimer);
      hideBubble();
      state = STATE.WALKING;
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
            if (performance.now() - lastCelebrationAt < 5000) {
              phrase = t("highfive");
              setMouth("happy");
            } else {
              phrase = annoyed && Math.random() < 0.7 ? strongPokePhrase : randomFrom(pokePhrases);
            }
            showBubble(phrase, 1800);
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
        if (species === "square") squareClearVisual();
        if (species === "baby-dino") babyDinoClearTail();
        moved = false;
        pettingNow = false;
        dragStart = { x: touch.clientX, y: touch.clientY };
        var rect = mascot.getBoundingClientRect();
        dragOffset.x = touch.clientX - rect.left;
        dragOffset.y = touch.clientY - rect.top;
        state = STATE.DRAGGING;
        setClasses("pm-out pm-dragging");
        sfxGrab();
        document.addEventListener("touchmove", onTouchMove, { passive: false });
        document.addEventListener("touchend", onTouchEnd);
        clearTimeout(pressTimer);
        pressTimer = setTimeout(function () {
          if (!moved) {
            pettingNow = true;
            setMouth("happy");
            queueBubble(randomFrom(dict.petted), 1600);
            tone(500, 0.08, "sine", 0.08, 0);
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
    // ---- #26: com a aba em segundo plano, não só a animação em rAF
    // pausa (acima) — os timers de deambulação "de enfeite" também, pra
    // não gastar CPU/bateria numa aba esquecida aberta. Ao voltar, cada
    // um recomeça sua própria janela aleatória do zero. ----
    function pauseAmbientTimers() {
      clearTimeout(armWaveTimer);
      clearTimeout(homesickTimer);
      clearTimeout(mirrorTimer);
      clearTimeout(edgePeekTimer);
      clearTimeout(periodCheckTimer);
      clearTimeout(leafTimer);
    }
    function resumeAmbientTimersIfNeeded() {
      if (dormant || state !== STATE.WALKING) return;
      scheduleArmWave();
      scheduleHomesickCheck();
      scheduleMirrorMoment();
      scheduleEdgePeek();
      schedulePeriodCheck();
      scheduleLeaf();
    }
    function onVisibilityChange() {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
        pauseAmbientTimers();
      } else {
        resumeLoopIfNeeded();
        resumeAmbientTimersIfNeeded();
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);

    // ---- #33: dança do easter egg (Konami Code) — só se estiver de
    // fato andando por aí; parado/escondido, ignora o convite ----
    function dance() {
      if (state !== STATE.WALKING || resting) return;
      cancelAnimationFrame(rafId);
      clearTimeout(patrolTimer);
      if (species === "square") squareClearVisual();
      if (species === "baby-dino") babyDinoClearTail();
      mascot.classList.remove("pm-walking");
      mascot.classList.add("pm-dancing");
      setMouth("happy");
      showBubble(t("dance"), 2200);
      spawnConfetti();
      lastCelebrationAt = performance.now();
      emit("dance", {});
      clearTimeout(danceTimer);
      danceTimer = setTimeout(function () {
        mascot.classList.remove("pm-dancing");
        setMouth("neutral");
        if (state === STATE.WALKING) {
          startPatrolSegment();
          mascot.classList.add("pm-walking");
          startLoop();
        }
      }, 2400);
    }

    // ---- #6: bichinhos de outras instâncias se notam quando perto ----
    var selfHandle = {
      getPos: function () {
        return pos;
      },
      getState: function () {
        return state;
      },
      dance: dance,
    };
    REGISTRY.push(selfHandle);

    // ---- #36: observa o conteúdo do próprio gatilho — se mudar
    // enquanto ele está andando por aí, uma reaçãozinha de curiosidade ----
    if (window.MutationObserver) {
      contentObserver = new MutationObserver(function () {
        if (state === STATE.WALKING && !resting && performance.now() > contentCuriosityCooldownUntil) {
          contentCuriosityCooldownUntil = performance.now() + 20000;
          mascot.classList.add("pm-curious");
          setTimeout(function () {
            mascot.classList.remove("pm-curious");
          }, 900);
        }
      });
      anchors.forEach(function (a) {
        contentObserver.observe(a.triggerEl, { childList: true, characterData: true, subtree: true });
      });
    }

    // ---- #16/#49: robustez contra mudanças no DOM feitas por fora ----
    // (a) o elemento onde ele está pisando some: espanto + escolhe outro;
    // (b) o próprio gatilho some de vez: ele não tem mais pra onde
    // voltar, então se desmonta sozinho em vez de ficar flutuando órfão.
    function anchorWasRemoved(node) {
      for (var i = 0; i < anchors.length; i++) {
        if (node === anchors[i].wrapper || (node.contains && node.contains(anchors[i].wrapper))) return true;
      }
      return false;
    }
    if (window.MutationObserver) {
      removalObserver = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var removed = mutations[i].removedNodes;
          for (var j = 0; j < removed.length; j++) {
            var node = removed[j];
            if (node.nodeType !== 1) continue;
            if (standingEl && (node === standingEl || (node.contains && node.contains(standingEl)))) {
              standingEl = null;
              if (state === STATE.WALKING && !resting) {
                setMouth("surprised");
                queueBubble(t("elementGone"), 1400);
                clearTimeout(patrolTimer);
                startJumpTo(pickJumpTarget());
              }
            }
            if (anchorWasRemoved(node) && publicApi) {
              publicApi.destroy();
              return;
            }
          }
        }
      });
      removalObserver.observe(document.body, { childList: true, subtree: true });
    }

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
          // #32: com um grupo grande por perto, uma saudação mais animada.
          var walkingCount = 1;
          for (var k = 0; k < REGISTRY.length; k++) {
            if (REGISTRY[k] !== selfHandle && REGISTRY[k].getState() === STATE.WALKING) walkingCount++;
          }
          showBubble(walkingCount >= 3 ? t("greetCrowd") : t("greet"), 1200);
          emit("greet", {});
          // #30: às vezes, em vez de seguir patrulhando sozinho, vai
          // atrás de quem acabou de cumprimentar por um tempo.
          if (!dormant && Math.random() < 0.3) {
            clearTimeout(patrolTimer);
            startJumpTo({ x: op.x, y: op.y });
          }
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
    publicApi = {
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
      // #21: fala algo específico, sob demanda.
      say: function (text, ms) {
        if (typeof text !== "string" || !text) return;
        if (state === STATE.HIDDEN || state === STATE.PEEKING) return;
        queueBubble(text, ms || 1800);
      },
      // #22: aciona uma reação a partir de um evento externo (de
      // negócio, por exemplo), sem precisar esperar ele decidir sozinho.
      react: function (emotion) {
        if (state === STATE.HIDDEN || state === STATE.PEEKING) return;
        if (emotion === "happy") {
          lastCelebrationAt = performance.now();
          setMouth("happy");
          mascot.classList.add("pm-waving");
          spawnConfetti();
          setTimeout(function () {
            mascot.classList.remove("pm-waving");
            if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
          }, 1200);
        } else if (emotion === "sad") {
          setMouth("sad");
          setTimeout(function () {
            if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
          }, 1400);
        } else if (emotion === "surprised") {
          startle();
        }
        emit("react", { emotion: emotion });
      },
      // #23: o que ele está fazendo agora.
      getMood: function () {
        return state;
      },
      // #42: redimensiona com uma transição suave (crescer/encolher em
      // vez de trocar de tamanho na marra).
      setSize: function (px) {
        if (typeof px !== "number" || px <= 0) return;
        size = px;
        FEET_OFFSET = speciesDef.feetRatio * size;
        SPEED = 105 / Math.max(1, Math.sqrt(size / 44));
        mascot.style.transition = "width 0.3s ease, height 0.3s ease";
        mascot.style.setProperty("--pm-size", size + "px");
        setTimeout(function () {
          mascot.style.transition = "";
        }, 320);
      },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        clearTimeout(peekTimer);
        clearPeekLookTimers();
        clearTimeout(patrolTimer);
        clearTimeout(bubbleTimer);
        clearTimeout(bubbleQueueTimer);
        clearTimeout(armWaveTimer);
        clearTimeout(homesickTimer);
        clearTimeout(mirrorTimer);
        clearTimeout(edgePeekTimer);
        clearTimeout(annoyedTimer);
        clearTimeout(musicTimer);
        clearTimeout(idleLookTimer);
        clearTimeout(blinkTimer);
        clearTimeout(glitchTimer);
        clearTimeout(dinoRoarTimer);
        clearTimeout(zzzTimer);
        clearTimeout(leafTimer);
        clearTimeout(periodCheckTimer);
        clearTimeout(pressTimer);
        clearInterval(idleCheckInterval);
        clearInterval(footstepTimer);
        clearInterval(restingWatchdog);
        clearInterval(greetCheckTimer);
        clearInterval(shyCheckInterval);
        clearInterval(nearMissInterval);
        clearTimeout(danceTimer);
        cancelAnimationFrame(rafId);
        document.removeEventListener("mousemove", onEyeTrackMouseMove);
        document.removeEventListener("mousemove", onDragMove);
        document.removeEventListener("mouseup", onDragEnd);
        document.removeEventListener("touchmove", onTouchMove);
        document.removeEventListener("touchend", onTouchEnd);
        document.removeEventListener("click", onDocumentClick);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        document.removeEventListener("focusin", onFocusIn);
        document.removeEventListener("submit", onFormSubmit, true);
        document.removeEventListener("invalid", onFormInvalid, true);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("scroll", onScrollBottomCheck);
        window.removeEventListener("resize", onWindowResize);
        window.removeEventListener("dragover", onWindowDragOver);
        if (window.visualViewport) window.visualViewport.removeEventListener("resize", onWindowResize);
        if (onWindowError) window.removeEventListener("error", onWindowError);
        if (themeMql && themeMql.removeEventListener) themeMql.removeEventListener("change", applyAmbientAccessories);
        if (contentObserver) contentObserver.disconnect();
        if (removalObserver) removalObserver.disconnect();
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
    return publicApi;
  }
