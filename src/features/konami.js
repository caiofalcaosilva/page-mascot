import { REGISTRY } from "../registry.js";

// ---- #33: easter egg — Konami Code faz toda instância na tela dançar.
// Registrado uma única vez por página, não por instância. ----
var KONAMI_SEQUENCE = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];
if (!window.__pageMascotKonamiBound) {
  window.__pageMascotKonamiBound = true;
  var konamiProgress = 0;
  document.addEventListener("keydown", function (e) {
    var key = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === KONAMI_SEQUENCE[konamiProgress]) {
      konamiProgress++;
      if (konamiProgress === KONAMI_SEQUENCE.length) {
        konamiProgress = 0;
        // #31: um deles "chama" primeiro (já anuncia a dança com o
        // próprio balão de fala); os outros entram logo depois, como
        // se tivessem sido convidados, não começado tudo junto do nada.
        if (REGISTRY.length) {
          if (REGISTRY[0].dance) REGISTRY[0].dance();
          for (var i = 1; i < REGISTRY.length; i++) {
            (function (handle) {
              setTimeout(function () {
                if (handle.dance) handle.dance();
              }, 250 + Math.random() * 200);
            })(REGISTRY[i]);
          }
        }
      }
    } else {
      konamiProgress = key === KONAMI_SEQUENCE[0] ? 1 : 0;
    }
  });
}
