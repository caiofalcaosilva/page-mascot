import { REGISTRY } from "../registry.js";

// ---- #46: comando secreto "whoami" — ele recita uma curiosidade real
// sobre a própria construção (ver dict.triviaFacts), quebrando a
// quarta parede de um jeito educativo. Registrado uma única vez por
// página, não por instância (mesmo padrão de konami.js); ignora
// digitação dentro de campos de formulário, pra não disparar por
// acidente enquanto alguém digita "whoami" de verdade num input. ----
var TRIVIA_SEQUENCE = ["w", "h", "o", "a", "m", "i"];
if (!window.__pageMascotTriviaBound) {
  window.__pageMascotTriviaBound = true;
  var triviaProgress = 0;
  document.addEventListener("keydown", function (e) {
    var target = e.target;
    var tag = target && target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || (target && target.isContentEditable)) return;
    var key = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === TRIVIA_SEQUENCE[triviaProgress]) {
      triviaProgress++;
      if (triviaProgress === TRIVIA_SEQUENCE.length) {
        triviaProgress = 0;
        if (REGISTRY.length && REGISTRY[0].trivia) REGISTRY[0].trivia();
      }
    } else {
      triviaProgress = key === TRIVIA_SEQUENCE[0] ? 1 : 0;
    }
  });
}
