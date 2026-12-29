import { requestAttention } from "../features/attention.js";

// ---- balão de fala, com fila: duas reações quase simultâneas não se
// cortam mais uma à outra, a segunda só aparece depois que a primeira
// já teve tempo de ser lida. "sfxBubble" é injetado (vem do motor de
// áudio da instância) em vez de importado, já que cada instância tem
// o seu próprio, com o timbre da espécie. ----
export function createBubbleQueue(deps) {
  var bubbleEl = deps.bubbleEl;
  var sfxBubble = deps.sfxBubble;
  var attentionAlert = deps.attentionAlert;
  // ---- #acessibilidade: avisa mascot.js quando o balão aparece/some,
  // pra manter o aria-label do elemento raiz ("Mascote falando: ...")
  // em dia sem duplicar nenhum estado aqui — bubble.js continua sem
  // saber nada de aria/texto de outros idiomas, só repassa o texto
  // que já mostra. ----
  var onShow = deps.onShow;
  var onHide = deps.onHide;

  var bubbleTimer = null;
  var bubbleQueueTimer = null;
  var bubbleQueue = [];
  var bubbleBusy = false;

  function show(text, autoHideMs) {
    bubbleEl.textContent = text;
    bubbleEl.classList.add("pm-visible");
    sfxBubble();
    if (onShow) onShow(text);
    clearTimeout(bubbleTimer);
    if (autoHideMs) {
      bubbleTimer = setTimeout(function () {
        bubbleEl.classList.remove("pm-visible");
        if (onHide) onHide();
      }, autoHideMs);
    }
    // ---- #34: toda vez que ele tem algo a "dizer" com a aba em
    // segundo plano, pisca título/favicon até alguém voltar a ver ----
    if (attentionAlert) requestAttention();
  }
  function hide() {
    clearTimeout(bubbleTimer);
    bubbleEl.classList.remove("pm-visible");
    if (onHide) onHide();
  }
  function processQueue() {
    if (bubbleBusy || !bubbleQueue.length) return;
    bubbleBusy = true;
    var item = bubbleQueue.shift();
    show(item.text, item.ms);
    clearTimeout(bubbleQueueTimer);
    bubbleQueueTimer = setTimeout(function () {
      bubbleBusy = false;
      processQueue();
    }, item.ms + 150);
  }
  function queue(text, autoHideMs) {
    if (!text) return;
    if (bubbleQueue.length >= 4) bubbleQueue.shift();
    bubbleQueue.push({ text: text, ms: autoHideMs || 1500 });
    processQueue();
  }
  function destroy() {
    clearTimeout(bubbleTimer);
    clearTimeout(bubbleQueueTimer);
  }

  return { show: show, hide: hide, queue: queue, destroy: destroy };
}
