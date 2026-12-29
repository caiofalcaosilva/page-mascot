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
  // ---- pausa/retomada completa (ver #26-viewport em mascot.js):
  // guarda só a duração do item atualmente exibido, pra poder
  // reiniciar sua janela de exibição + avanço de fila do zero ao
  // retomar, sem perder os itens ainda esperando em bubbleQueue. ----
  var currentItemMs = 0;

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
  // ---- #diálogo: balão com dois botões (ex. "sim"/"não") em vez de só
  // texto — usado pelo sistema de afeto (ver affection.js) pra perguntar
  // algo e reagir à resposta, sem precisar de nenhum componente de UI
  // novo: mesmo elemento ".pm-bubble", mesmas cores/bordas retas, só com
  // ".pm-bubble-text" + dois <button> dentro em vez de só texto solto.
  // Não entra na fila (bubbleQueue) — é uma pergunta pontual que espera
  // clique, não teria sentido ser substituída sozinha por outra fala
  // depois de alguns segundos. Fica visível até o usuário escolher.
  function choice(text, yesLabel, noLabel, onChoice) {
    clearTimeout(bubbleTimer);
    bubbleEl.textContent = "";
    var textEl = document.createElement("div");
    textEl.className = "pm-bubble-text";
    textEl.textContent = text;
    var choicesEl = document.createElement("div");
    choicesEl.className = "pm-bubble-choices";
    var yesBtn = document.createElement("button");
    yesBtn.type = "button";
    yesBtn.className = "pm-bubble-btn";
    yesBtn.textContent = yesLabel;
    var noBtn = document.createElement("button");
    noBtn.type = "button";
    noBtn.className = "pm-bubble-btn";
    noBtn.textContent = noLabel;
    function respond(value) {
      yesBtn.onclick = null;
      noBtn.onclick = null;
      hide();
      if (onChoice) onChoice(value);
    }
    yesBtn.onclick = function (e) {
      e.stopPropagation();
      respond(true);
    };
    noBtn.onclick = function (e) {
      e.stopPropagation();
      respond(false);
    };
    choicesEl.appendChild(yesBtn);
    choicesEl.appendChild(noBtn);
    bubbleEl.appendChild(textEl);
    bubbleEl.appendChild(choicesEl);
    bubbleEl.classList.add("pm-visible");
    sfxBubble();
    if (onShow) onShow(text);
    if (attentionAlert) requestAttention();
  }
  function processQueue() {
    if (bubbleBusy || !bubbleQueue.length) return;
    bubbleBusy = true;
    var item = bubbleQueue.shift();
    currentItemMs = item.ms;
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
  // ---- pausa/retomada completa: enquanto invisível, para de avançar
  // a fila (que senão continuaria tocando sfxBubble/piscando o título
  // pra ninguém ver) — os itens que ainda não foram mostrados ficam
  // parados em bubbleQueue, intactos. O item JÁ em exibição (se
  // houver) congela na tela; ao retomar, sua janela de exibição +
  // avanço de fila recomeça do zero (currentItemMs), não tenta
  // calcular quanto tempo já tinha passado. ----
  function pause() {
    clearTimeout(bubbleTimer);
    clearTimeout(bubbleQueueTimer);
  }
  function resume() {
    if (!bubbleBusy) return;
    bubbleTimer = setTimeout(function () {
      bubbleEl.classList.remove("pm-visible");
      if (onHide) onHide();
    }, currentItemMs);
    bubbleQueueTimer = setTimeout(function () {
      bubbleBusy = false;
      processQueue();
    }, currentItemMs + 150);
  }

  return { show: show, hide: hide, queue: queue, choice: choice, pause: pause, resume: resume, destroy: destroy };
}
