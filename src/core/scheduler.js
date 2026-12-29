// ---- loop requestAnimationFrame nativo único, compartilhado por
// todas as instâncias do mascote na página. Antes, cada instância
// chamava requestAnimationFrame/cancelAnimationFrame nativas por
// conta própria pra tocar sua própria locomoção (walkStep, jumpStep,
// throwStep, magnetScatterStep etc.) — numa página com várias
// instâncias (até maxInstances) isso virava uma pilha de chamadas
// nativas concorrentes, uma por bichinho. Este módulo é um singleton
// (estado de módulo, de propósito — compartilhado entre todas as
// instâncias criadas na página, nunca injetado por instância) que
// expõe scheduleFrame/cancelFrame com a mesma semântica de
// requestAnimationFrame/cancelAnimationFrame nativas (uma única
// chamada por registro; quem quiser continuar no frame seguinte
// chama scheduleFrame de novo, exatamente como o código já fazia na
// mão), mas por baixo mantém só um laço requestAnimationFrame nativo
// rodando por vez pra página inteira. ----

// Callbacks aguardando o próximo frame real, indexados pelo token
// devolvido por scheduleFrame. "currentBatch" só existe enquanto
// nativeTick está no meio de disparar os callbacks do frame atual —
// serve pra cancelFrame conseguir remover dali também um callback
// que ainda não teve sua vez nesse mesmo frame (igual
// cancelAnimationFrame nativa cancelaria).
var pending = new Map();
var currentBatch = null;
var nextToken = 1;
var loopRunning = false;

function nativeTick(ts) {
  // Tira uma cópia da lista atual e limpa o registro antes de
  // invocar — senão um callback que se reagenda pra "continuar" (o
  // padrão de todo mundo que chama scheduleFrame de novo de dentro de
  // si mesmo) entraria no mesmo Map que ainda estamos percorrendo e
  // acabaria disparando duas vezes no mesmo frame.
  currentBatch = pending;
  pending = new Map();
  currentBatch.forEach(function (callback) {
    callback(ts);
  });
  currentBatch = null;
  // Só reagenda a próxima rAF nativa se sobrou alguém registrado —
  // nunca deixa um loop nativo girando à toa sem nenhum callback
  // pendente.
  if (pending.size > 0) {
    requestAnimationFrame(nativeTick);
  } else {
    loopRunning = false;
  }
}

export function scheduleFrame(callback) {
  var token = nextToken++;
  pending.set(token, callback);
  // Só chama a rAF nativa de verdade se ainda não houver um loop
  // nativo rodando — evita empilhar várias chamadas nativas quando
  // várias instâncias pedem um frame no mesmo tick de JS.
  if (!loopRunning) {
    loopRunning = true;
    requestAnimationFrame(nativeTick);
  }
  return token;
}

export function cancelFrame(token) {
  if (token === null || token === undefined) return;
  pending.delete(token);
  // Se cancelFrame for chamado de dentro de outro callback do mesmo
  // frame (antes do alvo ter rodado), remove também do lote em
  // andamento — Map.forEach não visita uma entrada removida antes de
  // chegar nela, então isso cancela de fato, igual a nativa faria.
  if (currentBatch) currentBatch.delete(token);
}
