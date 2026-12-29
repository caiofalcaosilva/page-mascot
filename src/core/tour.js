// ---- #tour: modo "tour guiado" — visita, em sequência, uma lista de
// elementos marcados via seletor CSS (opção `tour`), falando a
// mensagem correspondente em cada parada. Formato escolhido:
// options.tour = [{ selector: "string", message: "string" }, ...] —
// um array simples de seletor CSS + texto, em vez de exigir um
// atributo tipo data-pm-tour-step no HTML, porque fica mais flexível
// (qualquer elemento da página serve de parada, mesmo um que já
// existia antes do mascote chegar, sem precisar marcar o HTML de
// antemão) e mais simples de configurar só via JS/JSON. Um seletor que
// não bate com nenhum elemento na página é simplesmente pulado, sem
// travar o tour nem interromper as paradas seguintes. Isolado do resto
// do createMascot() no mesmo padrão dos outros módulos de
// comportamento (idle.js, page-events.js etc.): só mexe no que recebe
// via deps, com destroy() cancelando qualquer timer pendente. Não
// inicia sozinho — só via o método público startTour(), chamado sob
// demanda (ver API em mascot.js). ----
export function createTour(deps) {
  var STATE = deps.STATE;
  var getState = deps.getState;
  var emergeFn = deps.emerge;
  var startJumpTo = deps.startJumpTo;
  var bubble = deps.bubble;
  var rectPage = deps.rectPage;
  var getSize = deps.getSize;
  var steps = Array.isArray(deps.steps) ? deps.steps : [];

  // Duração aproximada da animação de emerge() (ver pm-launch no CSS) —
  // só começa a andar pelas paradas depois que ela tiver terminado,
  // senão o primeiro pulo do tour cortaria a saída pela metade.
  var EMERGE_SETTLE_MS = 550;
  var TOUR_STOP_MS = 2200; // quanto tempo o balão de cada parada fica visível
  var TOUR_PAUSE_MS = 500; // pausa extra depois que o balão some, antes do próximo pulo

  var tourTimer = null;
  // Incrementado a cada start()/destroy() — invalida callbacks de uma
  // execução anterior (ex.: startTour() chamado de novo no meio de um
  // tour em andamento), sem precisar cancelar o jumpArriveCallback em
  // voo dentro de mascot.js.
  var tourToken = 0;
  // ---- pausa/retomada completa (ver #26-viewport em mascot.js):
  // guarda o próximo passo pendente (se o tour estiver parado entre
  // duas paradas, esperando tourTimer) pra poder reagendá-lo do zero
  // ao retomar — se o tour estiver NO MEIO de um pulo (startJumpTo em
  // voo) quando pausar, não há nada pra guardar aqui: esse pulo já
  // congela sozinho porque pause() em mascot.js cancela o rAF
  // compartilhado da locomoção, e retoma de onde parou quando o rAF
  // volta (mesmo mecanismo que document.hidden já usava). ----
  var pendingResumeIdx = -1;
  var pendingResumeToken = -1;

  function stepTargetFor(el) {
    var r = rectPage(el);
    var size = getSize();
    return { x: r.left + r.width / 2 - size / 2, y: r.top - size * 0.7 };
  }

  function runStep(idx, token) {
    if (token !== tourToken) return;
    if (idx >= steps.length) return;
    var step = steps[idx];
    var el = step && typeof step.selector === "string" ? document.querySelector(step.selector) : null;
    if (!el) {
      runStep(idx + 1, token);
      return;
    }
    startJumpTo(stepTargetFor(el), function () {
      if (token !== tourToken) return;
      bubble.queue(step.message || "", TOUR_STOP_MS);
      scheduleNextStep(idx + 1, token, TOUR_STOP_MS + TOUR_PAUSE_MS);
    });
  }

  function scheduleNextStep(idx, token, delayMs) {
    pendingResumeIdx = idx;
    pendingResumeToken = token;
    clearTimeout(tourTimer);
    tourTimer = setTimeout(function () {
      pendingResumeIdx = -1;
      runStep(idx, token);
    }, delayMs);
  }

  function start() {
    if (!steps.length) return;
    clearTimeout(tourTimer);
    tourToken++;
    var token = tourToken;
    if (getState() === STATE.HIDDEN || getState() === STATE.PEEKING) {
      emergeFn();
      tourTimer = setTimeout(function () {
        runStep(0, token);
      }, EMERGE_SETTLE_MS);
    } else {
      runStep(0, token);
    }
  }

  function destroy() {
    tourToken++;
    clearTimeout(tourTimer);
  }
  // ---- pausa/retomada completa: só a espera ENTRE paradas
  // (tourTimer) precisa parar — não invalida tourToken (isso é só pra
  // cancelamento de verdade em destroy()/start() de novo), então o
  // tour não é abortado, só congelado. Ao retomar, se havia um passo
  // pendente, reagenda-o do zero (mesma janela completa, não o tempo
  // restante). Se o tour estava no meio de um pulo entre paradas, não
  // há nada a reagendar aqui — ver comentário de pendingResumeIdx
  // acima. ----
  function pause() {
    clearTimeout(tourTimer);
  }
  function resume() {
    if (pendingResumeIdx < 0 || pendingResumeToken !== tourToken) return;
    var idx = pendingResumeIdx;
    var token = pendingResumeToken;
    scheduleNextStep(idx, token, TOUR_STOP_MS + TOUR_PAUSE_MS);
  }

  return { start: start, pause: pause, resume: resume, destroy: destroy };
}
