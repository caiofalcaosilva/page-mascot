// ---- stub mínimo, NÃO um DOM de verdade (sem jsdom) ----
// src/core/mascot.js importa (transitivamente) src/registry.js e
// src/features/attention.js, que tocam `window`/`document` assim que
// o módulo é avaliado (não só quando alguma função é chamada):
//   - registry.js: window.__pageMascotRegistry = window.__pageMascotRegistry || []
//   - attention.js: document.addEventListener("visibilitychange", ...)
// Isso basta pra poder importar e testar as funções puras exportadas
// de mascot.js (clamp/lerp/shadeColor/jumpArcHeight) num Node puro,
// sem precisar simular um DOM inteiro. Qualquer teste que precise
// importar src/core/mascot.js deve importar este arquivo primeiro
// (como efeito colateral, antes do import de mascot.js) — a ordem de
// avaliação de imports ES garante que este stub roda antes do grafo
// de imports de mascot.js ser avaliado.
if (typeof globalThis.window === "undefined") {
  globalThis.window = {};
}
if (typeof globalThis.document === "undefined") {
  globalThis.document = {
    addEventListener: function () {},
    removeEventListener: function () {},
  };
}
