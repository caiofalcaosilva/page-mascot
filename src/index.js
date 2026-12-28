import { createMascot } from "./core/mascot.js";
import { resolveEl } from "./utils/dom.js";
import "./features/konami.js";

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
