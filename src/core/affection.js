// ---- #afeto: contador de "afeto/amizade", persistido em localStorage
// sob a MESMA convenção de chave que achievements.js já usa
// ("page-mascot:<algo>:" + storageKey) — ver achievements.js. Sobe aos
// poucos com interações positivas (nunca com cutucada que irrita) e
// desbloqueia patamares com frases exclusivas no balão. Critério exato
// de pontuação (documentado também no README):
//   +1  cutucada que NÃO irrita (clique rápido comum, sem a sequência
//       de cliques que deixa "de saco cheio" — ver mood.js)
//   +2  carinho (clicar e SEGURAR sem arrastar, em vez de clicar rápido
//       — ver input.js)
//   +3  "toca aqui"/high-five (cutucar logo depois de uma comemoração
//       — ver getLastCelebrationAt em mascot.js), em vez da cutucada
//       comum de +1 (as duas não se somam, é uma ou outra)
//   +5  ficar emergido/acordado sem parar por tempo demais (mesmo
//       limiar AWAKE_VARIATION_MS — 4min — que já dispara a variação
//       rítmica "craqueado" da trilha, ver mascot.js) — no máximo uma
//       vez por "sessão" (reinicia a cada emerge()/hide(), igual
//       awakeVariationTimer já faz)
// Patamares (nomeados, com frases exclusivas por patamar em
// affectionPoke1/2/3 no i18n — ver pickPokePhrase):
//   0-14   (sem nome — "estranhos")
//   15-39  "conhecidos"
//   40-79  "amigos"
//   80+    "melhores amigos" — ao alcançar pela primeira vez, pergunta
//          (balão com sim/não, ver bubble.choice) se ele deve "ficar
//          por mais tempo da próxima vez"; "sim" reduz a frequência/
//          chance da volta voluntária pra casa (ver isStayLonger() e
//          scheduleHomesickCheck em mascot.js) — um ajuste de
//          comportamento interno de verdade, não só uma frase diferente.
export var AFFECTION_TIERS = [
  { id: 1, min: 15, name: { pt: "conhecidos", en: "acquaintances", es: "conocidos" } },
  { id: 2, min: 40, name: { pt: "amigos", en: "friends", es: "amigos" } },
  { id: 3, min: 80, name: { pt: "melhores amigos", en: "best friends", es: "mejores amigos" } },
];
export function tierForScore(score) {
  var tier = 0;
  for (var i = 0; i < AFFECTION_TIERS.length; i++) {
    if (score >= AFFECTION_TIERS[i].min) tier = AFFECTION_TIERS[i].id;
  }
  return tier;
}

export function createAffection(deps) {
  var lang = deps.lang;
  var dict = deps.dict;
  var storageKeySuffix = deps.storageKeySuffix;
  var bubble = deps.bubble;
  var randomFrom = deps.randomFrom;

  var STORAGE_KEY = "page-mascot:affection:" + storageKeySuffix;

  function t(key) {
    return dict[key];
  }

  function loadState() {
    try {
      if (window.localStorage) {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed.score === "number") {
            return { score: parsed.score, stayLonger: !!parsed.stayLonger, askedStayLonger: !!parsed.askedStayLonger };
          }
        }
      }
    } catch (e) {
      /* localStorage indisponível ou JSON inválido — começa do zero */
    }
    return { score: 0, stayLonger: false, askedStayLonger: false };
  }
  function save() {
    try {
      if (window.localStorage) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      /* ignora */
    }
  }

  var state = loadState();
  var tier = tierForScore(state.score);

  function tierName(id) {
    var def = AFFECTION_TIERS[id - 1];
    return def.name[lang] || def.name.pt;
  }

  function askStayLonger() {
    bubble.choice(t("stayLongerQuestion"), t("stayLongerYes"), t("stayLongerNo"), function (yes) {
      state.stayLonger = !!yes;
      save();
      bubble.queue(yes ? t("stayLongerOkYes") : t("stayLongerOkNo"), 2000);
    });
  }

  // Atraso antes de anunciar o patamar novo — add() é chamado pelo
  // MESMO clique/solta que já mostra sua própria reação imediata (ex.:
  // a frase de cutucada em input.js, via bubble.show(), que NÃO passa
  // pela fila — ver bubble.js). Sem esperar, a fala do patamar seria
  // enfileirada e exibida ANTES dessa reação imediata chegar a mudar o
  // balão por fora da fila, e a troca seguinte apagaria o anúncio sem
  // ele nunca ter sido visto. Esperar mais que a duração típica dessas
  // reações imediatas (1800-2000ms) deixa o anúncio aparecer só depois
  // que elas já sumiram sozinhas, como uma fala seguinte normal.
  var TIER_ANNOUNCE_DELAY_MS = 1900;
  // ---- guardados pra destroy() poder cancelá-los — sem isso, destruir
  // a instância nos 1.9-4.5s depois de bater um patamar (bem provável,
  // já que o patamar de +5 por "ficar acordado" costuma coincidir com
  // esse mesmo instante) deixava esses callbacks disparando depois,
  // chamando bubble.queue()/choice() numa instância já morta. ----
  var tierTimers = [];
  function announceTier(newTier) {
    tierTimers.push(
      setTimeout(function () {
        bubble.queue(t("affectionTierUp").replace("{tier}", tierName(newTier)), 2400);
      }, TIER_ANNOUNCE_DELAY_MS)
    );
    if (newTier === 3 && !state.askedStayLonger) {
      state.askedStayLonger = true;
      save();
      // Depois do atraso acima MAIS o tempo da própria fala do
      // patamar — o diálogo (bubble.choice) não entra na fila (ver
      // bubble.js), por isso o atraso manual aqui também.
      tierTimers.push(setTimeout(askStayLonger, TIER_ANNOUNCE_DELAY_MS + 2600));
    }
  }

  function add(amount) {
    if (!amount) return;
    state.score += amount;
    var newTier = tierForScore(state.score);
    save();
    if (newTier > tier) {
      tier = newTier;
      announceTier(tier);
    }
  }

  // Às vezes, numa cutucada comum que não irritou, troca a frase padrão
  // por uma exclusiva do patamar atual — é assim que os patamares
  // "desbloqueiam frases/reações exclusivas" na prática (ver input.js).
  function pickPokePhrase(fallback) {
    if (tier > 0 && Math.random() < 0.5) {
      var arr = dict["affectionPoke" + tier];
      if (arr && arr.length) return randomFrom(arr);
    }
    return fallback;
  }

  function getScore() {
    return state.score;
  }
  function getTier() {
    return tier;
  }
  function isStayLonger() {
    return state.stayLonger;
  }

  function destroy() {
    tierTimers.forEach(clearTimeout);
    tierTimers.length = 0;
  }

  return {
    add: add,
    getScore: getScore,
    getTier: getTier,
    isStayLonger: isStayLonger,
    pickPokePhrase: pickPokePhrase,
    destroy: destroy,
  };
}
