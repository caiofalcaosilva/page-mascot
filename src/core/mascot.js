import { I18N } from "../i18n.js";
import { SPECIES } from "../species/index.js";
import { REGISTRY } from "../registry.js";
import { requestAttention } from "../features/attention.js";
import { resolveEl, wrapAnchor, elVisible } from "../utils/dom.js";
import { scheduleFrame, cancelFrame } from "./scheduler.js";
import { createAudioEngine } from "./audio.js";
import { createBubbleQueue } from "./bubble.js";
import { createMoodController } from "./mood.js";
import { createSpeciesMovement } from "./species-movement.js";
import { createInputHandling } from "./input.js";
import { createIdleBehaviors } from "./idle.js";
import { createPageEventReactions } from "./page-events.js";
import { createAmbientFx } from "./ambient-fx.js";
import { createEffects } from "./impact-effects.js";
import { createAwarenessReactions } from "./awareness.js";
import { createSensorReactions } from "./sensors.js";
import { createAppearance } from "./appearance.js";
import { createProximityReactions } from "./proximity.js";
import { createTour } from "./tour.js";
import { createAchievements } from "./achievements.js";
import { createAffection } from "./affection.js";
import { createNameEasterEgg } from "../features/name-easter-egg.js";
import { createTabPresence } from "./tab-sync.js";

// ---- funções puras de física/matemática, extraídas pra fora do
// closure de createMascot só pra ficarem testáveis isoladamente (ver
// test/) — continuam sendo usadas exatamente como antes por todo o
// resto deste arquivo, via escopo de módulo. ----
export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
export function shadeColor(hex, amt) {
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
// #bouncyJump: pulo pelo ar comum (um arco único e suave) vs. quique
// de bola (3 saltos de altura decrescente) — usado por species com
// bouncyJump:true (hoje só circle), pra lacunas grandes demais pra
// rolar (ver canRollAcross em species-movement.js). Também extraída
// pra fora do closure (recebe tudo que antes lia de fora como
// parâmetros) só pra ficar testável isoladamente.
export function jumpArcHeight(tt, ctx) {
  var jumpSmooth = ctx.jumpSmooth;
  var species = ctx.species;
  var speciesDef = ctx.speciesDef;
  var size = ctx.size;
  var amp0 = jumpSmooth ? 12 : 46;
  // Espécies que flutuam livre (ghost/ufo) nunca fazem um arco de
  // verdade — mesmo nos poucos caminhos que ainda usam STATE.JUMPING
  // de verdade (ir pra casa, soltar depois de arrastado, recuperação
  // de scroll), elas só balançam suavemente pra cima e pra baixo, como
  // se estivessem flutuando o percurso inteiro.
  if (species === "ghost" || species === "ufo" || species === "fish-in-bubble") return Math.sin(tt * Math.PI * 4) * size * 0.08;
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

export function createMascot(triggers, opts) {
    // ---- #acessibilidade: só checado uma vez, aqui na criação — se o
    // usuário ligar "reduzir movimento" no SO DEPOIS que a instância já
    // existe, ela continuaria andando normalmente (só desliga ANTES de
    // existir qualquer listener/timer). reducedMotionMql ouve essa
    // mudança ao vivo: assim que a preferência vira "reduce" em pleno
    // uso, a instância se destrói por completo (mesmo resultado final
    // de nunca ter sido criada) — não tenta recriar a instância se a
    // preferência for desligada de novo depois, pelo mesmo motivo que
    // o README documenta isso como "desliga o recurso inteiro": uma vez
    // desligado, fica desligado até a página recarregar. ----
    var reducedMotionMql = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    if (reducedMotionMql && reducedMotionMql.matches) {
      return {
        emerge: function () {},
        hide: function () {},
        destroy: function () {},
        getStats: function () {
          return { pokes: 0, drags: 0, emerges: 0, throws: 0, wakes: 0, lies: 0 };
        },
        getAffection: function () {
          return { score: 0, tier: 0 };
        },
        setMuted: function () {
          return true;
        },
        isMuted: function () {
          return true;
        },
        setVolume: function () {
          return 0;
        },
        getVolume: function () {
          return 0;
        },
        say: function () {},
        react: function () {},
        getMood: function () {
          return "hidden";
        },
        setSize: function () {},
        getPosition: function () {
          return { x: 0, y: 0 };
        },
        moveTo: function () {},
        startTour: function () {},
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
    // ---- hook de integração: avisa ANTES de destroy() começar a
    // desmontar qualquer coisa, pra quem integra salvar estado (ex.
    // posição atual via getPosition()) antes da instância sumir ----
    var onBeforeDestroy = typeof opts.onBeforeDestroy === "function" ? opts.onBeforeDestroy : null;
    // ---- #acessibilidade: diferente de prefers-reduced-motion (que já
    // desliga o recurso inteiro, ver topo desta função), esta opção é
    // cirúrgica — desliga só os efeitos "estroboscópicos" (troca rápida
    // de opacidade/cor, tipo o glitch do robot e o pisca-pisca de
    // atenção da aba), mantendo o resto do movimento normal (andar,
    // pular etc.) intacto. ----
    var reducedFlash = !!opts.reducedFlash;
    // ---- #tour: modo "tour guiado" — ver tour.js pro formato exato
    // e a justificativa da escolha (array de { selector, message },
    // em vez de um atributo data-pm-tour-step no HTML). ----
    var tourSteps = Array.isArray(opts.tour) ? opts.tour : [];
    // ---- #linha-de-mira: options.dragGuide — booleana, padrão false
    // (desligada), só desenha a linha pontilhada enquanto
    // state===DRAGGING quem ligar explicitamente (ver input.js). ----
    var dragGuide = !!opts.dragGuide;
    // ---- #easter-egg-nome: nome configurável só pra essa instância —
    // ver features/name-easter-egg.js. Sem opts.name, fica desligado. ----
    var mascotName = typeof opts.name === "string" ? opts.name : null;
    // ---- #física-de-arremesso: multiplicador de intensidade da física
    // de arremesso (gravidade e sensibilidade do flick pra ativá-la —
    // ver THROW_GRAVITY/THROW_MIN_SPEED mais abaixo/em input.js).
    // Padrão 1 (comportamento de sempre); valor inválido é ignorado
    // (cai no padrão); clampado a uma faixa razoável pra nunca virar
    // física quebrada (gravidade zero/infinita, ou impossível de
    // arremessar) nem num valor extremo digitado por engano. ----
    var throwIntensity =
      typeof opts.throwIntensity === "number" && !isNaN(opts.throwIntensity) ? clamp(opts.throwIntensity, 0.25, 3) : 1;

    // ---- âncora(s): o(s) elemento(s) marcado(s) como gatilho ----
    var NATIVE_INTERACTIVE_TAGS = { A: 1, BUTTON: 1, INPUT: 1, SELECT: 1, TEXTAREA: 1 };
    var anchors = triggers.map(function (el) {
      var wrapperEl = wrapAnchor(el);
      var originalCursor = el.style.cursor;
      el.style.cursor = "pointer";
      // ---- #acessibilidade: o README documenta qualquer elemento como
      // gatilho válido (ex. <img>/<div>) — sem isso, só elementos já
      // nativamente interativos (<a href>/<button>/...) seriam
      // alcançáveis por teclado; o resto só reagia a clique de
      // mouse/touch. <a>/<button>/<input>/<select>/<textarea>, e
      // qualquer elemento que já tenha tabindex/role próprio (decisão
      // do integrador), ficam como estão; os demais ganham
      // tabindex="0" + role="button" (desfeito em destroy()) pra virar
      // focável, e o keydown logo abaixo trata Enter/Espaço. ----
      var isNativeInteractive =
        NATIVE_INTERACTIVE_TAGS.hasOwnProperty(el.tagName) || el.hasAttribute("tabindex") || el.hasAttribute("role");
      var addedTabIndex = false;
      var addedRole = false;
      if (!isNativeInteractive) {
        el.setAttribute("tabindex", "0");
        el.setAttribute("role", "button");
        addedTabIndex = true;
        addedRole = true;
      }
      return {
        triggerEl: el,
        wrapper: wrapperEl,
        originalCursor: originalCursor,
        addedTabIndex: addedTabIndex,
        addedRole: addedRole,
      };
    });
    function activeAnchor() {
      for (var i = 0; i < anchors.length; i++) {
        if (elVisible(anchors[i].triggerEl)) return anchors[i];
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
    // ---- #acessibilidade: sem aria-live, um leitor de tela nunca
    // percebe as mudanças de aria-label que updateAria()/say() fazem
    // depois (o elemento não é focável, então nada o levaria a reler o
    // label sozinho). role="status" + aria-live="polite" fazem o
    // próprio navegador anunciar cada mudança, sem interromper o que o
    // usuário estiver fazendo (equivalente a "assertive" seria
    // agressivo demais pra um elemento puramente decorativo). ----
    mascot.setAttribute("role", "status");
    mascot.setAttribute("aria-live", "polite");
    mascot.style.setProperty("--pm-size", size + "px");
    // ---- #carnaval/#natal/#tesouro: acessórios extras além de
    // ".pm-costume" (hat genérico já existente) — a máscara de Carnaval
    // e o laço+sino de Natal são SVG inline em pixel art (não divs com
    // CSS gradient/clip-path como o chapéu, porque uma máscara com
    // buracos de olho e um sino com badalo pedem mais detalhe que um
    // clip-path simples dá de forma legível); ".pm-treasure" segue o
    // mesmo padrão div+pseudo-elemento do chapéu (ver CSS), só que como
    // acessório independente da fantasia sazonal. ----
    mascot.innerHTML =
      '<div class="pm-bubble"></div>' +
      '<div class="pm-costume"><i class="pm-costume-trim"></i></div>' +
      '<div class="pm-treasure"><i class="pm-treasure-trim"></i></div>' +
      '<svg class="pm-carnival-mask" viewBox="0 0 98 42">' +
      '<rect class="pm-mask-gold" x="14" y="0" width="14" height="14"/>' +
      '<rect class="pm-mask-gold" x="70" y="0" width="14" height="14"/>' +
      '<rect class="pm-mask-purple" x="0" y="14" width="14" height="14"/>' +
      '<rect class="pm-mask-purple" x="14" y="14" width="14" height="14"/>' +
      '<rect class="pm-mask-gold" x="42" y="14" width="14" height="14"/>' +
      '<rect class="pm-mask-purple" x="70" y="14" width="14" height="14"/>' +
      '<rect class="pm-mask-purple" x="84" y="14" width="14" height="14"/>' +
      '<rect class="pm-mask-purple" x="14" y="28" width="14" height="14"/>' +
      '<rect class="pm-mask-purple" x="28" y="28" width="14" height="14"/>' +
      '<rect class="pm-mask-gold" x="42" y="28" width="14" height="14"/>' +
      '<rect class="pm-mask-purple" x="56" y="28" width="14" height="14"/>' +
      '<rect class="pm-mask-purple" x="70" y="28" width="14" height="14"/>' +
      "</svg>" +
      '<svg class="pm-christmas-bow" viewBox="0 0 40 30">' +
      '<rect class="pm-bow-red" x="15" y="0" width="10" height="5"/>' +
      '<rect class="pm-bow-red" x="10" y="5" width="20" height="5"/>' +
      '<rect class="pm-bow-red" x="5" y="10" width="10" height="5"/>' +
      '<rect class="pm-bow-red" x="25" y="10" width="10" height="5"/>' +
      '<rect class="pm-bow-red" x="5" y="15" width="10" height="5"/>' +
      '<rect class="pm-bow-red" x="25" y="15" width="10" height="5"/>' +
      '<rect class="pm-bow-red" x="10" y="20" width="20" height="5"/>' +
      '<rect class="pm-bow-red" x="15" y="25" width="10" height="5"/>' +
      '<rect class="pm-bow-knot" x="15" y="10" width="10" height="10"/>' +
      "</svg>" +
      '<svg class="pm-christmas-bell" viewBox="0 0 30 40">' +
      '<rect class="pm-bell-gold" x="10" y="0" width="10" height="5"/>' +
      '<rect class="pm-bell-gold" x="10" y="5" width="10" height="5"/>' +
      '<rect class="pm-bell-gold" x="5" y="10" width="20" height="5"/>' +
      '<rect class="pm-bell-gold" x="0" y="15" width="30" height="5"/>' +
      '<rect class="pm-bell-gold" x="0" y="20" width="30" height="5"/>' +
      '<rect class="pm-bell-gold" x="0" y="25" width="30" height="5"/>' +
      '<rect class="pm-bell-gold" x="5" y="30" width="20" height="5"/>' +
      '<rect class="pm-bell-clapper" x="12" y="35" width="6" height="5"/>' +
      "</svg>" +
      speciesDef.svg;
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
    // Toda espécie tem 1 só ".pm-eyes" (hoje nenhuma tem mais de 1
    // cabeça). setEyesTransform/setEyesTransition aplicam em todos de
    // uma vez — se alguma espécie futura tiver 2+ cabeças, cada uma com
    // seu próprio ".pm-eyes", olhar pro cursor/piscar/espiar/dançar já
    // continuariam idênticos entre elas sem nenhuma mudança aqui; só
    // idleLookStep() trata esse caso diferente, pra cada cabeça vagar
    // sozinha quando ninguém mexe o mouse (ver lá).
    var eyesGroups = mascot.querySelectorAll(".pm-eyes");
    function setEyesTransform(tr) {
      for (var i = 0; i < eyesGroups.length; i++) eyesGroups[i].style.transform = tr;
    }
    function setEyesTransition(tr) {
      for (var i = 0; i < eyesGroups.length; i++) eyesGroups[i].style.transition = tr;
    }
    var speciesTorso = mascot.querySelector(".pm-torso");
    var circleSpinEl = mascot.querySelector(".pm-circle-spin");
    // ---- #chapeu-acompanha-giro: chapéu/máscara de Carnaval/laço e
    // sino de Natal/coroa do tesouro são DIVs/SVGs FORA do ".pm-svg"
    // (ver comentário de ".pm-costume" no CSS) — giram em torno do
    // centro do CORPO, não do próprio, em svgSpinSet mais abaixo.
    var headAccessoryEls = mascot.querySelectorAll(
      ".pm-costume, .pm-carnival-mask, .pm-christmas-bow, .pm-christmas-bell, .pm-treasure"
    );
    var dinoTailEl = mascot.querySelector(".pm-tail");
    var slimeBodyEl = mascot.querySelector(".pm-slime-body");
    var cactoBodyEl = mascot.querySelector(".pm-cacto-body");

    // ---- #12: fantasia sazonal, aniversário, tema escuro/coruja
    // noturna: isolados em appearance.js ----
    var appearance = createAppearance({ mascot: mascot, opts: opts });
    var isBirthdayToday = appearance.isBirthdayToday;
    var applyAmbientAccessories = appearance.applyAmbientAccessories;

    var STATE = {
      HIDDEN: "hidden",
      PEEKING: "peeking",
      LAUNCHING: "launching",
      WALKING: "walking",
      JUMPING: "jumping",
      FALLING: "falling",
      DRAGGING: "dragging",
      RETURNING: "returning",
      THROWN: "thrown",
    };
    var state = STATE.HIDDEN;
    // Getter/setter só pra quem mora em outro módulo (ver input.js):
    // o resto do arquivo continua lendo/escrevendo "state" direto,
    // como sempre — mudar isso tudo pra função só pra manter uma
    // única convenção não trazia benefício nenhum, só risco.
    function getState() {
      return state;
    }
    function setState(v) {
      state = v;
    }
    var resting = false;
    // Getter/setter só pra quem mora em outro módulo (ver idle.js): o
    // resto do arquivo continua lendo/escrevendo "resting" direto.
    function isResting() {
      return resting;
    }
    function setResting(v) {
      resting = v;
    }
    var mirrorActive = false;
    function getMirrorActive() {
      return mirrorActive;
    }
    function setMirrorActive(v) {
      mirrorActive = v;
    }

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
    function getEdge() {
      return edge;
    }
    function setEdge(v) {
      edge = v;
    }
    var patrolCount = 0;
    var patrolLimit = 2;
    var lastHiddenAt = 0;
    var lastMouseMove = 0;
    function touchMouseActivity() {
      lastMouseMove = performance.now();
    }
    function getLastMouseMove() {
      return lastMouseMove;
    }
    // Lidas fora de idle.js também (fugir do cursor, modo "arisco",
    // mira do magnetic) — por isso ficam aqui, não dentro do módulo.
    var lastMouseX = 0;
    var lastMouseY = 0;
    function setMouseXY(x, y) {
      lastMouseX = x;
      lastMouseY = y;
    }
    function getMouseXY() {
      return { x: lastMouseX, y: lastMouseY };
    }
    // ---- #8: "lies" conta quantas mentirinhas inofensivas ele já
    // contou nesta instância (ver cheekyLieTimer mais abaixo) ----
    var stats = { pokes: 0, drags: 0, emerges: 0, throws: 0, wakes: 0, lies: 0 };

    // ---- vários setTimeout "cosméticos" de vida curta (ex.: tirar uma
    // classe de volta alguns ms/s depois) espalhados pelo arquivo não
    // tinham variável própria, fugindo do padrão do resto do arquivo
    // (toda a família "*Timer" é guardada e limpa em destroy()).
    // Inofensivo hoje (o nó já estaria fora do DOM), mas inconsistente
    // — cosmeticTimers/trackCosmetic() cobre todos eles com uma linha
    // só, em vez de dar variável própria a cada um. ----
    var cosmeticTimers = [];
    function trackCosmetic(id) {
      cosmeticTimers.push(id);
      return id;
    }
    var patrolTimer = null;
    function stopPatrol() {
      clearTimeout(patrolTimer);
    }
    var homesickTimer = null;
    var edgePeekTimer = null;
    var cheekyLieTimer = null;
    var hiccupTimer = null;
    var footstepTimer = null;
    var greetCheckTimer = null;
    var greetCooldownUntil = 0;
    var danceTimer = null;
    // ---- #item3-áudio: depois de ~4min acordado/visível sem parar, a
    // trilha ganha uma leve variação rítmica ("craqueado"/relaxado de
    // tanto tempo acordado) — ver AWAKE_VARIATION_MS logo abaixo, e
    // audio.setLongSession() em audio.js. Reiniciado a cada emerge(),
    // zerado em finishReturn()/destroy() (mesmo padrão de limpeza dos
    // outros timers deste arquivo). ----
    var awakeVariationTimer = null;

    // ---- estado das novas reações de comportamento (lista de 50 ideias) ----
    var standingEl = null; // elemento em que ele está pisando agora, se algum
    var lastLandingEl = null; // último elemento escolhido, pra não repetir
    var visitCounts = typeof WeakMap !== "undefined" ? new WeakMap() : null;
    var lastCelebrationAt = 0;
    function getLastCelebrationAt() {
      return lastCelebrationAt;
    }
    var pressStartPos = null;
    var footprintOnLeft = false;
    var lastPeriodBucket = null;
    function getLastPeriodBucket() {
      return lastPeriodBucket;
    }
    function setLastPeriodBucket(v) {
      lastPeriodBucket = v;
    }
    var contentObserver = null;
    var removalObserver = null;
    var focusFollowCooldownUntil = 0;
    var contentCuriosityCooldownUntil = 0;
    var publicApi = null;
    var destroyed = false;
    // Instâncias além desse número só ficam disponíveis (clicável,
    // espiada) mas não entram na deambulação "de enfeite" (aceno,
    // espelho, volta sozinha etc.) — sem isso, uma página com dezenas de
    // gatilhos acumularia timers demais.
    var dormant = REGISTRY.length >= maxInstances;

    // ---- #26-viewport: dois motivos independentes pra "zerar timers
    // por completo" — aba em segundo plano (document.hidden) e, agora,
    // o elemento-alvo ter saído da área visível da tela atual por
    // scroll (ver IntersectionObserver em page-events.js). Dois
    // booleans simples em vez de um estado só, porque os dois motivos
    // têm ciclos de vida independentes e só devem compor por "OU" pra
    // pausar e por "NEM um nem outro" pra retomar — ver
    // pauseAllActivity/resumeAllActivityIfNeeded/updatePauseState
    // logo abaixo. ----
    var tabHidden = document.hidden;
    var offViewport = false;

    var rafId = null;
    function getRafId() {
      return rafId;
    }
    var lastFrame = null;
    var jumpFrom = { x: 0, y: 0 };
    var jumpStart = 0;
    var jumpDuration = 450;
    var jumpArriveCallback = null;
    // ---- #square-squash-pouso: distância (hypot de dx/dy, igual o
    // resto do pulo) do último startJumpTo() — usada só pro square
    // decidir, no instante do pouso, se foi uma queda "alta" o
    // bastante (lacuna grande demais pra rolar, ver canRollAcross em
    // species-movement.js) pra merecer o squash de impacto, em vez de
    // um pouso normal/baixo. ----
    var lastJumpDist = 0;
    var SQUARE_SQUASH_DIST_RATIO = 3; // pulo com dist >= size*3 conta como "queda alta"
    var returnFrom = { x: 0, y: 0 };
    var returnStart = 0;
    var returnDuration = 850;
    // ---- #26-sem-prisão-fora-da-tela: pulo/queda/retorno/arremesso
    // são exatamente as animações que levam o mascote de volta pra
    // uma posição visível (ver handleScrollCheck em page-events.js,
    // que decide pular/cair quando o scroll deixa o mascote fora da
    // tela) — pausar o quadro em andamento no meio de uma dessas (aba
    // em segundo plano, ou o próprio mascote cruzando a borda da área
    // visível ENQUANTO ainda está voando pra algum lugar) o deixava
    // congelado a meio caminho, sem nenhum rAF rodando. Sem o
    // IntersectionObserver notar de novo uma mudança de interseção
    // bem naquele ponto exato (o que podia nunca acontecer, se o
    // usuário continuasse rolando pra longe dali), ele ficava preso
    // ali pra sempre. Por isso pauseAllActivity() abaixo NUNCA cancela
    // o quadro dessas quatro animações — elas sempre terminam de
    // verdade, não importa a visibilidade da aba/viewport nesse meio
    // tempo — e jumpFlightKeptAlive avisa resumeLoopIfNeeded() que não
    // há nada pra retomar nesse caso (o loop nunca parou).
    var jumpFlightKeptAlive = false;

    // ---- #física-de-arremesso: velocidade de verdade ao soltar o
    // arrasto (ver startThrow/throwStep mais abaixo) ----
    var throwVX = 0;
    var throwVY = 0;
    var throwLastTs = 0;
    var throwPeakImpact = 0;
    var throwSpinDeg = 0;

    function randomFrom(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    }
    function clampX(x) {
      return clamp(x, 10, window.innerWidth - 10 - size);
    }
    function isNearMascot(el, maxDist) {
      if (!el || !el.getBoundingClientRect) return false;
      var r = el.getBoundingClientRect();
      var mr = mascot.getBoundingClientRect();
      var d = Math.hypot(r.left + r.width / 2 - (mr.left + mr.width / 2), r.top + r.height / 2 - (mr.top + mr.height / 2));
      return d < maxDist;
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
      "pm-costume-carnival",
      "pm-costume-christmas",
      // #tesouro: acessório temporário "achado" ao pousar num elemento
      // marcado com data-pm-treasure (ver checkTreasure()) — é estado
      // independente da máquina de estados principal, igual a
      // humor/fantasia acima, por isso precisa estar aqui também.
      "pm-treasure-found",
      "pm-dancing",
      "pm-theme-dark",
      "pm-night-owl",
      // #slime-splat: reação de "splat" ao ser cutucado (ver
      // slimeSplatImpact em species-movement.js). A cutucada sempre
      // encadeia um pulinho (startJumpTo) na mesma chamada, cujo
      // setClasses() reconstrói o className do zero — sem estar aqui,
      // a classe seria apagada antes de qualquer frame pintar o splat.
      "pm-splatting",
      // #bubble-squeeze: mesmo motivo do pm-splatting acima, só que
      // pro "quase estourar" do fish-in-bubble (ver bubbleSqueezeImpact
      // em species-movement.js).
      "pm-bubble-squeezing",
      // A classe da espécie é fixa pra vida toda da instância, mas
      // setClasses() reconstrói mascot.className do zero a cada
      // transição de estado — sem estar aqui, ela se perderia no
      // primeiro pulo/queda/etc. e o bichinho voltaria a ser o clássico
      // visualmente (perderia a arte e a cor secundária certas).
      "pm-species-" + species,
      // ---- #ideias-fora-da-caixa: estados ambientais/de longa duração
      // (não a máquina de estados principal) que também precisam
      // sobreviver a qualquer setClasses() no meio do caminho —
      // #9 (rancor por abuso), #14 (lanterna no escuro), #16
      // (câmuflagem), #18 (conexão lenta), #19 (bateria fraca), #25
      // (sujeira de negligência, 3 estágios) e #32 (letras grandes de
      // acessibilidade).
      "pm-sulking",
      "pm-lantern",
      "pm-camouflaged",
      "pm-laggy",
      "pm-low-battery",
      "pm-grimy-1",
      "pm-grimy-2",
      "pm-grimy-3",
      "pm-big-letters",
    ];
    function setClasses(extra) {
      var sticky = STICKY_CLASSES.filter(function (c) {
        return mascot.classList.contains(c);
      });
      mascot.className = "pm-mascot" + (extra ? " " + extra : "") + (sticky.length ? " " + sticky.join(" ") : "");
      updateAria();
    }

    // ---- #acessibilidade: aria-label dinâmico pro elemento raiz,
    // descrevendo pra leitores de tela o que ele está fazendo agora.
    // Chamada por setClasses() (acima) — o mesmo ponto único por onde
    // passa toda transição de estado visual já existente no arquivo —
    // em vez de um sistema de rastreamento de estado próprio e
    // paralelo. Escondido/espiando não tem o que anunciar (ele nem
    // está "disponível" de verdade pra quem usa leitor de tela), por
    // isso some da árvore de acessibilidade (aria-hidden) nesses dois
    // estados, igual já fazia desde a criação do elemento. ----
    function updateAria() {
      if (state === STATE.HIDDEN || state === STATE.PEEKING) {
        mascot.setAttribute("aria-hidden", "true");
        mascot.removeAttribute("aria-label");
        return;
      }
      mascot.removeAttribute("aria-hidden");
      var label;
      if (resting) label = t("ariaSleeping");
      else if (state === STATE.DRAGGING) label = t("ariaDragging");
      else if (state === STATE.LAUNCHING) label = t("ariaEmerging");
      else if (state === STATE.RETURNING) label = t("ariaReturning");
      else if (state === STATE.THROWN) label = t("ariaThrown");
      else label = t("ariaWalking"); // WALKING, JUMPING, FALLING
      mascot.setAttribute("aria-label", label);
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

    // ---- #48: consciência de efemeridade — detecta se o localStorage
    // foi limpo (ex.: "Clear site data" do DevTools, ou o próprio
    // usuário apagando dados do site) ENQUANTO a aba continua aberta,
    // não só comparando com a PRÓXIMA visita (isso o hasSeenBefore
    // acima já cobre). sessionStorage sobrevive a um localStorage.
    // clear() (são APIs independentes) — guarda ali um "espero achar
    // isto comparando com este valor"; se o mesmo canário sumir ou
    // mudar no localStorage sem o sessionStorage ter sido mexido
    // junto, é sinal de que algo o apagou por baixo dele nesta mesma
    // sessão.
    var CANARY_KEY = "page-mascot:canary:" + storageKeySuffix;
    var canaryValue = null;
    var amnesiaCheckTimer = null;
    try {
      if (rememberSeen && window.localStorage && window.sessionStorage) {
        canaryValue = sessionStorage.getItem(CANARY_KEY);
        if (!canaryValue) {
          canaryValue = Date.now().toString(36) + Math.random().toString(36).slice(2);
          sessionStorage.setItem(CANARY_KEY, canaryValue);
        }
        localStorage.setItem(CANARY_KEY, canaryValue);
        amnesiaCheckTimer = setInterval(function () {
          if (state !== STATE.WALKING || resting || !canaryValue) return;
          var stillThere;
          try {
            stillThere = localStorage.getItem(CANARY_KEY);
          } catch (e) {
            return;
          }
          if (stillThere !== canaryValue) {
            setMouth("surprised");
            bubble.show(randomFrom(dict.amnesiaConfusion), 2200);
            try {
              localStorage.setItem(CANARY_KEY, canaryValue);
            } catch (e) {
              /* ignora */
            }
          }
        }, 5000);
      }
    } catch (e) {
      /* localStorage/sessionStorage indisponíveis — segue sem esse sinal */
    }

    // ---- #conquistas: contadores simples (pokes/drags/throws/wakes,
    // todos em "stats") persistidos em localStorage sob o MESMO
    // prefixo/convenção de STORAGE_KEY/MUTE_KEY acima, e sincronizados
    // entre abas da mesma origem via BroadcastChannel (ver tab-sync.js,
    // usado por dentro de achievements.js) — ver lista completa e
    // justificativa em achievements.js/README. Criado aqui, antes de
    // idle.js/input.js (que avisam checkAchievements() a cada
    // cutucada/soneca/arremesso), e destruído em destroy() mais abaixo. ----
    var achievements = createAchievements({
      mascot: mascot,
      stats: stats,
      lang: lang,
      storageKeySuffix: storageKeySuffix,
    });
    function checkAchievements() {
      achievements.checkAll();
    }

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

    // ---- #item3-áudio: quanto tempo (em ms) emergido/visível sem
    // parar até a trilha de fundo ganhar a variação rítmica sutil de
    // "craqueado de tanto tempo acordado" (ver awakeVariationTimer,
    // audio.setLongSession()). Escondê-lo e emergir de novo reinicia a
    // contagem. ----
    var AWAKE_VARIATION_MS = 4 * 60 * 1000;

    // ---- áudio: tudo sintetizado na hora (osciladores 8-bit), sem
    // nenhum arquivo de música/som de terceiros. Motor isolado em
    // audio.js; "isMuted" é injetado como função pra não duplicar o
    // estado "muted" (quem manda nele continua sendo só esta instância,
    // via a API pública setMuted/isMuted e a persistência abaixo). ----
    var audio = createAudioEngine({
      sound: SOUND,
      musicNotes: musicNotes,
      musicEnabled: musicEnabled,
      volume: volume,
      isMuted: function () {
        return muted;
      },
    });
    // ---- #15: passinhos, só enquanto andando de verdade ----
    function footstepTick() {
      if (mascot.classList.contains("pm-walking") && !resting) audio.sfxStep();
    }
    footstepTimer = setInterval(footstepTick, 300);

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

    // ---- #fixed-trigger: usa o rect do próprio triggerEl, não do
    // ".pm-anchor" que o envolve — pra um gatilho com position:fixed,
    // o wrapper (sem position própria) some do fluxo normal e fica
    // preso onde foi inserido no DOM, enquanto o triggerEl em si
    // continua refletindo a posição visual real na tela. Pro caso
    // comum (gatilho sem position especial) os dois rects são
    // idênticos, já que .pm-anchor não tem padding/borda própria. ----
    function homeSpot() {
      var r = rectPage(activeAnchor().triggerEl);
      return { x: r.left + r.width / 2 - size / 2, y: r.top - 8 };
    }

    function applyPos() {
      mascot.style.left = pos.x + "px";
      mascot.style.top = pos.y + "px";
    }
    // ---- #performance: centro do mascote em coordenadas de viewport,
    // sem nenhum mascot.getBoundingClientRect() (que force layout —
    // caro se chamado num setInterval fora de sincronia com o rAF que
    // escreve applyPos(), especialmente com várias instâncias andando
    // ao mesmo tempo). pos.x/pos.y já são coordenadas de página (ver
    // rectPage() acima, mesma convenção); size é o próprio lado do
    // elemento (sem borda/padding, ver --pm-size no CSS) — subtrair
    // scrollX/scrollY dá exatamente o que getBoundingClientRect()
    // devolveria, mas só é válido enquanto o mascote está direto sob
    // <body> com left/top em pixel (ver emerge()/hide()), que é
    // precisamente o único período em que proximity.js precisa disso. ----
    function getViewportCenter() {
      return { x: pos.x - window.scrollX + size / 2, y: pos.y - window.scrollY + size / 2 };
    }

    function faceTowards(dx) {
      if (dx < -1) mascot.classList.add("pm-facing-left");
      else if (dx > 1) mascot.classList.remove("pm-facing-left");
    }

    // ---- #giro-sem-perder-direção: queda de recuperação por scroll e
    // voo/pouso do arremesso giram o <svg> inteiro escrevendo só
    // "rotate(...)" nele — como um transform inline sempre vence a
    // classe .pm-facing-left (que só aplica scaleX(-1) via CSS), a
    // direção visual sumia enquanto o giro estivesse ativo. circle já
    // tem uma camada própria de giro (.pm-circle-spin, ver spinByDelta
    // em species-movement.js) que não briga com o flip por estar num
    // elemento FILHO de .pm-svg, não o próprio — pra ela o giro vai
    // sempre ali (e nunca mais no .pm-svg, evitando também o "salto"
    // de quando o giro acumulado do arremesso não resincronizava com
    // o círculo ao acordar); as demais espécies, sem essa camada
    // própria, incluem o flip na própria string do transform. ----
    // ---- #chapeu-acompanha-giro: enquanto o giro ficava só no
    // .pm-svg, chapéu/máscara/laço/coroa (fora dele, ver
    // headAccessoryEls acima) continuavam parados na posição de
    // "corpo em pé" — pareciam flutuar soltos num canto qualquer
    // assim que o corpo tombava de verdade (arremesso, queda de
    // recuperação por scroll). circle fica de fora (só o
    // circleSpinEl, textura FILHA do svg, gira — o contorno nunca
    // tomba, então o chapéu nem precisa acompanhar nada). A origem do
    // giro de cada acessório (o centro do CORPO, bem mais abaixo do
    // que o próprio centro dele) é medida uma única vez por giro, não
    // a cada quadro — senão força layout síncrono a cada chamada,
    // ~60x/s durante o voo. ----
    var spinAccessoryReady = false;
    function syncSpinAccessoryOrigins() {
      if (spinAccessoryReady || !headAccessoryEls.length) return;
      spinAccessoryReady = true;
      var mr = mascot.getBoundingClientRect();
      var mascotCenterY = mr.top + mr.height / 2;
      for (var i = 0; i < headAccessoryEls.length; i++) {
        var el = headAccessoryEls[i];
        var r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue; // display:none — não está em uso agora
        el.style.transformOrigin = "50% " + (mascotCenterY - r.top) + "px";
        el.setAttribute("data-pm-spinning", "1");
      }
    }
    function svgSpinSet(deg) {
      if (circleSpinEl) {
        circleSpinEl.style.transform = "rotate(" + deg + "deg)";
      } else {
        mascotSvg.style.transform =
          "scaleX(" + (mascot.classList.contains("pm-facing-left") ? -1 : 1) + ") rotate(" + deg + "deg)";
        syncSpinAccessoryOrigins();
        for (var i = 0; i < headAccessoryEls.length; i++) {
          var el = headAccessoryEls[i];
          if (el.getAttribute("data-pm-spinning") === "1") {
            el.style.transform = "translateX(-50%) scaleX(var(--pm-flip)) rotate(" + deg + "deg)";
          }
        }
      }
    }
    function svgSpinSetTransition(css) {
      (circleSpinEl || mascotSvg).style.transition = css;
      for (var i = 0; i < headAccessoryEls.length; i++) {
        if (headAccessoryEls[i].getAttribute("data-pm-spinning") === "1") headAccessoryEls[i].style.transition = css;
      }
    }
    function svgSpinClear() {
      mascotSvg.style.transition = "";
      mascotSvg.style.transform = "";
      if (circleSpinEl) {
        circleSpinEl.style.transition = "";
        circleSpinEl.style.transform = "";
      }
      spinAccessoryReady = false;
      for (var i = 0; i < headAccessoryEls.length; i++) {
        headAccessoryEls[i].style.transition = "";
        headAccessoryEls[i].style.transform = "";
        headAccessoryEls[i].style.transformOrigin = "";
        headAccessoryEls[i].removeAttribute("data-pm-spinning");
      }
    }

    // ---- balão de fala, com fila: isolado em bubble.js ----
    var bubble = createBubbleQueue({
      bubbleEl: bubbleEl,
      sfxBubble: audio.sfxBubble,
      // reducedFlash também cobre o pisca-pisca de título/favicon da
      // aba (ver requestAttention em features/attention.js): não é tão
      // "estroboscópico" quanto o glitch do robot (só acontece com a
      // aba em segundo plano), mas ainda é uma troca rápida e repetida
      // de ícone/título que pode incomodar ao voltar pra aba — por
      // isso a opção cirúrgica desliga os dois, sem precisar que quem
      // já desligou só attentionAlert (por outro motivo) mude nada.
      attentionAlert: attentionAlert && !reducedFlash,
      // ---- #acessibilidade: toda vez que ele tem algo a "dizer", o
      // aria-label do elemento raiz passa a anunciar o texto do balão
      // pra leitor de tela; ao esconder o balão (fim do autoHide ou
      // hide() explícito), volta a refletir o estado de movimento
      // atual (ver updateAria em mascot.js). ----
      onShow: function (text) {
        mascot.removeAttribute("aria-hidden");
        mascot.setAttribute("aria-label", t("ariaTalkingPrefix") + text);
      },
      onHide: function () {
        updateAria();
      },
    });

    // ---- #afeto: contador de afeto/amizade persistido em localStorage
    // (mesma convenção de chave de achievements.js), com patamares que
    // desbloqueiam frases exclusivas e, no mais alto, um mini-diálogo
    // sim/não no balão — ver affection.js pro critério de pontuação e
    // os patamares exatos. Criado logo depois do bubble (precisa dele
    // pra anunciar patamar/perguntar) e antes de input.js (que soma
    // pontos a cada cutucada/carinho/high-five). ----
    var affection = createAffection({
      lang: lang,
      dict: dict,
      storageKeySuffix: storageKeySuffix,
      bubble: bubble,
      randomFrom: randomFrom,
    });

    // ---- #11/#2: expressões (boca) e "saco cheio" de cutucada:
    // isolado em mood.js ----
    var mood = createMoodController({ mascot: mascot, audio: audio });
    var setMouth = mood.setMouth;
    var registerPoke = mood.registerPoke;

    // ---- efeitos de impacto sem estado próprio (partículas, confete,
    // tropeço, susto de clique fora dele): isolados em impact-effects.js ----
    function callWakeFromResting() {
      wakeFromResting();
    }
    var effects = createEffects({
      mascot: mascot,
      STATE: STATE,
      getState: getState,
      isResting: isResting,
      wakeFromResting: callWakeFromResting,
      setMouth: setMouth,
      emit: emit,
      audio: audio,
      bubble: bubble,
      dict: dict,
      randomFrom: randomFrom,
      isOwnElement: isOwnElement,
      touchMouseActivity: touchMouseActivity,
    });
    var spawnParticles = effects.spawnParticles;
    var spawnConfetti = effects.spawnConfetti;
    var playStumble = effects.playStumble;
    var startle = effects.startle;

    // ---- reações à proximidade do cursor fora do próprio corpo
    // (arisco #31, quase-caiu #3, esquiva de drag-and-drop #9):
    // isoladas em proximity.js ----
    var proximity = createProximityReactions({
      mascot: mascot,
      STATE: STATE,
      getState: getState,
      isResting: isResting,
      setMouth: setMouth,
      emit: emit,
      bubble: bubble,
      dict: dict,
      randomFrom: randomFrom,
      shy: shy,
      startJumpTo: startJumpTo,
      pickJumpTarget: pickJumpTarget,
      getMouseXY: getMouseXY,
      setMouseXY: setMouseXY,
      getEdge: getEdge,
      setEdge: setEdge,
      stopPatrol: stopPatrol,
      getViewportCenter: getViewportCenter,
    });

    // ---- #ideias-fora-da-caixa: reações passivas ao ambiente da
    // página/navegador (título da aba, console, Comic Sans, banner de
    // cookie, fuso horário, localhost, tela compartilhada, DevTools,
    // indecisão de aba, zoom de acessibilidade, rage click, sujeira de
    // negligência, sequestro do título, "lar" no domínio oficial):
    // isoladas em awareness.js. Depende de effects.startle (por isso
    // construída depois de "effects" acima). ----
    var awareness = createAwarenessReactions({
      mascot: mascot,
      STATE: STATE,
      getState: getState,
      isResting: isResting,
      setMouth: setMouth,
      bubble: bubble,
      dict: dict,
      randomFrom: randomFrom,
      startle: startle,
      getLastMouseMove: getLastMouseMove,
    });
    // ---- #ideias-fora-da-caixa: reações a sinais de hardware/ambiente
    // físico real (escuro, sacudida do celular, câmuflagem, conexão
    // lenta, bateria fraca): isoladas em sensors.js. Depende de
    // effects.playStumble (mesmo motivo de awareness acima). ----
    var sensors = createSensorReactions({
      mascot: mascot,
      STATE: STATE,
      getState: getState,
      isResting: isResting,
      bubble: bubble,
      dict: dict,
      randomFrom: randomFrom,
      playStumble: playStumble,
    });
    // ---- #22: reclama de ter clones demais — presença/heartbeat
    // entre abas da mesma origem, ver createTabPresence em
    // tab-sync.js. Checado periodicamente mais abaixo (ver
    // tooManyClonesTimer), não aqui na construção. ----
    var tabPresence = createTabPresence(storageKeySuffix);
    var tooManyClonesCooldownUntil = 0;
    var TOO_MANY_CLONES_THRESHOLD = 6;
    function tooManyClonesCheckTick() {
      if (state !== STATE.WALKING || resting || document.hidden) return;
      var now = performance.now();
      if (now < tooManyClonesCooldownUntil) return;
      var count = tabPresence.getCount();
      if (count >= TOO_MANY_CLONES_THRESHOLD) {
        tooManyClonesCooldownUntil = now + 90000;
        bubble.queue(dict.tooManyClones.replace("{count}", String(count)), 2400);
      }
    }
    var tooManyClonesTimer = setInterval(tooManyClonesCheckTick, 20000);

    // ---- sair da âncora: estouro + partículas, depois pulo pro 1º poleiro ----
    function emerge() {
      idle.cancelPeek();
      var anchor = activeAnchor();
      var r = rectPage(anchor.triggerEl);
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
      // ---- #item2-áudio: fade in ANTES de qualquer som tocar — o
      // chime de emerge() e a trilha nascem já "dentro" da rampa, em
      // vez de ligar no volume cheio pra só depois suavizar. ----
      audio.fadeIn();
      audio.sfxEmerge();
      audio.startMusic();
      // ---- #item3-áudio: reinicia a contagem de "tempo acordado" a
      // cada emerge() — ver AWAKE_VARIATION_MS acima e setLongSession
      // em audio.js. ----
      clearTimeout(awakeVariationTimer);
      awakeVariationTimer = setTimeout(function () {
        audio.setLongSession(true);
        // ---- #afeto: "deixá-lo acordado por bastante tempo" — mesmo
        // limiar (AWAKE_VARIATION_MS) da variação rítmica acima, no
        // máximo uma vez por sessão (o timer é reiniciado a cada
        // emerge() e cancelado ao esconder, nunca dispara 2x seguidas
        // sem um novo emerge() no meio). ----
        affection.add(5);
      }, AWAKE_VARIATION_MS);
      stats.emerges++;
      setMouth("happy");
      var hourNow = new Date().getHours();
      lastPeriodBucket = hourNow < 12 ? "morning" : hourNow < 18 ? "afternoon" : "evening";
      // ---- #29/#45/#50: saudação contextual (aniversário > primeira
      // visita > hora do dia / "quanto tempo") ----
      if (isBirthdayToday()) {
        bubble.queue(t("birthdayGreeting"), 2200);
      } else if (!hasSeenBefore) {
        mascot.classList.add("pm-waving");
        bubble.queue(t("firstVisit"), 2400);
        trackCosmetic(
          setTimeout(function () {
            mascot.classList.remove("pm-waving");
          }, 1000)
        );
      } else if (Math.random() < 0.5) {
        var msg;
        if (lastHiddenAt > 0 && performance.now() - lastHiddenAt > 120000) {
          msg = t("longAway");
        } else {
          msg = t(lastPeriodBucket);
        }
        bubble.queue(msg, 1600);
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
        scheduleHomesickCheck();
        scheduleEdgePeek();
        scheduleCheekyLie();
        scheduleHiccup();
        ambientFx.scheduleArmWave();
        ambientFx.scheduleMirrorMoment();
        ambientFx.schedulePeriodCheck();
        ambientFx.scheduleLeaf();
        if (mascot.classList.contains("pm-costume-carnival")) ambientFx.scheduleCarnivalConfetti();
        // #magnetic-poeira: enfeite de ambulação normal — como
        // armWave/mirror/leaf acima, não roda pras instâncias "além do
        // limite" (dormant), pra não acumular timers demais.
        if (species === "magnetic") ambientFx.scheduleMagneticDust();
        if (species === "slime") ambientFx.scheduleSlimeDrip();
        if (species === "cacto") {
          ambientFx.scheduleCactoFlower();
          ambientFx.scheduleCactoSpine();
        }
        if (species === "ufo") {
          ambientFx.scheduleUfoBeam();
          ambientFx.scheduleUfoBeep();
        }
        if (species === "fish-in-bubble") {
          ambientFx.scheduleBubbleRise();
          ambientFx.scheduleBubbleGlug();
        }
      }
      ambientFx.scheduleBlink();
      if (species === "robot") {
        ambientFx.scheduleGlitch();
        // #robot-led-parado: diferente do glitch — ver ambient-fx.js.
        ambientFx.scheduleRobotLed();
      }
      if (species === "baby-dino") {
        ambientFx.scheduleDinoRoar();
        // #baby-dino-espirro: bem mais raro que o chilro — ver ambient-fx.js.
        ambientFx.scheduleDinoSneeze();
      }
    }

    // ---- #performance: candidates() já mede getBoundingClientRect()
    // de cada elemento só pra filtrar visibilidade; sem isso,
    // pickNearestTarget() mediria de novo (via rectPage()) pra cada
    // candidato, pra achar o mais próximo — dobrando o custo de layout
    // por ciclo de decisão de movimento. Guarda aqui a versão em
    // coordenadas de página (mesmo formato de rectPage()) de cada
    // elemento aceito, pra pickNearestTarget() reusar em vez de medir
    // nenhum de novo; resetado a cada chamada de candidates(). ----
    var candidateRects = new Map();
    // ---- escolher elementos e pontos nas bordas deles ----
    function candidates() {
      // landingSelectors é opção pública (options.landingSelectors) — um
      // seletor CSS malformado (erro de digitação do integrador) lançaria
      // aqui, e como candidates() roda dentro de setTimeout/rAF em todo
      // ciclo de movimento, a exceção nunca tratada congelaria a
      // instância pra sempre sem erro visível. Cai pra lista vazia em vez
      // de propagar.
      var all;
      try {
        all = document.querySelectorAll(landingSelectors);
      } catch (e) {
        return [];
      }
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var list = [];
      candidateRects.clear();
      for (var i = 0; i < all.length; i++) {
        var elC = all[i];
        if (isOwnElement(elC)) continue;
        var r = elC.getBoundingClientRect();
        if (r.width > 20 && r.top < vh && r.bottom > 0 && r.left < vw && r.right > 0) {
          list.push(elC);
          candidateRects.set(elC, {
            left: r.left + window.scrollX,
            top: r.top + window.scrollY,
            right: r.right + window.scrollX,
            bottom: r.bottom + window.scrollY,
            width: r.width,
            height: r.height,
          });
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
    // Espécies que flutuam livre (ghost/ufo) ignoram elementos-alvo por
    // completo — flutuam pra qualquer ponto dentro do viewport visível
    // agora (sem depender de scroll). minX/maxX passam por clampX (que
    // já assume ausência de scroll horizontal, a mesma convenção usada
    // no resto do arquivo); minY/maxY usam scrollY diretamente, já que
    // rolagem vertical é o caso comum.
    function pickFreeFloatTarget() {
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
      if (species === "ghost" || species === "ufo" || species === "fish-in-bubble") return pickFreeFloatTarget();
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
      if (species === "ghost" || species === "ufo" || species === "fish-in-bubble") return pickFreeFloatTarget();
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
        // candidateRects sempre tem els[i]: foi populado pela mesmíssima
        // chamada de candidates() que gerou "els", duas linhas acima.
        var r = candidateRects.get(els[i]) || rectPage(els[i]);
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

    // ---- locomoção "própria" por espécie: isolada em
    // species-movement.js (só "como esta espécie anda", nunca o laço
    // principal, que fica em mascot.js por compartilhar state/edge/
    // rafId com drag, modo foto, volta pra casa etc.) ----
    var speciesMove = createSpeciesMovement({
      mascot: mascot,
      mascotSvg: mascotSvg,
      speciesTorso: speciesTorso,
      dinoTailEl: dinoTailEl,
      circleSpinEl: circleSpinEl,
      slimeBodyEl: slimeBodyEl,
      cactoBodyEl: cactoBodyEl,
      species: species,
      speciesDef: speciesDef,
      pos: pos,
      getSize: function () {
        return size;
      },
      getSpeed: function () {
        return SPEED;
      },
      getEdgeY: function () {
        return edge.y;
      },
      // #circle-marca-de-pneu: ver spawnTireMark em impact-effects.js.
      spawnTireMark: effects.spawnTireMark,
    });
    var advanceGroundMove = speciesMove.advance;
    var canRollAcross = speciesMove.canRollAcross;
    var squareBeginSegment = speciesMove.squareBeginSegment;
    var squareClearVisual = speciesMove.squareClearVisual;
    var squareSettleUpright = speciesMove.squareSettleUpright;
    var squareSquashImpact = speciesMove.squareSquashImpact;
    var circleSettleFlat = speciesMove.circleSettleFlat;
    var spinByDelta = speciesMove.spinByDelta;
    var robotBeginSegment = speciesMove.robotBeginSegment;
    var babyDinoClearTail = speciesMove.babyDinoClearTail;
    var slimeBeginSegment = speciesMove.slimeBeginSegment;
    var slimeClearVisual = speciesMove.slimeClearVisual;
    var slimeSplatImpact = speciesMove.slimeSplatImpact;
    var bubbleSqueezeImpact = speciesMove.bubbleSqueezeImpact;
    var cactoBeginSegment = speciesMove.cactoBeginSegment;
    var clearSpeciesVisual = speciesMove.clearSpeciesVisual;

    // ---- comportamento ambiente de mouse parado/ausente (espiada,
    // olhos seguindo o cursor, olhar à toa, soneca): isolado em
    // idle.js ----
    var idle = createIdleBehaviors({
      mascot: mascot,
      mascotSvg: mascotSvg,
      STATE: STATE,
      getState: getState,
      setState: setState,
      setClasses: setClasses,
      species: species,
      eyesGroups: eyesGroups,
      setEyesTransform: setEyesTransform,
      setEyesTransition: setEyesTransition,
      isResting: isResting,
      setResting: setResting,
      updateAria: updateAria,
      getMirrorActive: getMirrorActive,
      setMouseXY: setMouseXY,
      touchMouseActivity: touchMouseActivity,
      getLastMouseMove: getLastMouseMove,
      clamp: clamp,
      randomFrom: randomFrom,
      audio: audio,
      bubble: bubble,
      setMouth: setMouth,
      emit: emit,
      clearSpeciesVisual: clearSpeciesVisual,
      startPatrolSegment: startPatrolSegment,
      startLoop: startLoop,
      getRafId: getRafId,
      clearPatrolTimer: function () {
        clearTimeout(patrolTimer);
      },
      PEEK_INTERVAL: PEEK_INTERVAL,
      stats: stats,
      checkAchievements: checkAchievements,
    });
    var stopIdleLook = idle.stopIdleLook;
    var wakeFromResting = idle.wakeFromResting;

    // Começa um novo trecho de caminhada dentro da borda atual — ponto
    // único usado por todo lugar que retoma a patrulha (acordar, voltar
    // de uma pausa, pousar de um pulo, etc.), pra cada espécie poder
    // reagir ao início de um trecho nessa única passagem.
    function startPatrolSegment() {
      if (species === "square") squareBeginSegment();
      if (species === "robot") robotBeginSegment();
      if (species === "slime") slimeBeginSegment();
      if (species === "cacto") cactoBeginSegment();
      target = pickWaypointInEdge();
    }

    // ---- andar pela borda atual (linear, velocidade constante) ----
    function startLoop() {
      lastFrame = null;
      cancelFrame(rafId);
      rafId = scheduleFrame(walkStep);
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
          trackCosmetic(setTimeout(readStep, 420));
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
      checkTreasure();
    }
    // #tesouro: página marca um elemento com `data-pm-treasure` (ver
    // README) — se ele pousar exatamente ali durante a locomoção normal
    // (reaproveita a mesma `standingEl` que já guarda onde ele está
    // pisando agora, atualizada por pickJumpTarget/pickNearestTarget/
    // moveTo/etc.), "acha" um acessório visual temporário (coroa) por
    // TREASURE_DURATION ms, com uma fala comemorando. Pousar de novo no
    // mesmo elemento (ou em outro marcado) enquanto o acessório ainda
    // está ativo só estende o tempo, sem repetir a fala/reação.
    var treasureTimer = null;
    var TREASURE_DURATION = 13000; // 13s — dentro da janela de 10-15s pedida
    function checkTreasure() {
      if (!standingEl || typeof standingEl.hasAttribute !== "function" || !standingEl.hasAttribute("data-pm-treasure")) {
        return;
      }
      var wasActive = mascot.classList.contains("pm-treasure-found");
      mascot.classList.add("pm-treasure-found");
      clearTimeout(treasureTimer);
      treasureTimer = setTimeout(function () {
        mascot.classList.remove("pm-treasure-found");
      }, TREASURE_DURATION);
      if (!wasActive) {
        mascot.classList.add("pm-waving");
        setMouth("happy");
        bubble.queue(t("treasureFound"), 2000);
        emit("treasure", {});
        trackCosmetic(
          setTimeout(function () {
            mascot.classList.remove("pm-waving");
            if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
          }, 900)
        );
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
        // certo. ghost/ufo ficam de fora de propósito: continuam
        // boiando mesmo parado (ver floatAdvance).
        pos.x = target.x;
        if (species !== "ghost" && species !== "ufo" && species !== "fish-in-bubble") pos.y = edge.y;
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
        // Senão, chegar bem no meio de um "reach"/"pull" (ver
        // slimeAdvance) podia travar o corpo esticado indefinidamente —
        // a próxima locomoção só reseta a fase no início de um novo
        // segmento (slimeBeginSegment), não ao simplesmente parar.
        if (species === "slime") slimeClearVisual();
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
        // sentido pra ghost/ufo, que flutuam livre e nunca tocam o chão.
        if (!resting && species !== "ghost" && species !== "ufo" && species !== "fish-in-bubble" && Math.random() < 0.08) playStumble(true);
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
      if (!speciesMove.isSquareTumbleFlip()) {
        faceTowards(dx);
      }
      advanceGroundMove(dx, dist, dt);
      applyPos();
      updateDebug();
      rafId = scheduleFrame(walkStep);
    }

    // ---- pular de uma borda pra outra (arco de verdade, não reta) ----
    // onArrive opcional: se passado, substitui o "retoma a patrulha"
    // padrão ao pousar (usado só pra ida voluntária até a âncora).
    // smooth opcional (#35): usado só na correção de scroll no modo
    // "float" — mesma viagem, arco bem mais baixo, sem o salto brusco.
    var jumpSmooth = false;
    function startJumpTo(dest, onArrive, smooth) {
      cancelFrame(rafId);
      clearTimeout(patrolTimer);
      // Se uma espécie com transform próprio (ex: square mid-tombo) for
      // interrompida bem no meio de um trecho, sem isso o pulo inteiro
      // herdaria esse transform torto/achatado até a próxima caminhada.
      clearSpeciesVisual();
      jumpFrom.x = pos.x;
      jumpFrom.y = pos.y;
      target = dest;
      jumpArriveCallback = onArrive || null;
      jumpSmooth = !!smooth;
      var dist = Math.hypot(target.x - jumpFrom.x, target.y - jumpFrom.y);
      lastJumpDist = dist;
      jumpDuration = clamp(dist / JUMP_SPEED, 0.28, 0.9) * 1000 * (jumpSmooth ? 1.6 : 1);
      jumpStart = performance.now();
      faceTowards(target.x - jumpFrom.x);
      state = STATE.JUMPING;
      setClasses("pm-out pm-jumping");
      if (!jumpSmooth) audio.sfxJump();
      cancelFrame(rafId);
      rafId = scheduleFrame(jumpStep);
    }
    function jumpStep(ts) {
      if (state !== STATE.JUMPING) return;
      var tt = clamp((ts - jumpStart) / jumpDuration, 0, 1);
      var arc = jumpArcHeight(tt, { jumpSmooth: jumpSmooth, species: species, speciesDef: speciesDef, size: size });
      var newX = lerp(jumpFrom.x, target.x, tt);
      if (species === "circle") spinByDelta(newX - pos.x);
      pos.x = newX;
      pos.y = lerp(jumpFrom.y, target.y, tt) - arc;
      applyPos();
      updateDebug();
      if (tt >= 1) {
        if (!jumpSmooth) audio.sfxLand();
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
        // #square-squash-pouso: só pousos de verdade de um pulo em
        // arco (nunca jumpSmooth, que é a correção suave de scroll) e
        // só quando a queda que originou esse pulo foi "alta" (lacuna
        // grande demais pra rolar) — um pouso baixo/normal (ex: trechos
        // curtos ou troca de nível pequena) não aciona o squash.
        if (species === "square" && !jumpSmooth && lastJumpDist >= size * SQUARE_SQUASH_DIST_RATIO) {
          squareSquashImpact();
        }
        if (species === "magnetic" && isNearOtherInstance(pos.x, pos.y, 90)) {
          startMagnetStick();
          return;
        }
        startPatrolSegment();
        startLoop();
        checkLandingReaction();
        return;
      }
      rafId = scheduleFrame(jumpStep);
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
      cancelFrame(rafId);
      clearTimeout(patrolTimer);
      clearSpeciesVisual();
      jumpFrom.x = pos.x;
      jumpFrom.y = pos.y;
      target = dest;
      fallSmooth = !!smooth;
      var dist = Math.hypot(target.x - jumpFrom.x, target.y - jumpFrom.y);
      jumpDuration = clamp(dist / (fallSmooth ? 260 : 520), 0.3, 1) * 1000 * (fallSmooth ? 1.5 : 1);
      jumpStart = performance.now();
      state = STATE.FALLING;
      setClasses("pm-out pm-falling");
      rafId = scheduleFrame(fallStep);
    }
    function fallStep(ts) {
      if (state !== STATE.FALLING) return;
      var tt = clamp((ts - jumpStart) / jumpDuration, 0, 1);
      pos.x = lerp(jumpFrom.x, target.x, tt);
      pos.y = lerp(jumpFrom.y, target.y, fallSmooth ? tt : tt * tt);
      applyPos();
      if (!fallSmooth) svgSpinSet(tt * 720);
      if (tt >= 1) {
        svgSpinClear();
        if (!fallSmooth) audio.sfxLand();
        state = STATE.WALKING;
        setClasses("pm-out pm-walking");
        startPatrolSegment();
        startLoop();
        checkLandingReaction();
        return;
      }
      rafId = scheduleFrame(fallStep);
    }

    // ---- #física-de-arremesso: ao soltar o arrasto rápido demais, em
    // vez de só "cair no lugar mais próximo" ele é jogado na direção do
    // movimento — gravidade de verdade, ricocheteando nas paredes/teto
    // da tela (como uma bola), até perder embalo e então cair
    // (reaproveita startFallTo, com giro e tudo) no lugar mais próximo
    // de onde o arremesso terminou, reagindo de acordo com a força do
    // impacto. ----
    // ---- #peso-por-espécie: "peso" sutil do arremesso, por espécie
    // (speciesDef.throwWeight — ver robot/square/circle/baby-dino.js;
    // 1 quando a espécie não define nada, ex. classic/magnetic). O
    // ghost/ufo nunca usam THROW_GRAVITY (flutuam, sem gravidade — ver
    // throwStepFloat/THROW_FLOAT_DRAG), então não precisam (nem devem)
    // de um throwWeight: ficam de fora de propósito. Combina-se por
    // MULTIPLICAÇÃO com throwIntensity (opção pública, #4) — nunca a
    // substitui: um robô (mais pesado) sob throwIntensity:0.5 ainda
    // cai mais rápido que um square (mais leve) sob o mesmo
    // throwIntensity, só que ambos mais devagar que se fosse 1. ----
    var THROW_SPECIES_WEIGHT = speciesDef.throwWeight || 1;
    var THROW_GRAVITY = 2600 * throwIntensity * THROW_SPECIES_WEIGHT; // px/s² — mais forte que a gravidade real de propósito, pra caber num voo curto e cômico
    var THROW_MAX_SPEED = 2800; // px/s — teto pra um flick absurdo não virar um projétil insano
    // Espécie mais pesada perde mais energia a cada ricochete (quica
    // menos); mais leve perde menos (quica mais) — só o "peso", nunca
    // throwIntensity, mexe aqui (ver nota acima).
    var THROW_WALL_RESTITUTION = clamp(0.5 / THROW_SPECIES_WEIGHT, 0.2, 0.75); // energia mantida a cada ricochete (perde a metade, no peso padrão)
    var THROW_FAINT_IMPACT = 2300; // px/s de impacto (arremesso, ricochete ou a própria queda) a partir do qual desmaia — alto de propósito, só um baque bem forte desmaia

    // ---- #9/#43: abuso de arremesso — todo baque severo (impacto >=
    // THROW_FAINT_IMPACT, inclusive nas espécies que flutuam livre e
    // nunca desmaiam de verdade, ver playThrowImpactReaction) entra
    // numa janela rolante. 2-3 baques nessa janela deixam ele "arisco"
    // por um tempo que decai sozinho (#43); 4+ fazem ele ficar de
    // verdade bravo (#9): foge pro canto mais longe do cursor e ignora
    // cutucada/carinho normal (ver isSulking(), checado em input.js)
    // até ser perdoado por alguns carinhos de verdade seguidos — nunca
    // por cutucada rápida nem por simples movimento de mouse, mesmo
    // critério "carinho de verdade" de #25 acima (ver onPetted). ----
    var ABUSE_WARY_WINDOW_MS = 90000;
    var ABUSE_WARY_THRESHOLD = 2;
    var ABUSE_GRUDGE_THRESHOLD = 4;
    var ABUSE_WARY_DECAY_MS = 45000;
    var SULKING_FORGIVE_NEEDED = 3;
    var recentSevereThrows = [];
    var wary = false;
    var waryUntil = 0;
    var sulking = false;
    var sulkingForgiveCount = 0;
    // ---- pickJumpTarget() NÃO é pura: a cada chamada ela sobrescreve
    // standingEl/lastLandingEl/edge e incrementa visitCounts do
    // elemento sorteado. Sortear 4 candidatos só pra comparar distância
    // e devolver as coordenadas do vencedor deixava esses "efeitos
    // colaterais" apontando pra uma das 3 tentativas DESCARTADAS (a
    // última chamada do loop), nunca pro candidato realmente escolhido
    // — e ainda inflava visitCounts com 3 incrementos fantasmas. Aqui
    // guardamos o estado de cada tentativa e, ao trocar de vencedor (ou
    // descartar a atual), desfazemos o incremento de visitCounts dela,
    // restaurando no final só o estado da tentativa que de fato venceu. ----
    function pickSulkTarget() {
      var best = null;
      var bestDist = -1;
      var bestState = null;
      var mouse = getMouseXY();
      for (var i = 0; i < 4; i++) {
        var candidate = pickJumpTarget();
        var candState = { standingEl: standingEl, lastLandingEl: lastLandingEl, edge: edge };
        var d = Math.hypot(candidate.x - mouse.x, candidate.y - mouse.y);
        if (d > bestDist) {
          if (bestState && bestState.standingEl && visitCounts) {
            visitCounts.set(bestState.standingEl, Math.max(0, (visitCounts.get(bestState.standingEl) || 1) - 1));
          }
          bestDist = d;
          best = candidate;
          bestState = candState;
        } else if (candState.standingEl && visitCounts) {
          visitCounts.set(candState.standingEl, Math.max(0, (visitCounts.get(candState.standingEl) || 1) - 1));
        }
      }
      if (bestState) {
        standingEl = bestState.standingEl;
        lastLandingEl = bestState.lastLandingEl;
        edge = bestState.edge;
      }
      return best;
    }
    function registerSevereThrow() {
      var now = performance.now();
      recentSevereThrows.push(now);
      while (recentSevereThrows.length && now - recentSevereThrows[0] > ABUSE_WARY_WINDOW_MS) recentSevereThrows.shift();
      if (sulking) return;
      if (recentSevereThrows.length >= ABUSE_GRUDGE_THRESHOLD) {
        sulking = true;
        sulkingForgiveCount = 0;
        mascot.classList.add("pm-sulking");
        bubble.show(randomFrom(dict.sulkingReaction), 2000);
        if (state === STATE.WALKING && !resting) startJumpTo(pickSulkTarget());
      } else if (recentSevereThrows.length >= ABUSE_WARY_THRESHOLD) {
        wary = true;
        waryUntil = now + ABUSE_WARY_DECAY_MS;
      }
    }
    function isSulking() {
      return sulking;
    }
    function isWary() {
      return wary && performance.now() < waryUntil;
    }
    // Chamado de input.js (via onPetted, mesmo gatilho de #25) — só um
    // carinho DE VERDADE (segurar sem mover, ou o atalho do clique
    // direito) conta pro perdão, nunca cutucada rápida.
    function registerGentlePetForGrudge() {
      if (!sulking) return;
      sulkingForgiveCount++;
      if (sulkingForgiveCount >= SULKING_FORGIVE_NEEDED) {
        sulking = false;
        sulkingForgiveCount = 0;
        wary = false;
        recentSevereThrows.length = 0;
        mascot.classList.remove("pm-sulking");
        setMouth("happy");
        bubble.show(randomFrom(dict.forgivenReaction), 1800);
      }
    }
    var THROW_SPIN_RATE = 0.6; // grau de giro no ar por px percorrido na horizontal
    var THROW_SLIDE_FRICTION = 2000; // px/s² — freia o arrasto no chão
    var THROW_SLIDE_STOP_SPEED = 15; // px/s — abaixo disso, considera parado de vez
    // ghost/ufo não têm física de chão (flutuam livre, atravessam
    // tudo, nunca tocam o chão — mesma razão de já serem excluídos do
    // tropeço aleatório e da espiada de borda em outro lugar deste
    // arquivo). Arremessá-los não os faz "cair": sem gravidade, só
    // resistência do ar freando até parar, flutuando onde for que parem.
    var THROW_FLOAT_DRAG = 1400; // px/s² — resistência do ar

    // ---- #som-de-impacto-por-espécie: o volume/tom já escalava com a
    // força real da colisão (floorIntensity/bounceIntensity, 0.2-1,
    // calculados no chamador a partir de THROW_MAX_SPEED) — isso
    // continua intacto aqui, só o TIMBRE (osc.type) e a curva de
    // frequência mudam por espécie, sempre via tone()/sweep() já
    // existentes (sem nenhuma síntese paralela). baseFreq/dur/volBase/
    // volRange são os mesmos valores que cada chamador já usava antes
    // desta função existir (220/0.06 pro chão, 240/0.05 pra parede). ----
    function playImpactSound(baseFreq, dur, intensity, volBase, volRange) {
      var vol = volBase + intensity * volRange;
      if (species === "circle") {
        // "boing" elástico: sweep rápido de frequência (já existe em
        // audio.js) em vez de um tone() só — soa mais parecido com
        // uma bola quicando do que uma nota fixa.
        audio.sweep(baseFreq * 1.3, baseFreq * 2.8, dur + 0.03, vol, "triangle");
        return;
      }
      if (species === "ghost") {
        // Etéreo/suave: onda senoidal, bem mais grave e um pouco mais
        // longa — nunca o "toc" seco das espécies sólidas.
        audio.tone(baseFreq * 0.55 - intensity * 15, dur + 0.09, "sine", vol * 0.85, 0);
        return;
      }
      if (species === "ufo") {
        // Zap sci-fi: dois tons curtos em sequência (onda quadrada,
        // bem agudos) — soa mais como um disco voador "levando um
        // choque" ao ricochetear do que um impacto físico comum.
        audio.tone(baseFreq * 1.8 - intensity * 60, dur * 0.6, "square", vol, 0);
        audio.tone(baseFreq * 1.2 - intensity * 40, dur * 0.6, "square", vol * 0.8, dur * 0.5);
        return;
      }
      if (species === "fish-in-bubble") {
        // "Glub" aquático: sweep curto e grave (triangle), igual o
        // timbre líquido do resto do som dessa espécie — nunca o
        // "toc" seco das espécies sólidas, nem o tom fixo do ghost.
        audio.sweep(baseFreq * 0.9, baseFreq * 0.5 - intensity * 10, dur + 0.05, vol * 0.8, "triangle");
        return;
      }
      if (species === "magnetic") {
        // Zune elétrico, igual o resto do timbre dessa espécie (ver
        // SOUND.wave em species/magnetic.js).
        audio.tone(baseFreq - intensity * 40, dur, "sawtooth", vol, 0);
        return;
      }
      if (species === "baby-dino") {
        // Mais agudo/fofo, condizente com o resto do timbre dela.
        audio.tone(baseFreq * 1.3 - intensity * 30, dur * 0.85, "triangle", vol, 0);
        return;
      }
      // square/robot/classic: onda quadrada seca — comportamento
      // original, igual antes desta função existir.
      audio.tone(baseFreq - intensity * 40, dur, "square", vol, 0);
    }

    // Enquanto true, o rAF em andamento é throwSlideStep (arrastando no
    // chão), não throwStep (ainda no ar) — só usado por
    // resumeLoopIfNeeded pra retomar a função certa se a aba ficar em
    // segundo plano no meio do arremesso.
    var throwOnGround = false;
    // Enquanto true, o arremesso em andamento é de uma espécie que
    // flutua livre (ghost/ufo — sem gravidade/chão) — usado por
    // resumeLoopIfNeeded pra retomar o rAF certo.
    var throwIsFloating = false;
    // Decidido no instante do impacto com o chão: se vai desmaiar,
    // continua rolando durante o arrasto (ver throwSlideStep) em vez
    // de endireitar, pra desmaiar na posição em que realmente parou.
    var throwWillFaint = false;
    // Enquanto true, o impacto já terminou e ele só está tonto/
    // desmaiado esperando acordar (um setTimeout comum, sem rAF) —
    // usado por resumeLoopIfNeeded pra saber que não há voo pra
    // retomar nesse momento.
    var throwRecovering = false;
    // ---- #rastro-de-voo: conta quadros dentro do voo físico atual
    // (throwStep) só pra espaçar a criação do rastro (ver
    // THROW_TRAIL_EVERY_N_FRAMES abaixo) — zerado a cada novo
    // arremesso (startThrow), nunca durante o arrasto/tontura.
    var throwTrailFrame = 0;
    var THROW_TRAIL_EVERY_N_FRAMES = 3; // um rastro a cada 3 quadros, não todo quadro

    // ---- #magnetic-desmontável: ao bater com força numa parede/teto,
    // os pedaços se soltam e caem espalhados, cada um com sua própria
    // física local (gravidade + quique, até assentar num "chão" que é
    // mais raso pra pernas — já perto do chão real — e bem mais fundo
    // pra cabeça — ver MAGNET_PIECE_DEFS). Depois de assentados, tremem/
    // flutuam de leve por um tempo e só então se puxam de volta ao
    // lugar — substitui por completo a tontura/desmaio normal só pro
    // magnetic, nesse caso específico.
    //
    // As distâncias de queda e o chute inicial são proporcionais a
    // `size`: usar a razão real da grade do SVG (ex.: braços caem só
    // 50/400 ≈ 12% da altura) deixava o espalhar quase imperceptível em
    // tamanhos normais (uns poucos pixels, sem tempo de voo pra
    // acumular deslocamento horizontal visível) — por isso as frações
    // aqui são bem mais generosas que a geometria real, de propósito,
    // e a gravidade é mais branda que a do arremesso (THROW_GRAVITY)
    // pelo mesmo motivo: gravidade mais fraca por si só não cria
    // "mais quique lateral" (isso quem dá é vx), mas alonga o tempo
    // de voo até cair — e é só com mais tempo no ar que esse vx
    // lateral tem chance de se acumular em deslocamento visível antes
    // de assentar. ----
    var MAGNET_PIECE_DEFS = [
      // groundRatio: fração de `size` que cada peça percorre até
      // "tocar o chão" — cabeça cai mais que os braços, que caem mais
      // que as pernas (já perto do chão de verdade), mas nenhuma cai
      // tão pouco a ponto de não dar pra notar.
      // originX/originY: mesmo transform-origin do CSS de cada peça
      // (page-mascot.css) — o giro não acontece em volta do centro
      // do retângulo, então o cálculo de limite de tela precisa
      // saber o pivô de verdade pra não deixar a ponta mais longe
      // dele escapar da borda.
      { sel: ".pm-magnet-head", groundRatio: 0.7, originX: 0.5, originY: 0.5 },
      { sel: ".pm-magnet-chest", groundRatio: 0.5, originX: 0.5, originY: 0.5 },
      { sel: ".pm-arm-left", groundRatio: 0.45, originX: 1, originY: 0.5 },
      { sel: ".pm-arm-right", groundRatio: 0.45, originX: 0, originY: 0.5 },
      { sel: ".pm-leg-left", groundRatio: 0.3, originX: 0.5, originY: 0 },
      { sel: ".pm-leg-right", groundRatio: 0.3, originX: 0.5, originY: 0 },
    ];
    var MAGNET_SCATTER_GRAVITY = 900; // px/s² — bem mais branda que THROW_GRAVITY, de propósito
    var MAGNET_SCATTER_RESTITUTION = 0.35;
    var MAGNET_SCATTER_MAX_BOUNCES = 3;
    var MAGNET_SCATTER_STOP_SPEED = 20; // px/s
    var MAGNET_SETTLE_PAUSE = 900; // ms — fica parado no chão antes de começar a tremer/levitar
    var MAGNET_TREMBLE_HOLD = 2000; // ms — "leve flutuada... tremer um pouco"
    var MAGNET_REASSEMBLE_MS = 1100; // ms — devagar o bastante pra dar tempo de ver voltando pro lugar
    var magnetScattering = false;
    var magnetPieces = null;
    var magnetScatterLastTs = 0;
    var magnetScatterRafId = 0;
    var magnetSettledAt = 0;
    var magnetTrembleUntil = 0;
    var magnetTrembleTimer = null;
    // A arte do magnetic mora num <svg viewBox="0 0 400 400"> —
    // translate(Npx) num elemento lá dentro desloca N unidades desse
    // espaço de 400, não N pixels reais da tela (o navegador encolhe
    // tudo pelo fator size/400 ao renderizar). A física abaixo é toda
    // calculada em pixels reais (proporcional a `size`, como o resto
    // do arremesso) — esse fator converte de volta pra unidades do
    // viewBox só na hora de escrever o transform, senão o espalhar
    // fica praticamente invisível num mascote pequeno.
    var magnetScatterSvgUnitsPerPx = 1;

    // Devolve cada pedaço pra pose montada normal, sem animação —
    // usado tanto ao terminar de remontar de verdade quanto ao
    // interromper o espalhar na marra (#cancelThrow, pegar no meio).
    function resetMagnetPieces() {
      cancelFrame(magnetScatterRafId);
      clearTimeout(magnetTrembleTimer);
      if (magnetPieces) {
        magnetPieces.forEach(function (p) {
          p.el.style.transition = "";
          p.el.style.transform = "";
          p.el.style.animation = "";
        });
      }
      magnetScattering = false;
      magnetPieces = null;
    }

    function startMagnetScatter(impactSpeed) {
      if (magnetScattering) return;
      magnetScattering = true;
      // #eventos: dispara no instante exato em que as peças se soltam
      // (só a espécie magnetic chega aqui, ao bater forte numa parede
      // em pleno arremesso — ver chamador em throwStep).
      emit("scatter", { impactSpeed: impactSpeed });
      // O corpo inteiro parava de "voar" só na aparência (a
      // tontura/desmaio normal ficava suprimida), mas o throwStep
      // continuava rodando por baixo, arrastando o <svg> inteiro
      // (e as peças juntas dentro dele) pela tela — por isso parecia
      // só "bagunçado se ajustando" em vez de pedaços soltando e
      // caindo cada um no seu lugar. Travar aqui (ver chamadores em
      // throwStep) e neutralizar o giro da jogada: dali em diante só
      // o transform local de cada peça manda.
      mascotSvg.style.transition = "";
      mascotSvg.style.transform = "";
      magnetScatterSvgUnitsPerPx = 400 / size;
      var forceFactor = clamp(impactSpeed / THROW_MAX_SPEED, 0.4, 1);
      // Primeiro TODAS as escritas (desligar transition/animation
      // das 6 peças), só depois TODAS as leituras de geometria (ver
      // abaixo) — intercalar escrita e leitura de cada peça, uma de
      // cada vez, forçaria um reflow síncrono por peça (6 ao todo)
      // em vez de só 1.
      var els = MAGNET_PIECE_DEFS.map(function (def) {
        var el = mascot.querySelector(def.sel);
        el.style.transition = "";
        // Cabeça/peito/braços flutuam sozinhos o tempo todo via
        // animação CSS contínua (ver pm-magnet-float-* no CSS) — só
        // pausá-la (animation-play-state) não bastava: uma animação,
        // mesmo pausada, continua ganhando do transform inline do
        // mesmo elemento na cascata, então o espalhar nunca aparecia
        // nessas 4 peças (só as pernas, que não têm essa animação,
        // se moviam de verdade). Precisa desligar a animação de
        // verdade pra o transform calculado aqui valer.
        el.style.animation = "none";
        return el;
      });
      var bodyRect = mascot.getBoundingClientRect();
      magnetPieces = MAGNET_PIECE_DEFS.map(function (def, i) {
        var el = els[i];
        // Mede a posição real (já sem animação, ainda sem nenhum
        // transform do espalhar) de CADA peça, em vez de estimar um
        // deslocamento genérico — só assim dá pra travar exatamente
        // na borda real da tela sem nenhuma sobrar pra fora,
        // independente do tamanho/posição de cada peça dentro do
        // corpo (braço já começa mais pra fora, cabeça é mais larga
        // etc.). O "chão" de cada peça também vira a borda de baixo
        // real da tela (nenhuma mais fica flutuando numa "base" solta
        // no meio do ar, no ponto em que bateu na parede) — groundRatio
        // só entorta um pouco esse chão pra cima, pra dar uma
        // variedade de quem toca primeiro, sem nunca ultrapassar.
        var pieceRect = el.getBoundingClientRect();
        var offLeft = pieceRect.left - bodyRect.left;
        var offTop = pieceRect.top - bodyRect.top;
        // p.x/p.y somam direto em cima de pos.x/pos.y (coordenada de
        // página, por causa do position:absolute) — tem que entrar
        // na conta, senão o limite fica deslocado exatamente pela
        // distância que o corpo já caiu até travar na parede.
        // Cada peça também gira (vrot) sem parar enquanto voa, em
        // torno do SEU próprio pivô (ver originX/originY acima, que
        // reproduz o transform-origin real do CSS — não é o centro
        // do retângulo pra braço/perna). Qualquer canto pode acabar
        // apontando em qualquer direção a partir do pivô, então o
        // raio de giro seguro é a maior distância do pivô até um dos
        // 4 cantos — não a diagonal inteira nem a metade da largura.
        var originPxX = def.originX * pieceRect.width;
        var originPxY = def.originY * pieceRect.height;
        var corners = [
          [0 - originPxX, 0 - originPxY],
          [pieceRect.width - originPxX, 0 - originPxY],
          [0 - originPxX, pieceRect.height - originPxY],
          [pieceRect.width - originPxX, pieceRect.height - originPxY],
        ];
        var rotRadius = 0;
        for (var c = 0; c < corners.length; c++) {
          var dist = Math.sqrt(corners[c][0] * corners[c][0] + corners[c][1] * corners[c][1]);
          if (dist > rotRadius) rotRadius = dist;
        }
        return {
          el: el,
          sel: def.sel,
          // Só a geometria fixa da peça (não muda durante o
          // espalhar) — os limites de tela em si (minPxX/maxPxX/...)
          // são derivados disso a cada frame em
          // magnetPieceScreenBounds(), igual o resto da física do
          // arremesso já faz, pra continuar corretos se a janela for
          // redimensionada ou a página rolar no meio do espalhar.
          offLeft: offLeft,
          offTop: offTop,
          originPxX: originPxX,
          originPxY: originPxY,
          rotRadius: rotRadius,
          groundRatio: def.groundRatio,
          x: 0,
          y: 0,
          // Chute inicial proporcional a `size`, não um px/s fixo —
          // senão um mascote grande espalharia pouco (relativamente) e
          // um pequeno espalharia demais.
          vx: (Math.random() * 2 - 1) * size * 4 * forceFactor,
          vy: -(size * 1.5 + Math.random() * size) * forceFactor,
          rot: 0,
          vrot: (Math.random() * 2 - 1) * 420 * forceFactor,
          bounces: 0,
          settled: false,
        };
      });
      magnetScatterLastTs = performance.now();
      magnetScatterRafId = scheduleFrame(magnetScatterStep);
    }

    // O corpo fica congelado (pos.x/pos.y) no ponto do impacto
    // enquanto as peças se espalham — mas se a janela for
    // redimensionada BEM menor nesse meio-tempo, esse ponto
    // congelado pode deixar de existir dentro da tela nova (a
    // verificação normal de "saiu da área visível" não roda aqui,
    // só vale pra STATE.WALKING). Sem isso, não haveria NENHUMA
    // posição válida pras peças, já que todas são relativas a um
    // âncora que nem está mais na tela. Prende o corpo de volta pra
    // dentro da viewport atual (sem animação — ele já está parado)
    // antes de calcular o limite de cada peça.
    function clampMagnetBodyToViewport() {
      var nx = clamp(pos.x, window.scrollX, window.scrollX + window.innerWidth - size);
      var ny = clamp(pos.y, window.scrollY, window.scrollY + window.innerHeight - size);
      if (nx !== pos.x || ny !== pos.y) {
        pos.x = nx;
        pos.y = ny;
        applyPos();
      }
    }

    // Deriva os limites reais de tela pra uma peça NO INSTANTE ATUAL
    // (não guardados do início do espalhar) — assim, se a janela for
    // redimensionada ou a página rolar enquanto as peças ainda estão
    // voando/tremendo, o limite acompanha a viewport nova, igual o
    // throwStep já faz pro corpo inteiro.
    function magnetPieceScreenBounds(p) {
      var minPxX = window.scrollX - pos.x - p.offLeft - p.originPxX + p.rotRadius;
      var maxPxX = window.scrollX + window.innerWidth - pos.x - p.offLeft - p.originPxX - p.rotRadius;
      var minPxY = window.scrollY - pos.y - p.offTop - p.originPxY + p.rotRadius;
      var maxPxY = window.scrollY + window.innerHeight - pos.y - p.offTop - p.originPxY - p.rotRadius;
      return {
        minPxX: minPxX,
        maxPxX: maxPxX,
        minPxY: minPxY,
        maxPxY: maxPxY,
        groundY: maxPxY - p.groundRatio * size * 0.3,
      };
    }

    function magnetScatterStep(ts) {
      if (!magnetScattering) return;
      clampMagnetBodyToViewport();
      var dt = Math.min((ts - magnetScatterLastTs) / 1000, 0.032);
      magnetScatterLastTs = ts;
      var allSettled = true;
      for (var i = 0; i < magnetPieces.length; i++) {
        var p = magnetPieces[i];
        var b = magnetPieceScreenBounds(p);
        if (!p.settled) {
          p.vy += MAGNET_SCATTER_GRAVITY * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          // Nenhuma peça pode ultrapassar a borda da tela — limites
          // exatos medidos pra essa peça específica, recalculados
          // agora mesmo (ver magnetPieceScreenBounds), não uma
          // margem genérica nem um valor congelado do início do voo.
          if (p.x < b.minPxX) {
            p.x = b.minPxX;
            p.vx = -p.vx * MAGNET_SCATTER_RESTITUTION;
            // Mesmo amortecimento de giro do quique no chão (ver
            // abaixo) — sem isso, só a batida no chão freava o
            // giro, e um quique de parede/teto deixava a peça
            // girando pra sempre no mesmo ritmo, sem motivo pra
            // ser diferente.
            p.vrot *= 0.5;
          } else if (p.x > b.maxPxX) {
            p.x = b.maxPxX;
            p.vx = -p.vx * MAGNET_SCATTER_RESTITUTION;
            p.vrot *= 0.5;
          }
          if (p.y < b.minPxY) {
            p.y = b.minPxY;
            p.vy = -p.vy * MAGNET_SCATTER_RESTITUTION;
            p.vrot *= 0.5;
          }
          if (p.y >= b.groundY) {
            p.y = b.groundY;
            p.bounces++;
            if (p.bounces >= MAGNET_SCATTER_MAX_BOUNCES || Math.abs(p.vy) < MAGNET_SCATTER_STOP_SPEED) {
              p.vy = 0;
              p.vx = 0;
              p.vrot = 0;
              p.settled = true;
            } else {
              p.vy = -p.vy * MAGNET_SCATTER_RESTITUTION;
              p.vx *= 0.6;
              p.vrot *= 0.5;
            }
          }
          allSettled = false;
        }
        p.el.style.transform =
          "translate(" +
          (p.x * magnetScatterSvgUnitsPerPx).toFixed(2) +
          "px," +
          (p.y * magnetScatterSvgUnitsPerPx).toFixed(2) +
          "px) rotate(" +
          p.rot.toFixed(2) +
          "deg)";
      }
      if (allSettled) {
        magnetSettledAt = performance.now();
        magnetTrembleUntil = magnetSettledAt + MAGNET_SETTLE_PAUSE + MAGNET_TREMBLE_HOLD;
        magnetScatterRafId = scheduleFrame(magnetScatterTrembleStep);
        return;
      }
      magnetScatterRafId = scheduleFrame(magnetScatterStep);
    }

    // Depois de cair, fica parado de verdade por um tempo (sem
    // nenhum jitter ainda) antes de começar a "leve flutuada... tremer
    // um pouco" — só então começa o jitter, até o tempo de espera
    // acabar, aí sim começa a remontagem de verdade.
    function magnetScatterTrembleStep() {
      if (!magnetScattering) return;
      clampMagnetBodyToViewport();
      var tNow = performance.now();
      if (tNow < magnetSettledAt + MAGNET_SETTLE_PAUSE) {
        magnetScatterRafId = scheduleFrame(magnetScatterTrembleStep);
        return;
      }
      // ---- #tremor-proporcional-ao-size: a amplitude em si (jx/jy)
      // era um valor fixo em px (2.2px, calibrado visualmente num
      // `size` de referência de 44) — invisível demais num mascote
      // bem pequeno (ex. 30) e proporcionalmente fraco demais num bem
      // grande (ex. 120). Agora é uma fração de `size` (mesma
      // proporção de antes: 2.2/44 = 5%), igual o resto da física do
      // magnetic já escala por `size` (ver startMagnetScatter acima).
      // jr (rotação, em graus) não é medido em pixels, então não
      // precisa (nem deve) escalar com size. ----
      var trembleAmp = size * 0.05;
      var trembleYBias = size * (-1.4 / 44);
      magnetPieces.forEach(function (p, i) {
        var b = magnetPieceScreenBounds(p);
        var jx = Math.sin(tNow / 90 + i * 1.7) * trembleAmp;
        var jy = Math.sin(tNow / 70 + i * 2.3) * trembleAmp + trembleYBias;
        var jr = Math.sin(tNow / 110 + i * 0.9) * 2.5;
        // O tremor em si nunca pode empurrar a peça pra fora da tela
        // (mesmos limites exatos do espalhar, recalculados agora).
        var tx = clamp(p.x + jx, b.minPxX, b.maxPxX);
        var ty = clamp(p.y + jy, b.minPxY, b.groundY);
        p.el.style.transform =
          "translate(" +
          (tx * magnetScatterSvgUnitsPerPx).toFixed(2) +
          "px," +
          (ty * magnetScatterSvgUnitsPerPx).toFixed(2) +
          "px) rotate(" +
          (p.rot + jr).toFixed(2) +
          "deg)";
      });
      if (tNow < magnetTrembleUntil) {
        magnetScatterRafId = scheduleFrame(magnetScatterTrembleStep);
        return;
      }
      startMagnetReassemble();
    }

    function startMagnetReassemble() {
      // Centro de retorno = o tronco: o corpo "sobe" (ou desce) pra
      // onde o peito realmente caiu — não fica remontando no ponto no
      // ar onde bateu na parede. Desloca pos.x/y pelo tanto que o
      // peito andou, e subtrai esse mesmo tanto de toda peça (o
      // próprio peito inclusive, que assim já fica exatamente em
      // translate(0,0)) — ninguém pula de lugar nesse instante, só
      // muda em relação a quê a remontagem converge.
      var chest = magnetPieces.filter(function (p) {
        return p.sel === ".pm-magnet-chest";
      })[0];
      if (chest) {
        // Captura antes de mexer em qualquer peça — chest.x/y mudam
        // assim que o próprio peito for processado no forEach abaixo.
        var chestX = chest.x;
        var chestY = chest.y;
        // ---- #remontagem-sem-piscar: move a âncora do corpo (pos.x/y)
        // e o offset local de cada peça (p.x/y) são as DUAS metades da
        // mesma mudança de referencial — se a âncora andar antes do
        // offset local das peças ser recalculado no DOM (ou vice-versa
        // só no estado JS sem refletir no style.transform ainda), a
        // posição absoluta na tela conta esse deslocamento em DOBRO por
        // um quadro, fazendo as peças "piscarem" longe da tela antes de
        // corrigir sozinhas ao longo da transição. Por isso, antes de
        // mexer em pos.x/y, cada peça já escreve no próprio
        // style.transform o offset JÁ compensado (sem transição, sem
        // animar) — a posição absoluta na tela não muda nada ainda,
        // só a referência interna. Só depois de forçar o navegador a
        // aplicar esse "snap" (reflow) é que a âncora do corpo se move
        // de verdade e a transição suave pra translate(0,0) começa.
        magnetPieces.forEach(function (p) {
          p.el.style.transition = "none";
          p.el.style.transform =
            "translate(" +
            ((p.x - chestX) * magnetScatterSvgUnitsPerPx).toFixed(2) +
            "px," +
            ((p.y - chestY) * magnetScatterSvgUnitsPerPx).toFixed(2) +
            "px) rotate(" +
            p.rot.toFixed(2) +
            "deg)";
          p.x -= chestX;
          p.y -= chestY;
        });
        void mascot.offsetHeight; // força o reflow antes de ligar a transição abaixo
        pos.x += chestX;
        pos.y += chestY;
        applyPos();
      }
      audio.tone(480, 0.04, "sine", 0.1, 0);
      audio.tone(520, 0.05, "sine", 0.09, 0.05);
      magnetPieces.forEach(function (p) {
        p.el.style.transition = "transform " + MAGNET_REASSEMBLE_MS / 1000 + "s cubic-bezier(0.34, 1.56, 0.64, 1)";
        p.el.style.transform = "translate(0px,0px) rotate(0deg)";
      });
      magnetTrembleTimer = setTimeout(function () {
        if (!magnetScattering) return;
        resetMagnetPieces();
        state = STATE.WALKING;
        bubble.show(randomFrom(dict.reassembled), 2200);
        emit("reassembled", {});
        setMouth("neutral");
        if (resting) return;
        startJumpTo(pickNearestTarget());
      }, MAGNET_REASSEMBLE_MS + 30);
    }

    // ---- permite pegar o mascote a qualquer momento do arremesso
    // (voo, arrasto no chão, tontura/desmaio ou o magnetic se
    // espalhando/remontando) — ele não deveria ficar "intangível" só
    // por estar no meio de uma reação física. Cancela o que estiver
    // rolando (rAF e o timer de despertar) e limpa qualquer giro/
    // transição pendentes antes do arrasto normal assumir o
    // controle. ----
    function cancelThrow() {
      cancelFrame(rafId);
      clearTimeout(patrolTimer);
      throwRecovering = false;
      throwOnGround = false;
      throwIsFloating = false;
      throwWillFaint = false;
      svgSpinClear();
      resetMagnetPieces();
    }

    function startThrow(vx, vy) {
      cancelFrame(rafId);
      clearTimeout(patrolTimer);
      clearSpeciesVisual();
      var speed0 = Math.hypot(vx, vy);
      if (speed0 > THROW_MAX_SPEED) {
        var scale = THROW_MAX_SPEED / speed0;
        vx *= scale;
        vy *= scale;
        speed0 = THROW_MAX_SPEED;
      }
      throwVX = vx;
      throwVY = vy;
      throwPeakImpact = speed0;
      throwSpinDeg = 0;
      throwOnGround = false;
      throwTrailFrame = 0;
      throwIsFloating = species === "ghost" || species === "ufo" || species === "fish-in-bubble";
      throwLastTs = performance.now();
      state = STATE.THROWN;
      setClasses("pm-out pm-thrown");
      // Garante giro instantâneo quadro a quadro (sem herdar a
      // transição suave que o pouso anterior deixou, ver throwStep).
      svgSpinSetTransition("");
      audio.tone(320, 0.05, "triangle", 0.12, 0);
      // #eventos: só chega aqui quando a velocidade de soltura já
      // passou do THROW_MIN_SPEED (ver input.js) — ou seja, a física de
      // arremesso de verdade vai mesmo ativar, não um arrasto normal.
      // vx/vy já vêm clampados ao THROW_MAX_SPEED acima.
      emit("thrown", { vx: throwVX, vy: throwVY });
      // ---- #conquistas: "thrown10" conta arremessos de verdade (só
      // chega aqui quando a física de arremesso realmente ativa, ver
      // THROW_MIN_SPEED em input.js — não um arrasto solto suave) ----
      stats.throws++;
      checkAchievements();
      rafId = scheduleFrame(throwIsFloating ? throwStepFloat : throwStep);
    }
    // ghost/ufo: sem gravidade, só desaceleram no ar por resistência até
    // parar — ricocheteiam nas 4 bordas da área visível (igual já
    // flutuam livre só dentro da viewport), mas nunca "caem": a reação
    // de tontura/desmaio acontece flutuando, onde quer que tenham
    // parado, nunca no chão.
    function throwStepFloat(ts) {
      if (state !== STATE.THROWN) return;
      var dt = Math.min((ts - throwLastTs) / 1000, 0.032);
      throwLastTs = ts;
      var speed = Math.hypot(throwVX, throwVY);
      if (speed > 0) {
        var dragFactor = Math.max(0, 1 - (THROW_FLOAT_DRAG * dt) / speed);
        throwVX *= dragFactor;
        throwVY *= dragFactor;
      }
      var nx = pos.x + throwVX * dt;
      var ny = pos.y + throwVY * dt;

      var minX = window.scrollX + 2;
      var maxX = window.scrollX + window.innerWidth - size - 2;
      var minY = window.scrollY + 2;
      var maxY = window.scrollY + window.innerHeight - size - 2;
      var bounced = false;
      if (nx < minX) {
        nx = minX;
        throwVX = -throwVX * THROW_WALL_RESTITUTION;
        bounced = true;
      } else if (nx > maxX) {
        nx = maxX;
        throwVX = -throwVX * THROW_WALL_RESTITUTION;
        bounced = true;
      }
      if (ny < minY) {
        ny = minY;
        throwVY = -throwVY * THROW_WALL_RESTITUTION;
        bounced = true;
      } else if (ny > maxY) {
        ny = maxY;
        throwVY = -throwVY * THROW_WALL_RESTITUTION;
        bounced = true;
      }
      pos.x = nx;
      pos.y = ny;
      applyPos();
      updateDebug();

      if (bounced) {
        var impact = Math.hypot(throwVX, throwVY);
        if (impact > throwPeakImpact) throwPeakImpact = impact;
        var bounceIntensity = clamp(impact / THROW_MAX_SPEED, 0.2, 1);
        playImpactSound(240, 0.05, bounceIntensity, 0.04, 0.14);
        effects.spawnParticles(pos.x + size / 2, pos.y + size / 2);
      }

      if (Math.hypot(throwVX, throwVY) < THROW_SLIDE_STOP_SPEED) {
        standingEl = null;
        // Espécies que flutuam livre nunca desmaiam de verdade (o
        // ghost já "morreu" antes, e um disco voador nunca toca o
        // chão pra desmaiar nele) — no máximo ficam tontas/assustadas.
        playThrowImpactReaction(false);
        return;
      }
      rafId = scheduleFrame(throwStepFloat);
    }
    // Voo físico: gravidade de verdade, ricocheteando nas paredes
    // esquerda/direita/teto da área visível (perdendo energia a cada
    // batida) até encontrar o "chão" — a borda inferior da página
    // visível AGORA, nunca a de baixo do documento inteiro — e então
    // passa pro arrasto (ver startThrowSlide). Nunca ignora o chão: é
    // a única condição que de fato encerra o voo, então ele sempre
    // acaba pousando ali, mais cedo ou mais tarde.
    function throwStep(ts) {
      if (state !== STATE.THROWN) return;
      var dt = Math.min((ts - throwLastTs) / 1000, 0.032);
      throwLastTs = ts;
      throwVY += THROW_GRAVITY * dt;
      var nx = pos.x + throwVX * dt;
      var ny = pos.y + throwVY * dt;

      var minX = window.scrollX + 2;
      var maxX = window.scrollX + window.innerWidth - size - 2;
      var minY = window.scrollY + 2;
      var floorY = window.scrollY + window.innerHeight - size;
      var bounced = false;
      // Velocidade de ANTES do ricochete (a restituição, logo abaixo,
      // sempre perde energia — nunca bate em 2300px/s DEPOIS de um
      // ricochete, já que o arremesso em si tem teto de 2800px/s). O
      // espalhar do magnetic precisa da força real do baque, não do
      // que sobrou depois de perder metade da energia na parede.
      var preBounceSpeed = Math.hypot(throwVX, throwVY);
      if (nx < minX) {
        nx = minX;
        throwVX = -throwVX * THROW_WALL_RESTITUTION;
        bounced = true;
      } else if (nx > maxX) {
        nx = maxX;
        throwVX = -throwVX * THROW_WALL_RESTITUTION;
        bounced = true;
      }
      if (ny < minY) {
        ny = minY;
        throwVY = -throwVY * THROW_WALL_RESTITUTION;
        bounced = true;
      }

      if (ny >= floorY) {
        // Bateu no chão: nunca "passa direto" dele — trava exatamente
        // na linha certa (nunca abaixo) e vira arrasto, carregando a
        // velocidade horizontal que ainda tinha no momento do impacto.
        var floorImpact = Math.hypot(throwVX, throwVY);
        if (floorImpact > throwPeakImpact) throwPeakImpact = floorImpact;
        // Intensidade do baque — som e volume devem refletir a força
        // real do impacto, não ser sempre o mesmo "toc" não importa se
        // foi um tombo leve ou uma pancada forte.
        var floorIntensity = clamp(floorImpact / THROW_MAX_SPEED, 0.2, 1);
        // Decide aqui, no instante do impacto, se vai desmaiar — o
        // impacto do chão é sempre o último que pode contar (depois
        // disso só arrasto, sem mais choques), então throwPeakImpact
        // já está no valor final que a reação vai usar.
        throwWillFaint = throwPeakImpact >= THROW_FAINT_IMPACT;
        pos.x = nx;
        pos.y = floorY;
        applyPos();
        if (throwWillFaint) {
          // Vai desmaiar: continua rolando (ver throwSlideStep) em vez
          // de endireitar — desmaia na posição exata em que parar de
          // rolar, não de pé.
        } else {
          // Não vai desmaiar: só tontura, continua caindo em pé —
          // desacelera o giro até a posição ereta mais próxima em vez
          // de travar em 0deg num único quadro (um giro de verdade não
          // para instantaneamente ao tocar o chão, ele vai freando).
          var nearestUpright = Math.round(throwSpinDeg / 360) * 360;
          svgSpinSetTransition("transform 0.18s ease-out");
          svgSpinSet(nearestUpright);
          trackCosmetic(
            setTimeout(function () {
              svgSpinClear();
            }, 190)
          );
        }
        standingEl = null;
        playImpactSound(220, 0.06, floorIntensity, 0.05, 0.15);
        effects.spawnParticles(pos.x + size / 2, pos.y + size / 2);
        startThrowSlide(throwVX);
        return;
      }

      pos.x = nx;
      pos.y = ny;
      applyPos();
      throwSpinDeg += throwVX * dt * THROW_SPIN_RATE;
      svgSpinSet(throwSpinDeg);
      updateDebug();
      // ---- #rastro-de-voo: em pleno voo (chegou até aqui sem bater em
      // nada neste quadro) — um a cada THROW_TRAIL_EVERY_N_FRAMES
      // quadros, nunca todo quadro, pra não sobrecarregar; o próprio
      // effects.spawnTrail cuida do teto de elementos vivos ao mesmo
      // tempo e da limpeza (ver impact-effects.js). ----
      throwTrailFrame++;
      if (throwTrailFrame % THROW_TRAIL_EVERY_N_FRAMES === 0) {
        effects.spawnTrail(pos.x, pos.y, size);
      }

      if (bounced) {
        var impact = Math.hypot(throwVX, throwVY);
        if (impact > throwPeakImpact) throwPeakImpact = impact;
        // Mesma ideia do baque no chão: um raspão de leve na parede não
        // pode soar igual a uma batida forte.
        var bounceIntensity = clamp(impact / THROW_MAX_SPEED, 0.2, 1);
        playImpactSound(240, 0.05, bounceIntensity, 0.04, 0.14);
        effects.spawnParticles(pos.x + size / 2, pos.y + size / 2);
        // Jogado com força e bateu numa parede/teto: pro magnetic, os
        // pedaços se soltam e se espalham em vez de só ricochetear
        // inteiro — substitui a tontura/desmaio normal dele só nesse
        // caso (ver startMagnetScatter).
        if (species === "magnetic" && preBounceSpeed >= THROW_FAINT_IMPACT) {
          // O corpo trava exatamente no ponto do baque — a partir
          // daqui quem continua a animação são as peças soltas
          // (startMagnetScatter), não o voo do corpo inteiro.
          startMagnetScatter(preBounceSpeed);
          return;
        }
      }
      rafId = scheduleFrame(throwStep);
    }
    // Arrasto no chão: a velocidade horizontal que sobrou do impacto
    // vai freando por atrito até parar — "se arrasta um pouco de
    // acordo com a velocidade" (quanto mais forte bateu, mais longe
    // escorrega) — só então reage (tontura/desmaio).
    function startThrowSlide(vx) {
      throwVX = vx;
      throwOnGround = true;
      throwLastTs = performance.now();
      rafId = scheduleFrame(throwSlideStep);
    }
    function throwSlideStep(ts) {
      if (state !== STATE.THROWN) return;
      var dt = Math.min((ts - throwLastTs) / 1000, 0.032);
      throwLastTs = ts;
      var decel = THROW_SLIDE_FRICTION * dt;
      if (Math.abs(throwVX) <= decel) throwVX = 0;
      else throwVX += throwVX > 0 ? -decel : decel;
      var minX = window.scrollX + 2;
      var maxX = window.scrollX + window.innerWidth - size - 2;
      pos.x = clamp(pos.x + throwVX * dt, minX, maxX);
      applyPos();
      // Vai desmaiar: continua rolando, girando junto com a mesma
      // velocidade (já freando pelo atrito) que também freia o
      // arrasto — pára de rolar exatamente quando pára de escorregar,
      // na posição em que realmente ficou, não de pé.
      if (throwWillFaint) {
        throwSpinDeg += throwVX * dt * THROW_SPIN_RATE;
        svgSpinSet(throwSpinDeg);
      }
      if (Math.abs(throwVX) < THROW_SLIDE_STOP_SPEED) {
        throwOnGround = false;
        // Se o magnetic já se espalhou em pedaços (ver
        // startMagnetScatter), é essa sequência quem decide quando ele
        // acorda/volta a andar — não a tontura/desmaio normal.
        if (!magnetScattering) playThrowImpactReaction(throwWillFaint);
        return;
      }
      rafId = scheduleFrame(throwSlideStep);
    }
    function playThrowImpactReaction(severe) {
      // O voo físico (throwStep/throwSlideStep) já terminou, mas o
      // estado continua STATE.THROWN enquanto ele fica tonto/desmaiado
      // — de propósito: qualquer sistema de fundo que só age com
      // state===WALKING (aceno, espelho, espiada de borda, soneca por
      // inatividade...) precisa continuar bloqueado durante essa pausa,
      // senão invade o patrolTimer compartilhado e cancela o despertar
      // antes da hora (foi exatamente isso que, numa versão anterior
      // desse código, fazia ele acordar cedo demais). throwRecovering
      // só existe pra avisar resumeLoopIfNeeded que não há voo pra
      // retomar nesse meio-tempo, já que aqui não roda nenhum rAF.
      throwRecovering = true;
      // ---- #9/#43: conta pro abuso mesmo quando a espécie flutua
      // livre e por isso nunca desmaia de verdade (severe sempre false
      // nela, ver throwStepFloat) — o que importa aqui é a força real
      // do baque, não se ele resultou em desmaio visível.
      if (throwPeakImpact >= THROW_FAINT_IMPACT) registerSevereThrow();
      setMouth("sad");
      if (severe) {
        setClasses("pm-out pm-fainted");
        bubble.show("💫", 2600);
        clearTimeout(patrolTimer);
        patrolTimer = setTimeout(function () {
          if (!throwRecovering) return;
          throwRecovering = false;
          state = STATE.WALKING;
          updateAria();
          mascot.classList.remove("pm-fainted");
          // O giro em que ele desmaiou (rolou até parar, ver
          // throwSlideStep) fica no giro inline do voo — sem isso ele
          // acordava e seguia andando pra sempre tombado de lado,
          // porque só a espécie square limpa esse transform sozinha
          // (squareClearVisual, dentro de startJumpTo).
          svgSpinClear();
          bubble.show(randomFrom(dict.fainted), 2200);
          setMouth("neutral");
          if (resting) return;
          startJumpTo(pickNearestTarget());
        }, 2800);
      } else {
        setClasses("pm-out pm-dizzy");
        bubble.show(randomFrom(dict.thrown), 1900);
        clearTimeout(patrolTimer);
        patrolTimer = setTimeout(function () {
          if (!throwRecovering) return;
          throwRecovering = false;
          state = STATE.WALKING;
          updateAria();
          mascot.classList.remove("pm-dizzy");
          // Mesmo cuidado do desmaio: garante que nenhum giro residual
          // sobreviva à tontura, não importa a espécie.
          svgSpinClear();
          if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
          if (resting) return;
          startJumpTo(pickNearestTarget());
        }, 1300);
      }
    }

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

    // ---- reações a scroll/redimensionamento/formulário/erro de script:
    // isoladas em page-events.js ----
    var pageEvents = createPageEventReactions({
      mascot: mascot,
      STATE: STATE,
      getState: getState,
      isResting: isResting,
      clearPatrolTimer: function () {
        clearTimeout(patrolTimer);
      },
      scrollMode: scrollMode,
      startFallTo: startFallTo,
      startJumpTo: startJumpTo,
      pickNearestTarget: pickNearestTarget,
      bubble: bubble,
      t: t,
      isNearMascot: isNearMascot,
      setMouth: setMouth,
      debugEnabled: debugEnabled,
      onViewportVisibilityChange: onViewportVisibilityChange,
    });

    // ---- #tour: modo "tour guiado" sob demanda (ver startTour() na
    // API pública) — isolado em tour.js, mesmo padrão dos outros
    // módulos de comportamento. ----
    var tour = createTour({
      STATE: STATE,
      getState: getState,
      emerge: emerge,
      startJumpTo: startJumpTo,
      bubble: bubble,
      rectPage: rectPage,
      getSize: function () {
        return size;
      },
      steps: tourSteps,
    });

    // ---- efeitos "de enfeite" (aceno, espelho, piscar, glitch, chilro,
    // troca de período do dia, folha que cai): isolados em
    // ambient-fx.js ----
    var ambientFx = createAmbientFx({
      mascot: mascot,
      mascotSvg: mascotSvg,
      STATE: STATE,
      getState: getState,
      isResting: isResting,
      species: species,
      setMirrorActive: setMirrorActive,
      audio: audio,
      bubble: bubble,
      setMouth: setMouth,
      emit: emit,
      t: t,
      pos: pos,
      getSize: function () {
        return size;
      },
      reducedFlash: reducedFlash,
      applyAmbientAccessories: applyAmbientAccessories,
      getLastPeriodBucket: getLastPeriodBucket,
      setLastPeriodBucket: setLastPeriodBucket,
      spawnConfetti: spawnConfetti,
      // #baby-dino-espirro: ver spawnParticles em impact-effects.js.
      spawnParticles: spawnParticles,
    });

    // ---- de vez em quando, ele vai até a ponta de onde está, se
    // inclina pra olhar lá embaixo e comenta a altura. Loop próprio (não
    // mexe no walkStep/patrolTimer compartilhado) pra que, se algo
    // interromper no meio do caminho (scroll, arrasto, susto), ele
    // simplesmente pare sem deixar nenhum estado travado ----
    function scheduleEdgePeek() {
      clearTimeout(edgePeekTimer);
      edgePeekTimer = setTimeout(function () {
        // Medo de altura não faz sentido pra ghost/ufo: flutuam livre,
        // nunca estão "em cima" de um elemento com uma borda de verdade.
        if (state === STATE.WALKING && !resting && species !== "ghost" && species !== "ufo" && species !== "fish-in-bubble") startEdgePeek();
        scheduleEdgePeek();
      }, 15000 + Math.random() * 18000);
    }
    function startEdgePeek() {
      clearTimeout(patrolTimer);
      cancelFrame(rafId);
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
        if (species !== "ghost" && species !== "ufo" && species !== "fish-in-bubble") pos.y = edge.y;
        applyPos();
        mascot.classList.remove("pm-walking");
        clearSpeciesVisual();
        if (species === "circle") circleSettleFlat();
        performEdgePeek();
        return;
      }
      if (!speciesMove.isSquareTumbleFlip()) {
        faceTowards(dx);
      }
      advanceGroundMove(dx, dist, dt);
      applyPos();
      updateDebug();
      rafId = scheduleFrame(function (nextTs) {
        edgePeekWalkStep(nextTs, edgeX, ts);
      });
    }
    function performEdgePeek() {
      mascot.classList.add("pm-peeking-down");
      setMouth("surprised");
      emit("peek", {});
      // ---- rastreado (não só cosmético): esse callback chama
      // startLoop(), que recria rafId via scheduleFrame() — se a
      // instância for destruída nesse 1.5s e esse timer não for
      // cancelado, ele religaria sozinho o laço de animação (rAF) de
      // uma instância já destruída, sobre um nó possivelmente fora do
      // DOM, pra sempre. ----
      trackCosmetic(
        setTimeout(function () {
          if (state !== STATE.WALKING) return;
          mascot.classList.remove("pm-peeking-down");
          setMouth("neutral");
          bubble.queue(randomFrom(dict.height), 2400);
          startPatrolSegment();
          mascot.classList.add("pm-walking");
          startLoop();
        }, 1500)
      );
    }


    // ---- de vez em quando, se quiser e a âncora estiver visível, ele
    // volta sozinho (igual o Mário entrando no cano) ----
    function isAnchorVisible() {
      return elVisible(activeAnchor().triggerEl);
    }
    function scheduleHomesickCheck() {
      clearTimeout(homesickTimer);
      // ---- #afeto: quem respondeu "sim" ao diálogo de patamar máximo
      // (ver affection.js) fica por mais tempo — a checagem acontece
      // mais espaçada e com uma chance bem menor de decidir voltar,
      // em vez de só uma frase diferente. ----
      var stayLonger = affection.isStayLonger();
      var chance = stayLonger ? 0.12 : 0.35;
      var minDelay = stayLonger ? 20000 : 9000;
      var spanDelay = stayLonger ? 25000 : 9000;
      homesickTimer = setTimeout(function () {
        if (state === STATE.WALKING && !resting && isAnchorVisible() && Math.random() < chance) {
          clearTimeout(patrolTimer);
          startPipeHome();
          return;
        }
        scheduleHomesickCheck();
      }, minDelay + Math.random() * spanDelay);
    }

    // ---- #11: "soluço" visual raríssimo e surreal — um glitch rápido
    // e puramente cosmético (CSS puro, ver .pm-hiccup/@keyframes
    // pm-hiccup-glitch no CSS), nunca tocando diretamente no transform
    // inline de cada .pm-px (várias espécies já usam isso pra animar
    // partes próprias — robot/magnetic/baby-dino etc. — mexer ali por
    // fora quebraria essas animações). Sem efeito funcional nenhum,
    // só estética. ----
    function scheduleHiccup() {
      clearTimeout(hiccupTimer);
      hiccupTimer = setTimeout(function () {
        if (state === STATE.WALKING && !resting && Math.random() < 0.08) triggerHiccup();
        scheduleHiccup();
      }, 120000 + Math.random() * 180000);
    }
    function triggerHiccup() {
      mascot.classList.add("pm-hiccup");
      mascot.addEventListener("animationend", function onHiccupEnd(e) {
        if (e.target !== mascot) return;
        mascot.removeEventListener("animationend", onHiccupEnd);
        mascot.classList.remove("pm-hiccup");
      });
    }

    // ---- #8: de vez em quando, solta uma mentirinha inofensiva —
    // personalidade de "narrador não confiável" cheio de graça, sem
    // nenhum efeito além da fala em si (ver stats.lies, exposto por
    // getStats() pra quem quiser contar quantas vezes ele já mentiu). ----
    function scheduleCheekyLie() {
      clearTimeout(cheekyLieTimer);
      cheekyLieTimer = setTimeout(function () {
        if (state === STATE.WALKING && !resting && !sulking && Math.random() < 0.4) {
          stats.lies++;
          bubble.queue(randomFrom(dict.cheekyLie), 2400);
        }
        scheduleCheekyLie();
      }, 60000 + Math.random() * 60000);
    }
    function startPipeHome() {
      var r = rectPage(activeAnchor().triggerEl);
      var standSpot = { x: r.left + r.width / 2 - size / 2, y: r.top - FEET_OFFSET };
      startJumpTo(standSpot, function () {
        bubble.show(goodbyeMessage);
        mascot.classList.add("pm-waving");
        trackCosmetic(
          setTimeout(function () {
            bubble.hide();
            startPipeDescend();
          }, 1000)
        );
      });
    }
    function startPipeDescend() {
      cancelFrame(rafId);
      jumpFrom.x = pos.x;
      jumpFrom.y = pos.y;
      var r = rectPage(activeAnchor().triggerEl);
      target = { x: pos.x, y: r.top + r.height * 0.35 };
      jumpStart = performance.now();
      jumpDuration = 1300;
      state = STATE.RETURNING;
      // Sem "pm-out" desde já: a base ".pm-mascot" sozinha já é
      // z-index:-1, então ele nasce atrás da âncora a descida inteira,
      // não só na metade do caminho.
      setClasses("pm-pipe");
      audio.sfxPipe();
      rafId = scheduleFrame(pipeStep);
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
      rafId = scheduleFrame(pipeStep);
    }

    // ---- voltar pra dentro da âncora: sugado, girando, some por trás ----
    function startReturn() {
      // hide() pode chamar isso com state===THROWN (guard mais
      // permissivo que o do clique no gatilho) — sem isso, o loop do
      // arremesso/espalhar do magnetic (rafId/magnetScatterRafId são
      // variáveis separadas) ficava órfão rodando em paralelo, e ao
      // terminar fazia state=WALKING, reaparecendo o mascote depois
      // da página já ter mandado escondê-lo.
      cancelThrow();
      cancelFrame(rafId);
      clearTimeout(patrolTimer);
      clearSpeciesVisual();
      document.removeEventListener("mousemove", onDragMove);
      document.removeEventListener("mouseup", onDragEnd);
      bubble.hide();
      returnFrom.x = pos.x;
      returnFrom.y = pos.y;
      target = homeSpot();
      returnStart = performance.now();
      var dist = Math.hypot(target.x - returnFrom.x, target.y - returnFrom.y);
      returnDuration = clamp(dist / 260, 0.45, 1.1) * 1000;
      // ---- #item2-áudio: fade out antes do som de "sugado" — ele (e
      // a trilha que ainda estiver tocando) somem suavemente junto com
      // a animação, em vez de cortar o som na marra quando a trilha
      // para de vez em finishReturn(). ----
      audio.fadeOut();
      audio.sfxSuck(returnDuration / 1000);
      state = STATE.RETURNING;
      setClasses("pm-out pm-returning");
      rafId = scheduleFrame(returnStep);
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
      rafId = scheduleFrame(returnStep);
    }
    function finishReturn() {
      ambientFx.stopArmWave();
      clearTimeout(homesickTimer);
      ambientFx.stopMirror();
      clearTimeout(edgePeekTimer);
      clearTimeout(cheekyLieTimer);
      clearTimeout(hiccupTimer);
      mirrorActive = false;
      audio.stopMusic();
      // ---- #item3-áudio: escondido = "dormindo" de novo, zera a
      // contagem de tempo acordado e desliga a variação rítmica até o
      // próximo emerge() reiniciar o timer. ----
      clearTimeout(awakeVariationTimer);
      audio.setLongSession(false);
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
      idle.schedulePeek();
    }

    // ---- clicar (pulo) ou arrastar o bichinho ----
    // ---- #17: "modo foto" — clicar de novo rápido (duplo clique)
    // congela a pose com um flash, em vez do pulinho de cutucada normal.
    // Detectado aqui, no mousedown, e não por um listener de "dblclick"
    // à parte: o segundo clique de um duplo clique já teria disparado o
    // ciclo normal de arrasto/cutucada antes do "dblclick" do navegador
    // sequer existir. ----
    // ---- entrada do usuário (clique/toque/arrasto/modo foto): isolada
    // em input.js ----
    var inputHandling = createInputHandling({
      mascot: mascot,
      STATE: STATE,
      getState: getState,
      setState: setState,
      isResting: function () {
        return resting;
      },
      wakeFromResting: wakeFromResting,
      getRafId: getRafId,
      clearPatrolTimer: function () {
        clearTimeout(patrolTimer);
      },
      species: species,
      clearSpeciesVisual: clearSpeciesVisual,
      slimeSplatImpact: slimeSplatImpact,
      bubbleSqueezeImpact: bubbleSqueezeImpact,
      setClasses: setClasses,
      audio: audio,
      bubble: bubble,
      setMouth: setMouth,
      registerPoke: registerPoke,
      emit: emit,
      // ---- #4-throwIntensity: escala também o limiar de velocidade
      // de soltura que ativa a física de arremesso de verdade (ver
      // THROW_MIN_SPEED logo no topo de input.js) — abaixo de 1 fica
      // mais fácil de ativar (threshold menor), acima fica preciso
      // mais deliberado (threshold maior). ----
      throwIntensity: throwIntensity,
      faceTowards: faceTowards,
      pos: pos,
      applyPos: applyPos,
      size: size,
      speciesTorso: speciesTorso,
      touchMouseActivity: function () {
        lastMouseMove = performance.now();
      },
      resetPatrolCount: function () {
        patrolCount = 0;
      },
      startJumpTo: startJumpTo,
      startThrow: startThrow,
      cancelThrow: cancelThrow,
      pickNearestTarget: pickNearestTarget,
      startPatrolSegment: startPatrolSegment,
      startLoop: startLoop,
      stats: stats,
      playful: playful,
      dict: dict,
      dragPhrases: dragPhrases,
      pokePhrases: pokePhrases,
      strongPokePhrase: strongPokePhrase,
      getLastCelebrationAt: getLastCelebrationAt,
      t: t,
      checkAchievements: checkAchievements,
      dragGuide: dragGuide,
      color: color,
      // ---- #afeto: soma pontos em interações positivas (cutucada sem
      // irritar, carinho, high-five) e às vezes troca a frase padrão
      // por uma exclusiva do patamar atual — ver affection.js. ----
      affectionAdd: affection.add,
      affectionPickPokePhrase: affection.pickPokePhrase,
      // ---- #25/#9: carinho de verdade "lava" a sujeira de
      // negligência acumulada E conta pro perdão do rancor por abuso
      // de arremesso, nessa ordem (ver notifyPetted em awareness.js e
      // registerGentlePetForGrudge acima) ----
      onPetted: function () {
        awareness.notifyPetted();
        registerGentlePetForGrudge();
      },
      isSulking: isSulking,
      isWary: isWary,
      onSoftRelease: onSoftRelease,
    });
    var onDragMove = inputHandling.onDragMove;
    var onDragEnd = inputHandling.onDragEnd;
    var onTouchMove = inputHandling.onTouchMove;
    var onTouchEnd = inputHandling.onTouchEnd;

    // ---- #22: pausa quando a aba sai de foco, retoma de onde parou ----
    function resumeLoopIfNeeded() {
      // Pulo/queda/retorno/arremesso em voo nunca foram realmente
      // cancelados (ver pauseAllActivity/jumpFlightKeptAlive) — o
      // próprio loop nunca parou, então não há nada pra reagendar
      // aqui; fazer isso mesmo assim criaria um SEGUNDO loop rodando
      // por cima do original (dobraria a velocidade do pulo/giro).
      if (jumpFlightKeptAlive) {
        jumpFlightKeptAlive = false;
        return;
      }
      if (state === STATE.WALKING && !resting) {
        lastFrame = null;
        rafId = scheduleFrame(walkStep);
      } else if (state === STATE.JUMPING) {
        jumpStart = performance.now();
        rafId = scheduleFrame(jumpStep);
      } else if (state === STATE.FALLING) {
        jumpStart = performance.now();
        rafId = scheduleFrame(fallStep);
      } else if (state === STATE.THROWN) {
        // Se já estiver só tonto/desmaiado esperando acordar
        // (throwRecovering), não há voo pra retomar: é um setTimeout
        // comum, que continua contando sozinho mesmo em segundo plano.
        if (!throwRecovering) {
          throwLastTs = performance.now();
          rafId = scheduleFrame(throwIsFloating ? throwStepFloat : throwOnGround ? throwSlideStep : throwStep);
        }
      } else if (state === STATE.RETURNING) {
        if (mascot.classList.contains("pm-pipe")) {
          jumpStart = performance.now();
          rafId = scheduleFrame(pipeStep);
        } else {
          returnStart = performance.now();
          rafId = scheduleFrame(returnStep);
        }
      }
    }
    // ---- #26: com a aba em segundo plano, não só a animação em rAF
    // pausa (acima) — os timers de deambulação "de enfeite" também, pra
    // não gastar CPU/bateria numa aba esquecida aberta. Ao voltar, cada
    // um recomeça sua própria janela aleatória do zero. ----
    function pauseAmbientTimers() {
      ambientFx.stopArmWave();
      clearTimeout(homesickTimer);
      ambientFx.stopMirror();
      clearTimeout(edgePeekTimer);
      clearTimeout(cheekyLieTimer);
      clearTimeout(hiccupTimer);
      ambientFx.stopPeriodCheck();
      ambientFx.stopLeaf();
      ambientFx.stopCarnivalConfetti();
      ambientFx.stopMagneticDust();
      ambientFx.stopSlimeDrip();
      ambientFx.stopCactoFlower();
      ambientFx.stopCactoSpine();
      ambientFx.stopUfoBeam();
      ambientFx.stopUfoBeep();
      ambientFx.stopBubbleRise();
      ambientFx.stopBubbleGlug();
    }
    function resumeAmbientTimersIfNeeded() {
      if (dormant || state !== STATE.WALKING) return;
      scheduleHomesickCheck();
      scheduleEdgePeek();
      scheduleCheekyLie();
      scheduleHiccup();
      ambientFx.scheduleArmWave();
      ambientFx.scheduleMirrorMoment();
      ambientFx.schedulePeriodCheck();
      ambientFx.scheduleLeaf();
      if (mascot.classList.contains("pm-costume-carnival")) ambientFx.scheduleCarnivalConfetti();
      if (species === "magnetic") ambientFx.scheduleMagneticDust();
      if (species === "slime") ambientFx.scheduleSlimeDrip();
      if (species === "cacto") {
        ambientFx.scheduleCactoFlower();
        ambientFx.scheduleCactoSpine();
      }
      if (species === "ufo") {
        ambientFx.scheduleUfoBeam();
        ambientFx.scheduleUfoBeep();
      }
      if (species === "fish-in-bubble") {
        ambientFx.scheduleBubbleRise();
        ambientFx.scheduleBubbleGlug();
      }
    }
    // ---- #26-viewport: pausa/retomada COMPLETA — vai além do
    // pauseAmbientTimers/resumeAmbientTimersIfNeeded acima (que só
    // cobre os timers "de enfeite"). Chama também o pause()/resume()
    // de cada módulo que ganhou o par nesta leva (idle/mood/proximity/
    // tour/bubble/audio) e os três setInterval que moram aqui mesmo em
    // mascot.js (footstep/greet/tag) — nenhum deles checava
    // visibilidade antes. ----
    function pauseAllActivity() {
      // ---- #26-sem-prisão-fora-da-tela: ver declaração de
      // jumpFlightKeptAlive acima — pulo/queda/retorno (pipe ou não)
      // e arremesso ainda em voo (não só tonto/desmaiado esperando
      // acordar) NUNCA são cancelados aqui, pra nunca travar o
      // mascote fora da área visível a meio caminho de voltar. Só
      // andar normal (walkStep) é cancelado de verdade — ele recomeça
      // limpo do zero ao retomar, sem risco nenhum, já que
      // handleScrollCheck (page-events.js) cuida de converter "parado
      // fora da tela andando" num pulo/queda assim que notar.
      var inFlight =
        state === STATE.JUMPING ||
        state === STATE.FALLING ||
        state === STATE.RETURNING ||
        (state === STATE.THROWN && !throwRecovering);
      jumpFlightKeptAlive = inFlight;
      if (!inFlight) cancelFrame(rafId);
      pauseAmbientTimers();
      idle.pause();
      mood.pause();
      proximity.pause();
      tour.pause();
      bubble.pause();
      audio.pause();
      sensors.pause();
      clearInterval(footstepTimer);
      footstepTimer = null;
      clearInterval(greetCheckTimer);
      greetCheckTimer = null;
      clearInterval(tagCheckTimer);
      tagCheckTimer = null;
      clearInterval(fightCuddleCheckTimer);
      fightCuddleCheckTimer = null;
    }
    function resumeAllActivityIfNeeded() {
      // só retoma de verdade quando NENHUM dos dois motivos de pausa
      // ainda vale — ver tabHidden/offViewport acima.
      if (tabHidden || offViewport) return;
      resumeLoopIfNeeded();
      resumeAmbientTimersIfNeeded();
      idle.resume();
      mood.resume();
      proximity.resume();
      tour.resume();
      bubble.resume();
      audio.resume();
      sensors.resume();
      if (!footstepTimer) footstepTimer = setInterval(footstepTick, 300);
      if (!greetCheckTimer) greetCheckTimer = setInterval(greetCheckTick, 1500);
      if (!tagCheckTimer) tagCheckTimer = setInterval(tagCheckTick, 350);
      if (!fightCuddleCheckTimer) fightCuddleCheckTimer = setInterval(fightCuddleCheckTick, 400);
    }
    // ---- um boolean virou true (pausa) ou os dois viraram false
    // (retoma) — chamada pelos dois gatilhos (onVisibilityChange logo
    // abaixo e onViewportVisibilityChange, vindo do IntersectionObserver
    // de page-events.js) depois de cada um atualizar sua própria
    // variável. Idempotente o bastante pra ser chamada mais de uma vez
    // seguida com o mesmo resultado (clearTimeout/clearInterval em algo
    // já nulo, ou audioCtx.suspend() já suspenso, não fazem nada). ----
    function updatePauseState() {
      if (tabHidden || offViewport) {
        pauseAllActivity();
      } else {
        resumeAllActivityIfNeeded();
      }
    }
    function onVisibilityChange() {
      tabHidden = document.hidden;
      updatePauseState();
    }
    function onViewportVisibilityChange(visible) {
      var next = !visible;
      if (next === offViewport) return;
      offViewport = next;
      updatePauseState();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);

    // ---- #33: dança do easter egg (Konami Code) — só se estiver de
    // fato andando por aí; parado/escondido, ignora o convite ----
    function dance() {
      if (state !== STATE.WALKING || resting) return;
      cancelFrame(rafId);
      clearTimeout(patrolTimer);
      clearSpeciesVisual();
      mascot.classList.remove("pm-walking");
      mascot.classList.add("pm-dancing");
      setMouth("happy");
      bubble.show(t("dance"), 2200);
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

    // ---- #46: comando secreto "whoami" (ver features/trivia-
    // command.js) — recita uma curiosidade real sobre a própria
    // construção, sem interromper a locomoção (diferente de dance()
    // acima, que troca a caminhada por uma animação própria) ----
    var triviaMouthResetTimer = null;
    function reciteTrivia() {
      if (state !== STATE.WALKING || resting) return;
      setMouth("happy");
      bubble.show(randomFrom(dict.triviaFacts), 3400);
      clearTimeout(triviaMouthResetTimer);
      triviaMouthResetTimer = setTimeout(function () {
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      }, 3400);
    }

    // ---- #6: bichinhos de outras instâncias se notam quando perto ----
    var selfHandle = {
      getPos: function () {
        return pos;
      },
      getState: function () {
        return state;
      },
      // ---- #pega-pega: diferente de getState() === WALKING (que
      // continua "ligado" nas pausas entre um trecho e outro da
      // patrulha, ver walkStep), isso reflete só o instante em que o
      // corpo está mesmo deslizando (classe ".pm-walking", a mesma que
      // a CSS anima as pernas) — é isso que decide se duas instâncias
      // estão de fato "andando" uma perto da outra, não só "disponíveis
      // pra andar". ----
      isMoving: function () {
        return mascot.classList.contains("pm-walking");
      },
      dance: dance,
      trivia: reciteTrivia,
    };
    REGISTRY.push(selfHandle);

    // ---- #36: observa o conteúdo do próprio gatilho — se mudar
    // enquanto ele está andando por aí, uma reaçãozinha de curiosidade ----
    if (window.MutationObserver) {
      contentObserver = new MutationObserver(function () {
        if (state === STATE.WALKING && !resting && performance.now() > contentCuriosityCooldownUntil) {
          contentCuriosityCooldownUntil = performance.now() + 20000;
          mascot.classList.add("pm-curious");
          trackCosmetic(
            setTimeout(function () {
              mascot.classList.remove("pm-curious");
            }, 900)
          );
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
        // O caso mais comum na prática não é o nosso próprio wrapper
        // sumir (quem removeria?), e sim o site (React/Vue etc.)
        // remover só o elemento original que ele envolveu — o wrapper
        // fica pra trás, vazio, sem disparar o caso abaixo sozinho.
        if (node === anchors[i].triggerEl || (node.contains && node.contains(anchors[i].triggerEl))) return true;
        if (node === anchors[i].wrapper || (node.contains && node.contains(anchors[i].wrapper))) return true;
      }
      return false;
    }
    if (window.MutationObserver) {
      // ---- #44: testemunha ocular — generaliza a reação de cima:
      // além do elemento em que ele está PISANDO (standingEl, reação
      // própria já existente acima), qualquer OUTRO elemento que suma
      // perto o bastante de onde ele está agora também vira uma
      // reação de espanto, com seu próprio cooldown e frase distinta
      // (witnessGoneComment, nunca elementGone). O nó removido já não
      // tem mais geometria própria (destacado da árvore no instante em
      // que o MutationObserver dispara) — por isso a distância é
      // medida a partir do PAI que perdeu o filho (mutations[i].target,
      // que continua no DOM), uma aproximação razoável de "onde" o
      // sumiço aconteceu.
      var witnessCooldownUntil = 0;
      removalObserver = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var removed = mutations[i].removedNodes;
          var witnessCheckedThisMutation = false;
          for (var j = 0; j < removed.length; j++) {
            var node = removed[j];
            if (node.nodeType !== 1) continue;
            if (standingEl && (node === standingEl || (node.contains && node.contains(standingEl)))) {
              standingEl = null;
              if (state === STATE.WALKING && !resting) {
                setMouth("surprised");
                bubble.queue(t("elementGone"), 1400);
                clearTimeout(patrolTimer);
                startJumpTo(pickJumpTarget());
              }
              continue;
            }
            if (anchorWasRemoved(node) && publicApi) {
              publicApi.destroy();
              return;
            }
            if (witnessCheckedThisMutation || mascot.contains(node) || state !== STATE.WALKING || resting) continue;
            witnessCheckedThisMutation = true;
            var now = performance.now();
            if (now < witnessCooldownUntil) continue;
            var parentEl = mutations[i].target;
            if (!parentEl || !parentEl.getBoundingClientRect) continue;
            var pr = parentEl.getBoundingClientRect();
            var pcx = pr.left + window.scrollX + pr.width / 2;
            var pcy = pr.top + window.scrollY + pr.height / 2;
            var dWitness = Math.hypot(pcx - (pos.x + size / 2), pcy - (pos.y + size / 2));
            if (dWitness < 260) {
              witnessCooldownUntil = now + 15000;
              setMouth("surprised");
              bubble.queue(randomFrom(dict.witnessGoneComment), 1800);
            }
          }
        }
      });
      removalObserver.observe(document.body, { childList: true, subtree: true });
    }

    function greetCheckTick() {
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
          bubble.show(walkingCount >= 3 ? t("greetCrowd") : t("greet"), 1200);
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
    }
    greetCheckTimer = setInterval(greetCheckTick, 1500);

    // ---- #pega-pega: duas instâncias (de qualquer espécie) que
    // passam muito perto uma da outra ENQUANTO AMBAS estão de fato
    // andando (não só "disponíveis pra andar", ver isMoving() acima)
    // trocam uma reação rápida de susto/riso — decisão de design: só
    // isso, nada de perseguição nem fuga de verdade (sem mudar
    // trajetória/velocidade de ninguém), pra ficar decorativo e simples
    // sem precisar controlar o estado interno da OUTRA instância a
    // partir daqui. Cada instância roda esta checagem por conta própria
    // (o mesmo padrão do greetCheckTimer acima) — quando as duas estão
    // perto e andando, as duas detectam a outra nos seus próprios
    // laços e cada uma reage sozinha, sem nenhuma coordenação entre
    // elas além do REGISTRY compartilhado. Limiar proporcional ao
    // próprio tamanho (1.5x), como pedido, em vez de um valor fixo em
    // px. Reaproveita startle() (já usado pro susto de clique fora
    // dele) e as frases de "scared" (já usadas pelo modo arisco) em vez
    // de criar reação/textos exclusivos pra mais esse encontro casual. ----
    var tagCooldownUntil = 0;
    function tagCheckTick() {
      if (state !== STATE.WALKING || resting || dormant) return;
      if (!selfHandle.isMoving()) return;
      var now = performance.now();
      if (now < tagCooldownUntil) return;
      for (var ti = 0; ti < REGISTRY.length; ti++) {
        var otherTag = REGISTRY[ti];
        if (otherTag === selfHandle) continue;
        if (otherTag.getState() !== STATE.WALKING || !otherTag.isMoving || !otherTag.isMoving()) continue;
        var otp = otherTag.getPos();
        var dTag = Math.hypot(otp.x - pos.x, otp.y - pos.y);
        if (dTag < size * 1.5) {
          tagCooldownUntil = now + 6000;
          startle();
          bubble.queue(randomFrom(dict.scared), 1400);
          break;
        }
      }
    }
    var tagCheckTimer = setInterval(tagCheckTick, 350);

    // ---- #20: duas instâncias que chegam a se ENCOSTAR de verdade
    // (bem mais perto que o #pega-pega acima) "brigam" ou se agarram —
    // mesma filosofia de tagCheckTick: puramente decorativo, cada
    // instância decide e reage sozinha (sem nenhum controle sobre o
    // estado da OUTRA, sem mudar trajetória/velocidade de ninguém),
    // via o mesmo REGISTRY compartilhado. A escolha entre brigar/
    // abraçar é por instância, não combinada entre as duas — às vezes
    // uma abraça enquanto a outra "briga", o que é só mais uma
    // variação de personalidade, não um bug. ----
    var fightCuddleCooldownUntil = 0;
    function fightCuddleCheckTick() {
      if (state !== STATE.WALKING || resting || dormant) return;
      if (!selfHandle.isMoving()) return;
      var now = performance.now();
      if (now < fightCuddleCooldownUntil) return;
      for (var fi = 0; fi < REGISTRY.length; fi++) {
        var otherFc = REGISTRY[fi];
        if (otherFc === selfHandle) continue;
        if (otherFc.getState() !== STATE.WALKING || !otherFc.isMoving || !otherFc.isMoving()) continue;
        var ofp = otherFc.getPos();
        var dFc = Math.hypot(ofp.x - pos.x, ofp.y - pos.y);
        if (dFc < size * 0.8) {
          fightCuddleCooldownUntil = now + 8000;
          if (Math.random() < 0.5) {
            mascot.classList.add("pm-bumped");
            trackCosmetic(
              setTimeout(function () {
                mascot.classList.remove("pm-bumped");
              }, 420)
            );
            bubble.queue(randomFrom(dict.fightReaction), 1600);
          } else {
            setMouth("happy");
            bubble.queue(randomFrom(dict.cuddleReaction), 1800);
            trackCosmetic(
              setTimeout(function () {
                if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
              }, 1800)
            );
          }
          break;
        }
      }
    }
    var fightCuddleCheckTimer = setInterval(fightCuddleCheckTick, 400);

    // ---- #21: solto (release sem velocidade de arremesso, ver
    // onSoftRelease em input.js) bem em cima de outra instância —
    // reação de "totem" puramente visual/decorativa, sem nenhuma
    // física de encaixe de verdade (não gruda nem acompanha a outra
    // instância depois — só o instante do pouso). ----
    function onSoftRelease(x, y) {
      for (var si = 0; si < REGISTRY.length; si++) {
        var otherSt = REGISTRY[si];
        if (otherSt === selfHandle) continue;
        var osp = otherSt.getPos();
        if (Math.hypot(osp.x - x, osp.y - y) < size * 0.9) {
          mascot.classList.add("pm-stacked-on");
          bubble.queue(randomFrom(dict.stackedOnComment), 1800);
          trackCosmetic(
            setTimeout(function () {
              mascot.classList.remove("pm-stacked-on");
            }, 1400)
          );
          break;
        }
      }
    }

    // ---- #seleção: reage ao ATO de selecionar um trecho relevante de
    // texto na página — NUNCA ao conteúdo (só o COMPRIMENTO da seleção
    // é lido, pra decidir se é "relevante" (>=18 caracteres, acima do
    // pedido na tarefa pra não disparar em cliques acidentais); o texto
    // em si nunca é guardado em nenhuma variável, nem aparece em
    // nenhuma fala/log/evento). Debounce: só reage quando a seleção
    // "se estabiliza" (nenhuma mudança nova por SELECTION_DEBOUNCE_MS),
    // não a cada pixel arrastado durante uma seleção longa. ----
    var SELECTION_DEBOUNCE_MS = 500;
    var SELECTION_MIN_LENGTH = 18;
    var SELECTION_COOLDOWN_MS = 8000;
    var selectionDebounceTimer = null;
    var selectionCooldownUntil = 0;
    function onSelectionChange() {
      clearTimeout(selectionDebounceTimer);
      selectionDebounceTimer = setTimeout(function () {
        if (state !== STATE.WALKING || resting || dormant) return;
        if (performance.now() < selectionCooldownUntil) return;
        var sel = window.getSelection ? window.getSelection() : null;
        // Só o tamanho é lido agora — a string em si (toString()) nunca
        // é guardada numa variável que sobrevive além desta linha.
        var selectionLength = sel ? sel.toString().length : 0;
        if (selectionLength < SELECTION_MIN_LENGTH) return;
        selectionCooldownUntil = performance.now() + SELECTION_COOLDOWN_MS;
        bubble.queue(randomFrom(dict.selectionComment), 2000);
      }, SELECTION_DEBOUNCE_MS);
    }
    document.addEventListener("selectionchange", onSelectionChange);

    // ---- #copy: reage ao EVENTO "copy" em si, nunca ao conteúdo da
    // área de transferência (o handler não lê event.clipboardData nem
    // nada parecido) ----
    var copyCooldownUntil = 0;
    function onCopyEvent() {
      if (state !== STATE.WALKING || resting || dormant) return;
      if (performance.now() < copyCooldownUntil) return;
      copyCooldownUntil = performance.now() + 4000;
      // ---- #5: exceção PONTUAL e documentada à regra "nunca ao
      // conteúdo" de cima — só pra checar se o texto copiado menciona
      // o PRÓPRIO mascote (o nome configurado em options.name, a
      // própria espécie, ou a palavra "mascote"/"mascot"). O texto só
      // existe dentro desta função, só pra essa comparação em memória
      // — nunca é guardado numa variável de escopo maior, logado,
      // enviado a nenhum lugar ou incluído em nenhum evento público. ----
      var copiedText = "";
      try {
        var sel = window.getSelection ? window.getSelection() : null;
        copiedText = sel ? sel.toString() : "";
      } catch (e) {
        copiedText = "";
      }
      var lower = copiedText.toLowerCase();
      var mentionsHim =
        !!lower &&
        ((mascotName && lower.indexOf(mascotName.toLowerCase()) !== -1) ||
          lower.indexOf(species) !== -1 ||
          /mascote|mascot/.test(lower));
      copiedText = "";
      lower = "";
      bubble.queue(randomFrom(mentionsHim ? dict.clipboardMentionReaction : dict.copyComment), 1600);
    }
    document.addEventListener("copy", onCopyEvent);

    // ---- #easter-egg-nome: digitar options.name em qualquer lugar da
    // página faz ele acenar (reaproveita "pm-waving", a mesma animação
    // de aceno do armWave em ambient-fx.js) — ver
    // features/name-easter-egg.js. Sem opts.name, vira um no-op (ver
    // guarda no próprio módulo). ----
    var nameEasterEgg = createNameEasterEgg({
      name: mascotName,
      onMatch: function () {
        if (state === STATE.HIDDEN || state === STATE.PEEKING || resting) return;
        mascot.classList.add("pm-waving");
        trackCosmetic(
          setTimeout(function () {
            mascot.classList.remove("pm-waving");
          }, 950)
        );
      },
    });

    // ---- clicar no(s) elemento(s) marcado(s): solta ou chama de volta ----
    function onTriggerClick() {
      if (state === STATE.HIDDEN || state === STATE.PEEKING) emerge();
      else if (state === STATE.WALKING || state === STATE.JUMPING || state === STATE.DRAGGING) startReturn();
    }
    // ---- #acessibilidade: Enter/Espaço fazem o mesmo que o clique —
    // sem isso, o tabindex="0" adicionado acima deixaria o elemento
    // focável à toa, sem nenhuma forma de ativá-lo pelo teclado.
    // preventDefault no Espaço evita rolar a página (comportamento
    // nativo de Espaço em elementos focáveis genéricos). ----
    function onTriggerKeydown(e) {
      if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
      e.preventDefault();
      onTriggerClick();
    }
    anchors.forEach(function (a) {
      a.triggerEl.addEventListener("click", onTriggerClick);
      a.triggerEl.addEventListener("keydown", onTriggerKeydown);
    });

    setClasses("pm-hidden");
    idle.schedulePeek();

    // ---- API pública desta instância ----
    publicApi = {
      emerge: function () {
        if (state === STATE.HIDDEN || state === STATE.PEEKING) emerge();
      },
      hide: function () {
        if (state !== STATE.HIDDEN && state !== STATE.PEEKING) startReturn();
      },
      getStats: function () {
        return {
          pokes: stats.pokes,
          drags: stats.drags,
          emerges: stats.emerges,
          throws: stats.throws,
          wakes: stats.wakes,
          lies: stats.lies,
        };
      },
      // ---- #afeto: pontuação e patamar atual (0 = sem patamar ainda,
      // 1/2/3 = conhecidos/amigos/melhores amigos — ver affection.js) ----
      getAffection: function () {
        return { score: affection.getScore(), tier: affection.getTier() };
      },
      // #tour: inicia o tour guiado configurado em options.tour, do
      // primeiro passo em diante (não dá pra retomar um tour parado no
      // meio — cada chamada começa do passo 0). Sem nenhum passo
      // configurado, não faz nada.
      startTour: function () {
        tour.start();
      },
      setMuted: function (v) {
        muted = typeof v === "boolean" ? v : !muted;
        try {
          if (window.localStorage) localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
        } catch (e) {
          /* ignora */
        }
        if (muted) audio.stopMusic();
        else if (state !== STATE.HIDDEN && state !== STATE.PEEKING) audio.startMusic();
        return muted;
      },
      isMuted: function () {
        return muted;
      },
      // #item1-áudio: ajusta o volume (0-1) em tempo real — tanto da
      // trilha de fundo que já estiver tocando quanto de qualquer som
      // futuro — sem precisar recriar a instância. Valores inválidos
      // são ignorados; valores fora de [0,1] são limitados (clamp).
      setVolume: function (v) {
        if (typeof v !== "number" || isNaN(v)) return volume;
        volume = clamp(v, 0, 1);
        audio.setVolume(volume);
        return volume;
      },
      getVolume: function () {
        return volume;
      },
      // #21: fala algo específico, sob demanda.
      say: function (text, ms) {
        if (typeof text !== "string" || !text) return;
        if (state === STATE.HIDDEN || state === STATE.PEEKING) return;
        bubble.queue(text, ms || 1800);
      },
      // #22: aciona uma reação a partir de um evento externo (de
      // negócio, por exemplo), sem precisar esperar ele decidir sozinho.
      react: function (emotion) {
        if (state === STATE.HIDDEN || state === STATE.PEEKING) return;
        if (emotion === "happy") {
          if (isResting()) wakeFromResting();
          lastCelebrationAt = performance.now();
          setMouth("happy");
          mascot.classList.add("pm-waving");
          spawnConfetti();
          trackCosmetic(
            setTimeout(function () {
              mascot.classList.remove("pm-waving");
              if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
            }, 1200)
          );
        } else if (emotion === "sad") {
          if (isResting()) wakeFromResting();
          setMouth("sad");
          trackCosmetic(
            setTimeout(function () {
              if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
            }, 1400)
          );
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
        trackCosmetic(
          setTimeout(function () {
            mascot.style.transition = "";
          }, 320)
        );
      },
      // #getPosition: posição ATUAL em coordenadas de página — o mesmo
      // sistema que pos.x/pos.y já usa internamente (ver applyPos()).
      // Lê a variável ao vivo, nunca uma posição congelada do create().
      getPosition: function () {
        return { x: pos.x, y: pos.y };
      },
      // #moveTo: teletransporte direto (sem animação) pra coordenadas
      // de página. Reaproveita applyPos() — a mesma função interna que
      // todo o resto do código usa pra refletir pos.x/y na tela — em
      // vez de duplicar a lógica de posicionamento.
      moveTo: function (x, y) {
        if (destroyed || typeof x !== "number" || typeof y !== "number" || isNaN(x) || isNaN(y)) return;
        // Chamado em pleno pulo/arremesso/retorno (ou o magnetic se
        // espalhando): cancela tudo que estiver rodando primeiro, no
        // mesmo padrão que cancelThrow()/startReturn() já usam antes
        // de uma mudança de estado abrupta — senão o rAF em andamento
        // continuaria escrevendo por cima da posição nova no quadro
        // seguinte, e o mascote "voltaria" sozinho pra trajetória antiga.
        cancelThrow();
        cancelFrame(rafId);
        clearTimeout(patrolTimer);
        clearSpeciesVisual();
        mascotSvg.style.transition = "";
        mascotSvg.style.transform = "";
        pos.x = x;
        pos.y = y;
        applyPos();
        standingEl = null;
        // Escondido/espiando: só guarda a posição pra quando emergir
        // de novo decidir sozinho (emerge() recalcula pos a partir da
        // âncora) — não há nada visível pra retomar agora.
        if (state === STATE.HIDDEN || state === STATE.PEEKING) return;
        state = STATE.WALKING;
        setClasses("pm-out pm-walking");
        startJumpTo(pickNearestTarget());
      },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        if (onBeforeDestroy) {
          try {
            onBeforeDestroy();
          } catch (e) {
            /* erro de quem integra não pode travar a limpeza */
          }
        }
        clearTimeout(patrolTimer);
        clearTimeout(treasureTimer);
        cosmeticTimers.forEach(clearTimeout);
        cosmeticTimers.length = 0;
        bubble.destroy();
        clearTimeout(homesickTimer);
        clearTimeout(edgePeekTimer);
        clearTimeout(cheekyLieTimer);
        clearTimeout(hiccupTimer);
        clearTimeout(awakeVariationTimer);
        mood.destroy();
        audio.destroy();
        ambientFx.destroy();
        inputHandling.destroy();
        idle.destroy();
        clearInterval(footstepTimer);
        clearInterval(greetCheckTimer);
        proximity.destroy();
        clearTimeout(danceTimer);
        clearTimeout(triviaMouthResetTimer);
        // Se a instância for destruída bem no meio do magnetic se
        // espalhando (voo, queda, tremor ou remontagem), esse loop
        // tem seu próprio rAF/timer (magnetScatterRafId/
        // magnetTrembleTimer), separados de rafId — sem isso, ele
        // continuaria rodando sobre um elemento já desanexado.
        resetMagnetPieces();
        speciesMove.destroy();
        cancelFrame(rafId);
        document.removeEventListener("mousemove", onDragMove);
        document.removeEventListener("mouseup", onDragEnd);
        document.removeEventListener("touchmove", onTouchMove);
        document.removeEventListener("touchend", onTouchEnd);
        effects.destroy();
        awareness.destroy();
        sensors.destroy();
        tabPresence.destroy();
        clearInterval(tooManyClonesTimer);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        document.removeEventListener("focusin", onFocusIn);
        pageEvents.destroy();
        tour.destroy();
        achievements.destroy();
        affection.destroy();
        nameEasterEgg.destroy();
        document.removeEventListener("selectionchange", onSelectionChange);
        clearTimeout(selectionDebounceTimer);
        document.removeEventListener("copy", onCopyEvent);
        clearInterval(tagCheckTimer);
        clearInterval(fightCuddleCheckTimer);
        clearInterval(amnesiaCheckTimer);
        appearance.destroy();
        if (contentObserver) contentObserver.disconnect();
        if (removalObserver) removalObserver.disconnect();
        var idx = REGISTRY.indexOf(selfHandle);
        if (idx >= 0) REGISTRY.splice(idx, 1);
        if (debugEdgeEl) debugEdgeEl.remove();
        if (debugLabelEl) debugLabelEl.remove();
        anchors.forEach(function (a) {
          a.triggerEl.removeEventListener("click", onTriggerClick);
          a.triggerEl.removeEventListener("keydown", onTriggerKeydown);
          if (a.addedTabIndex) a.triggerEl.removeAttribute("tabindex");
          if (a.addedRole) a.triggerEl.removeAttribute("role");
          a.triggerEl.style.cursor = a.originalCursor;
          // Quando é a própria remoção do gatilho/wrapper que disparou
          // este destroy() (ver anchorWasRemoved acima), o wrapper já
          // está desconectado do documento — não tem mais pra onde
          // desembrulhar o elemento original, então só o solta do
          // wrapper em memória, sem reconectar nada à árvore.
          if (a.wrapper.parentNode) a.wrapper.parentNode.insertBefore(a.triggerEl, a.wrapper);
          a.wrapper.remove();
        });
        mascot.remove();
        if (reducedMotionMql) reducedMotionMql.removeEventListener("change", onReducedMotionChange);
      },
    };
    if (reducedMotionMql) reducedMotionMql.addEventListener("change", onReducedMotionChange);
    return publicApi;

    function onReducedMotionChange(e) {
      if (e.matches) publicApi.destroy();
    }
  }
