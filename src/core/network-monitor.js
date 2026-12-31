// ---- #erro-de-rede: generaliza a reação de erro de JavaScript já
// existente (ver page-events.js) pra falhas de rede de verdade —
// fetch() respondendo com status >= 400 ou rejeitando (erro de
// rede/CORS), e XMLHttpRequest terminando em erro/timeout ou com
// status >= 400. Interceptar fetch/XHR globalmente é sensível, então
// o monkey-patch aqui é estritamente TRANSPARENTE: nunca lança nem
// suprime nada por conta própria, sempre repassa a chamada original
// (ou a Promise original) exatamente como ela viria sem este módulo —
// só observa o resultado "por cima", depois de repassar. Instalado
// uma única vez por página (igual a attention.js/konami.js, via uma
// flag em window, não module-scope, pra cobrir o caso raro de duas
// cópias do bundle na mesma página), independente de quantas
// instâncias do mascote existirem. Só é ativado de fato (ver
// page-events.js) quando alguma instância tem debug:true — nenhuma
// instância "normal" paga o custo nem muda o comportamento de rede da
// página à toa. ----
export var NET_ERROR_LISTENERS = (window.__pageMascotNetListeners = window.__pageMascotNetListeners || []);

function notifyNetError() {
  for (var i = 0; i < NET_ERROR_LISTENERS.length; i++) {
    try {
      NET_ERROR_LISTENERS[i]();
    } catch (e) {
      /* um assinante não pode derrubar os outros nem a interceptação */
    }
  }
}

function installNetworkPatch() {
  if (window.__pageMascotNetPatched) return;
  window.__pageMascotNetPatched = true;
  if (typeof window.fetch === "function") {
    var originalFetch = window.fetch;
    window.fetch = function () {
      // "result" é exatamente a Promise que originalFetch devolveria
      // sem este módulo — devolvida tal e qual pra quem chamou
      // fetch(); só penduramos um then()/catch() de observação, que
      // não altera o valor com que ela resolve/rejeita.
      var result = originalFetch.apply(this, arguments);
      if (result && typeof result.then === "function") {
        result.then(
          function (response) {
            if (response && response.status >= 400) notifyNetError();
          },
          function () {
            notifyNetError();
          }
        );
      }
      return result;
    };
  }
  if (typeof window.XMLHttpRequest === "function") {
    var originalOpen = window.XMLHttpRequest.prototype.open;
    window.XMLHttpRequest.prototype.open = function () {
      // addEventListener (não onerror/onload) pra nunca pisar num
      // handler que o próprio código da página já tenha atribuído.
      // Guard por instância (não só por página): páginas que reusam o
      // MESMO objeto XMLHttpRequest pra várias requisições (padrão
      // comum em retries) chamam open() de novo nele — sem o guard,
      // cada chamada empilhava mais um listener, multiplicando
      // notifyNetError() por erro real.
      if (!this.__pageMascotNetBound) {
        this.__pageMascotNetBound = true;
        this.addEventListener("error", notifyNetError);
        this.addEventListener("timeout", notifyNetError);
        this.addEventListener("load", function () {
          if (this.status >= 400) notifyNetError();
        });
      }
      return originalOpen.apply(this, arguments);
    };
  }
}

// Inscreve um assinante pra ser avisado (sem nenhum argumento — só
// "algo deu errado numa requisição") a cada falha de rede observada.
// Garante a interceptação instalada antes de inscrever. Retorna uma
// função pra cancelar a inscrição.
export function onNetworkError(cb) {
  installNetworkPatch();
  NET_ERROR_LISTENERS.push(cb);
  return function unsubscribe() {
    var idx = NET_ERROR_LISTENERS.indexOf(cb);
    if (idx >= 0) NET_ERROR_LISTENERS.splice(idx, 1);
  };
}
