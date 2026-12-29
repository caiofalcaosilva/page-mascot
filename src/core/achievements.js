import { broadcastAchievement, onAchievementBroadcast } from "./tab-sync.js";

// ---- #conquistas: sistema simples de "achievements", persistidos em
// localStorage sob o MESMO prefixo/convenção que STORAGE_KEY/MUTE_KEY
// já usam em mascot.js ("page-mascot:<algo>:" + storageKey). Lista
// implementada (documentada também no README):
//   - "thrown10": arremessou o bichinho (física de arremesso de
//     verdade, ver startThrow em mascot.js) 10 vezes.
//   - "poked50": cutucou o bichinho 50 vezes.
//   - "wake5": o bichinho dormiu (soneca por inatividade) e foi
//     acordado 5 vezes.
// "check" recebe o objeto "stats" compartilhado da instância (o mesmo
// que getStats() expõe) e decide se a conquista já foi alcançada —
// nenhum contador próprio e paralelo, só lê o que o resto do código já
// mantém. Ao desbloquear uma pela primeira vez (localmente OU avisada
// por outra aba via tab-sync.js), mostra um popup discreto (variação
// visual do balão de fala, mas acima dele, pra não competir) com o
// nome da conquista. ----
export var ACHIEVEMENTS = [
  {
    id: "thrown10",
    check: function (stats) {
      return stats.throws >= 10;
    },
    name: { pt: "Arremessador", en: "Thrower", es: "Lanzador" },
  },
  {
    id: "poked50",
    check: function (stats) {
      return stats.pokes >= 50;
    },
    name: { pt: "Cutucador Profissional", en: "Professional Poker", es: "Molestador Profesional" },
  },
  {
    id: "wake5",
    check: function (stats) {
      return stats.wakes >= 5;
    },
    name: { pt: "Sono Interrompido", en: "Interrupted Nap", es: "Siesta Interrumpida" },
  },
];

export function createAchievements(deps) {
  var mascot = deps.mascot;
  var stats = deps.stats;
  var lang = deps.lang;
  var storageKeySuffix = deps.storageKeySuffix;

  var STORAGE_KEY = "page-mascot:achievements:" + storageKeySuffix;
  var unlocked = loadUnlocked();

  function loadUnlocked() {
    try {
      if (window.localStorage) {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw) || {};
      }
    } catch (e) {
      /* localStorage indisponível ou JSON inválido — segue sem persistir */
    }
    return {};
  }
  function saveUnlocked() {
    try {
      if (window.localStorage) localStorage.setItem(STORAGE_KEY, JSON.stringify(unlocked));
    } catch (e) {
      /* ignora */
    }
  }
  function findAchievement(id) {
    for (var i = 0; i < ACHIEVEMENTS.length; i++) {
      if (ACHIEVEMENTS[i].id === id) return ACHIEVEMENTS[i];
    }
    return null;
  }
  function nameFor(ach) {
    return ach.name[lang] || ach.name.pt;
  }
  var popupTimer = null;
  function showPopup(ach) {
    var el = mascot.querySelector(".pm-achievement");
    if (!el) {
      el = document.createElement("div");
      el.className = "pm-achievement";
      mascot.appendChild(el);
    }
    clearTimeout(popupTimer);
    el.textContent = "\uD83C\uDFC6 " + nameFor(ach);
    // Força reflow antes de religar a classe, pra reiniciar a
    // transição mesmo se uma segunda conquista chegar enquanto a
    // primeira ainda estava visível.
    el.classList.remove("pm-visible");
    void el.offsetWidth;
    el.classList.add("pm-visible");
    popupTimer = setTimeout(function () {
      el.classList.remove("pm-visible");
    }, 2600);
  }
  // fromRemote: true quando a conquista chegou via BroadcastChannel de
  // outra aba (nesse caso não propaga de volta via broadcastAchievement
  // — sem isso, duas abas ficariam ecoando a mesma notificação pra
  // sempre). Em ambos os casos, só desbloqueia/mostra o popup se ainda
  // não estava desbloqueada — é essa checagem (unlocked[id]) que evita
  // duplicar o popup quando as duas abas alcançam a conquista quase ao
  // mesmo tempo.
  function unlock(id, fromRemote) {
    if (unlocked[id]) return;
    unlocked[id] = true;
    saveUnlocked();
    if (!fromRemote) broadcastAchievement(storageKeySuffix, id);
    var ach = findAchievement(id);
    if (ach) showPopup(ach);
  }
  function checkAll() {
    for (var i = 0; i < ACHIEVEMENTS.length; i++) {
      var ach = ACHIEVEMENTS[i];
      if (!unlocked[ach.id] && ach.check(stats)) unlock(ach.id, false);
    }
  }
  var unsubscribeRemote = onAchievementBroadcast(storageKeySuffix, function (id) {
    unlock(id, true);
  });

  function destroy() {
    clearTimeout(popupTimer);
    unsubscribeRemote();
  }

  return { checkAll: checkAll, destroy: destroy };
}
