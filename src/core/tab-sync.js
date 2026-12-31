// ---- #sync-entre-abas: sincroniza estado entre abas/documentos da
// mesma origem rodando o mesmo widget, via BroadcastChannel — a mesma
// ideia de "instâncias se notando" que REGISTRY já faz NA MESMA
// página (ver a atração do species "magnetic" entre instâncias), só
// que entre abas diferentes, onde não dá pra compartilhar um array em
// memória. O que é sincronizado aqui: as conquistas do sistema de
// achievements (ver achievements.js) — desbloquear uma numa aba marca
// como desbloqueada nas outras também. Um canal por storageKey (mesmo
// namespacing que STORAGE_KEY/MUTE_KEY já usam em mascot.js), não um
// só pra tudo, pra duas páginas com storageKey diferentes (ver opção
// `storageKey`) não se misturarem. Verifica suporte a BroadcastChannel
// antes de usar (ver syncSupported abaixo) — sem suporte (navegadores
// antigos), broadcastAchievement/onAchievementBroadcast viram no-ops
// seguros, sem quebrar nada. ----
var syncSupported = typeof BroadcastChannel !== "undefined";
// Canais guardados em window (não module-scope) pelo mesmo motivo do
// REGISTRY: cobrir o caso de duas cópias do bundle na mesma página
// ainda assim compartilharem o mesmo canal por storageKey.
var syncChannels = (window.__pageMascotSyncChannels = window.__pageMascotSyncChannels || {});

function syncChannelFor(storageKeySuffix) {
  if (!syncSupported) return null;
  var name = "page-mascot:sync:" + storageKeySuffix;
  if (!syncChannels[name]) {
    try {
      syncChannels[name] = new BroadcastChannel(name);
    } catch (e) {
      return null;
    }
  }
  return syncChannels[name];
}

// Avisa as outras abas (nunca a própria — BroadcastChannel não entrega
// mensagens de volta a quem postou) que a conquista "id" foi
// desbloqueada nesta aba.
export function broadcastAchievement(storageKeySuffix, id) {
  var ch = syncChannelFor(storageKeySuffix);
  if (!ch) return;
  try {
    ch.postMessage({ type: "achievement", id: id });
  } catch (e) {
    /* ignora (ex.: canal fechado por outra instância em pleno destroy) */
  }
}

// Inscreve "cb(id)" pra ser chamado sempre que OUTRA aba desbloquear
// uma conquista. Retorna uma função pra cancelar a inscrição — sempre
// segura de chamar, mesmo sem suporte a BroadcastChannel (nesse caso é
// um no-op).
export function onAchievementBroadcast(storageKeySuffix, cb) {
  var ch = syncChannelFor(storageKeySuffix);
  if (!ch) return function () {};
  function onMessage(e) {
    if (e.data && e.data.type === "achievement" && typeof e.data.id === "string") cb(e.data.id);
  }
  ch.addEventListener("message", onMessage);
  return function unsubscribe() {
    ch.removeEventListener("message", onMessage);
  };
}

// ---- #22: reclama de ter clones demais — anúncio de presença +
// heartbeat (a cada 15s) no MESMO canal/storageKeySuffix de cima, pra
// cada instância estimar quantas abas (da mesma origem) têm o widget
// aberto agora. Usa Date.now() (relógio de parede), nunca
// performance.now() (cada aba tem sua própria origem de tempo, não dá
// pra comparar entre abas). Uma instância "vista" há mais de
// PRESENCE_TTL_MS sem novo heartbeat é considerada fechada/inativa e
// some da contagem sozinha, sem precisar de nenhum aviso explícito de
// "saída" (uma aba fechada de repente, sem tempo de rodar destroy(),
// também precisa sumir da contagem das outras eventualmente).
var PRESENCE_TTL_MS = 40000;
export function createTabPresence(storageKeySuffix) {
  var ch = syncChannelFor(storageKeySuffix);
  var id = Math.random().toString(36).slice(2) + Date.now().toString(36);
  var seen = {};
  function onMessage(e) {
    if (e.data && e.data.type === "presence" && typeof e.data.id === "string") {
      seen[e.data.id] = Date.now();
    }
  }
  if (ch) ch.addEventListener("message", onMessage);
  function announce() {
    if (!ch) return;
    try {
      ch.postMessage({ type: "presence", id: id, t: Date.now() });
    } catch (e) {
      /* ignora (ex.: canal fechado por outra instância em pleno destroy) */
    }
  }
  announce();
  var heartbeat = ch ? setInterval(announce, 15000) : null;
  // Conta a própria aba (+1, nunca chega pela mensagem — BroadcastChannel
  // não entrega de volta a quem postou) mais toda instância vista há
  // menos de PRESENCE_TTL_MS.
  function getCount() {
    var now = Date.now();
    var count = 1;
    for (var k in seen) {
      if (now - seen[k] < PRESENCE_TTL_MS) count++;
    }
    return count;
  }
  function destroy() {
    clearInterval(heartbeat);
    if (ch) ch.removeEventListener("message", onMessage);
  }
  return { getCount: getCount, destroy: destroy };
}
