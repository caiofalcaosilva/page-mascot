import { createMascot } from "./core/mascot.js";
import { resolveEl } from "./utils/dom.js";
import { SPECIES } from "./species/index.js";
import "./features/konami.js";
import "./features/trivia-command.js";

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

window.PageMascot = PageMascot;

// Auto-init declarativo: qualquer elemento com o atributo
// data-page-mascot vira um trigger sozinho, sem precisar chamar
// PageMascot.init() manualmente. O valor do atributo pode ser um
// JSON com opções, por exemplo:
//   <img src="..." data-page-mascot='{"color":"#4287f5"}'>
function autoInit() {
  var nodes = document.querySelectorAll("[data-page-mascot]");
  for (var i = 0; i < nodes.length; i++) {
    var el = nodes[i];
    // ---- um elemento marcado com data-page-mascot E com uma classe
    // mascot-* ao mesmo tempo seria pego pelos dois auto-inits abaixo,
    // criando duas instâncias sobrepostas (dois conjuntos de timers/
    // listeners/DOM no mesmo gatilho) — o marcador evita isso.
    if (el.__pageMascotInited) continue;
    var options = { trigger: el };
    var raw = el.getAttribute("data-page-mascot");
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        for (var k in parsed) {
          // "__proto__" pode ser chave própria e enumerável de um objeto
          // vindo de JSON.parse (hasOwnProperty não pega isso) — copiá-la
          // aciona o setter herdado e troca o protótipo de "options" pelo
          // valor do JSON. hasOwnProperty ainda filtra qualquer outra
          // chave herdada; "__proto__" precisa do bloqueio explícito.
          if (k === "__proto__") continue;
          if (Object.prototype.hasOwnProperty.call(parsed, k)) options[k] = parsed[k];
        }
      } catch (e) {
        /* atributo sem JSON válido: ignora, usa só os padrões */
      }
    }
    el.__pageMascotInited = true;
    PageMascot.init(options);
  }
}
// Auto-init declarativo (2): uma única classe, sem atributo nem JSON,
// no formato mascot-<espécie>[-<corHex6>][-<tamanho>] — por exemplo
// "mascot-ghost-fff000-96" (espécie "ghost", cor #fff000, 96px). Cada
// parte depois da espécie é opcional e independente (dá pra usar só
// "mascot-ghost", ou "mascot-ghost-fff000", ou "mascot-ghost-96").
// A cor precisa ter sempre 6 dígitos hex (nunca a forma curta de 3) —
// é assim que o regex diferencia "é cor" de "é tamanho" nessa posição,
// já que tamanho só tem dígitos.
var CLASS_SPECIES_RE = (function () {
  // Nomes mais longos primeiro: evita que, por exemplo, uma espécie
  // "ufo" escondesse um prefixo igual de outro nome mais específico
  // (não é o caso hoje, mas não custa blindar).
  var names = Object.keys(SPECIES).sort(function (a, b) {
    return b.length - a.length;
  });
  return new RegExp("^mascot-(" + names.join("|") + ")(?:-([0-9a-fA-F]{6}))?(?:-(\\d{1,4}))?$");
})();
function autoInitClassNames() {
  var nodes = document.querySelectorAll('[class*="mascot-"]');
  for (var i = 0; i < nodes.length; i++) {
    var el = nodes[i];
    if (el.__pageMascotInited) continue;
    var classes = el.classList;
    for (var j = 0; j < classes.length; j++) {
      var m = classes[j].match(CLASS_SPECIES_RE);
      if (!m) continue;
      var options = { trigger: el, species: m[1] };
      if (m[2]) options.color = "#" + m[2];
      if (m[3]) options.size = parseInt(m[3], 10);
      el.__pageMascotInited = true;
      PageMascot.init(options);
      break;
    }
  }
}

function autoInitAll() {
  autoInit();
  autoInitClassNames();
}
if (document.readyState !== "loading") autoInitAll();
else document.addEventListener("DOMContentLoaded", autoInitAll);
