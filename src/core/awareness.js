// ---- #ideias-fora-da-caixa: reações passivas a sinais do AMBIENTE da
// página/navegador — nunca do próprio corpo/locomoção (isso continua
// em mascot.js) e nunca do conteúdo copiado/selecionado (ver a exceção
// pontual e documentada do clipboard em mascot.js, bem mais estrita).
// Cada reação só dispara com o bichinho de fato visível e andando
// (canReact()), tem seu próprio cooldown (a maioria "uma vez só" por
// sessão) e nunca interfere no que está observando — só lê, nunca
// bloqueia/transforma um evento real da página. Isolado do resto de
// createMascot() pelo mesmo padrão de deps-injection de proximity.js/
// impact-effects.js. ----
export function createAwarenessReactions(deps) {
  var mascot = deps.mascot;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var isResting = deps.isResting;
  var setMouth = deps.setMouth;
  var bubble = deps.bubble;
  var dict = deps.dict;
  var randomFrom = deps.randomFrom;
  var startle = deps.startle;
  var getLastMouseMove = deps.getLastMouseMove;

  function canReact() {
    // document.hidden (nunca state===WALKING sozinho, que não muda
    // enquanto a aba fica em segundo plano — ver pauseAllActivity em
    // mascot.js) evita reações/balões acumulando fora da vista.
    return getState() === STATE.WALKING && !isResting() && !document.hidden;
  }
  function resetMouthSoon(ms) {
    setTimeout(function () {
      if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
    }, ms || 1400);
  }

  var timers = [];
  function after(fn, ms) {
    var id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }
  var intervals = [];
  function every(fn, ms) {
    var id = setInterval(fn, ms);
    intervals.push(id);
    return id;
  }

  // ---- #1: lê o <title> da aba (só o texto, nunca o resto da página)
  // e reage quando ele muda pra uma cara de erro ou de sucesso ----
  var lastTitle = document.title;
  var titleCooldownUntil = 0;
  var TITLE_ERROR_RE = /erro|error|falhou|failed|404|500|exception/i;
  var TITLE_SUCCESS_RE = /sucesso|success|parabéns|parabens|congrat|ganhador|winner/i;
  function titleCheckTick() {
    if (document.title === lastTitle) return;
    lastTitle = document.title;
    if (!canReact() || performance.now() < titleCooldownUntil) return;
    if (TITLE_ERROR_RE.test(lastTitle)) {
      titleCooldownUntil = performance.now() + 12000;
      setMouth("sad");
      bubble.queue(randomFrom(dict.titleErrorReaction), 1800);
      resetMouthSoon(1800);
    } else if (TITLE_SUCCESS_RE.test(lastTitle)) {
      titleCooldownUntil = performance.now() + 12000;
      setMouth("happy");
      bubble.queue(randomFrom(dict.titleSuccessReaction), 1800);
      resetMouthSoon(1800);
    }
  }
  every(titleCheckTick, 2500);

  // ---- #2: percebe erro de JS sem nunca engolir/alterar o erro
  // real — sempre repassa pro console.error/handler original antes
  // (ou depois) de reagir. Patch GLOBAL (uma vez só por página, flag
  // em window), já que console/onerror não são por instância. ----
  var jsErrorCooldownUntil = 0;
  function reactToJsError() {
    if (!canReact() || performance.now() < jsErrorCooldownUntil) return;
    jsErrorCooldownUntil = performance.now() + 8000;
    setMouth("surprised");
    bubble.queue(randomFrom(dict.jsErrorReaction), 1700);
    resetMouthSoon(1700);
  }
  if (!window.__pageMascotConsolePatched) {
    window.__pageMascotConsolePatched = true;
    window.__pageMascotOnJsError = [];
    var origConsoleError = console.error;
    console.error = function () {
      origConsoleError.apply(console, arguments);
      window.__pageMascotOnJsError.forEach(function (cb) {
        cb();
      });
    };
    window.addEventListener("error", function () {
      window.__pageMascotOnJsError.forEach(function (cb) {
        cb();
      });
    });
  }
  window.__pageMascotOnJsError.push(reactToJsError);

  // ---- #3: implicância com Comic Sans — varredura leve (amostra
  // limitada de elementos, não o DOM inteiro) uma vez por sessão ----
  var comicSansChecked = false;
  // ---- #performance: antes, document.querySelectorAll("*") materializava
  // TODO nó da página pra só então amostrar ~60 deles — com várias
  // instâncias criadas perto uma da outra (cada uma roda esta checagem
  // uma vez, ~2.2s depois de criada), isso virava um pico de centenas
  // de milhares de nós percorridos de uma vez só, logo no começo da
  // página. TreeWalker visita nó por nó sem nunca alocar essa lista
  // inteira, e pára assim que junta COMIC_SANS_MAX_SAMPLES amostras —
  // em página grande, isso examina só os primeiros ~COMIC_SANS_STRIDE *
  // COMIC_SANS_MAX_SAMPLES nós em vez de um espalhamento uniforme pela
  // página inteira; troca aceitável pra uma checagem que já era "leve"
  // e puramente cosmética de propósito. ----
  var COMIC_SANS_STRIDE = 37;
  var COMIC_SANS_MAX_SAMPLES = 60;
  function checkComicSans() {
    if (comicSansChecked || !canReact()) return;
    comicSansChecked = true;
    var root = document.body || document.documentElement;
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    var seen = 0;
    var samples = 0;
    while (samples < COMIC_SANS_MAX_SAMPLES && walker.nextNode()) {
      seen++;
      if ((seen - 1) % COMIC_SANS_STRIDE !== 0) continue;
      samples++;
      var el = walker.currentNode;
      if (mascot.contains(el)) continue;
      var ff = window.getComputedStyle(el).fontFamily;
      if (ff && /comic sans/i.test(ff)) {
        setMouth("sad");
        bubble.queue(randomFrom(dict.uglyFontReaction), 2000);
        resetMouthSoon(2000);
        return;
      }
    }
  }

  // ---- #4: percebe banner de cookie/consentimento (padrões comuns de
  // id/classe), só enquanto ele ainda não foi dispensado ----
  var cookieBannerDone = false;
  function checkCookieBanner() {
    if (cookieBannerDone || !canReact()) return;
    var candidates = document.querySelectorAll(
      '[id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i], [id*="gdpr" i], [class*="gdpr" i]'
    );
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (mascot.contains(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.width > 150 && r.height > 30 && window.getComputedStyle(el).visibility !== "hidden") {
        cookieBannerDone = true;
        setMouth("sad");
        bubble.queue(randomFrom(dict.cookieBannerReaction), 2000);
        resetMouthSoon(2000);
        return;
      }
    }
  }

  // ---- #6: sussurra uma saudação baseada no fuso horário real do
  // visitante — só a hora local (já é o fuso do próprio navegador) e
  // o NOME do fuso via Intl, nunca geolocalização. Uma vez por sessão. ----
  function whisperTimezone() {
    if (!canReact()) return;
    var tz = "?";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "?";
    } catch (e) {
      /* Intl indisponível — segue sem nome de fuso */
    }
    var hour = new Date().getHours();
    var key = hour < 5 || hour >= 19 ? "knowsYourTimeEvening" : hour < 12 ? "knowsYourTimeMorning" : "knowsYourTimeAfternoon";
    var text = (dict[key] || "").replace("{tz}", tz);
    if (!text) return;
    bubble.queue(text, 2600);
  }

  // ---- #12: quebra de personagem só em ambiente de desenvolvimento
  // (localhost/127.0.0.1/*.localhost/*.test) — uma vez por sessão ----
  function maybeDevModeComment() {
    if (!canReact()) return;
    var h = location.hostname;
    var isDev = h === "localhost" || h === "127.0.0.1" || h === "[::1]" || /\.localhost$|\.test$/.test(h);
    if (!isDev) return;
    bubble.queue(randomFrom(dict.devModeComment), 2200);
  }

  // ---- #50: reconhece a demo oficial (o próprio domínio do projeto)
  // e solta uma linha única que não existe em nenhum outro site ----
  function maybeHomeSweetHome() {
    if (!canReact()) return;
    if (location.hostname !== "caiofalcaosilva.github.io") return;
    bubble.queue(dict.homeSweetHome, 2600);
  }

  // Os quatro "comentários de uma vez só" acima disparam em instantes
  // levemente escalonados após a construção, como se fossem reparando
  // no ambiente aos poucos — nunca todos no mesmo frame.
  after(checkComicSans, 2200);
  after(checkCookieBanner, 1200);
  after(whisperTimezone, 9000 + Math.random() * 6000);
  after(maybeDevModeComment, 3200);
  after(maybeHomeSweetHome, 4200);
  // Cookie banners aparecem e são dispensados rápido — tenta mais
  // algumas vezes nos primeiros segundos, depois desiste.
  every(checkCookieBanner, 1500);
  after(function () {
    cookieBannerDone = true;
  }, 20000);

  // ---- #17: fica nervoso se a PRÓPRIA página começar a compartilhar
  // a tela (nunca detecta um compartilhamento de fora — isso o
  // JavaScript não expõe, por privacidade). Patch GLOBAL, uma vez por
  // página, da mesma forma que #2 acima. ----
  var screenShareCooldownUntil = 0;
  function reactToScreenShare() {
    if (!canReact() || performance.now() < screenShareCooldownUntil) return;
    screenShareCooldownUntil = performance.now() + 30000;
    if (startle) startle();
    bubble.queue(randomFrom(dict.screenShareNervous), 2000);
  }
  if (!window.__pageMascotScreenShareOnFns) {
    window.__pageMascotScreenShareOnFns = [];
    if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && !window.__pageMascotScreenSharePatched) {
      window.__pageMascotScreenSharePatched = true;
      var origGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getDisplayMedia = function () {
        window.__pageMascotScreenShareOnFns.forEach(function (cb) {
          cb();
        });
        return origGetDisplayMedia.apply(navigator.mediaDevices, arguments);
      };
    }
  }
  window.__pageMascotScreenShareOnFns.push(reactToScreenShare);

  // ---- #26: "derrete" se perceber o DevTools aberto — heurística
  // clássica de diferença entre outer/inner, exigindo 2 leituras
  // seguidas (3s) acima do limiar antes de disparar, pra não confundir
  // com um redimensionamento manual de janela qualquer. Só reage na
  // transição fechado->aberto (não fica repetindo enquanto continua
  // aberto), e pode disparar de novo se fechar e abrir outra vez. ----
  var DEVTOOLS_THRESHOLD = 160;
  var devtoolsStreak = 0;
  var devtoolsOpenState = false;
  function devtoolsCheckTick() {
    var widthDiff = window.outerWidth - window.innerWidth;
    var heightDiff = window.outerHeight - window.innerHeight;
    var looksOpen = widthDiff > DEVTOOLS_THRESHOLD || heightDiff > DEVTOOLS_THRESHOLD;
    devtoolsStreak = looksOpen ? devtoolsStreak + 1 : 0;
    var sustainedOpen = devtoolsStreak >= 2;
    if (sustainedOpen && !devtoolsOpenState) {
      devtoolsOpenState = true;
      if (canReact()) {
        mascot.classList.add("pm-melting");
        bubble.queue(randomFrom(dict.devtoolsMeltComment), 2200);
        after(function () {
          mascot.classList.remove("pm-melting");
        }, 2600);
      }
    } else if (!looksOpen) {
      devtoolsOpenState = false;
    }
  }
  every(devtoolsCheckTick, 1500);

  // ---- #31: percebe indecisão de aba — muitas trocas (ficou
  // escondida/voltou) numa janela curta de tempo ----
  var hiddenAtTimestamps = [];
  var tabIndecisionCooldownUntil = 0;
  function onVisibilityForIndecision() {
    if (!document.hidden) return;
    var now = performance.now();
    hiddenAtTimestamps.push(now);
    while (hiddenAtTimestamps.length && now - hiddenAtTimestamps[0] > 20000) hiddenAtTimestamps.shift();
    if (hiddenAtTimestamps.length >= 4 && now > tabIndecisionCooldownUntil) {
      tabIndecisionCooldownUntil = now + 30000;
      hiddenAtTimestamps.length = 0;
      // A reação só aparece quando ele voltar a ficar visível de
      // verdade (ver resumeAllActivityIfNeeded em mascot.js) — fica
      // pendente e dispara na próxima vez que canReact() for true.
      pendingTabIndecision = true;
    }
  }
  var pendingTabIndecision = false;
  function tabIndecisionFlushTick() {
    if (!pendingTabIndecision || !canReact()) return;
    pendingTabIndecision = false;
    bubble.queue(randomFrom(dict.tabIndecisionComment), 2000);
  }
  document.addEventListener("visibilitychange", onVisibilityForIndecision);
  every(tabIndecisionFlushTick, 1000);

  // ---- #32: detecta zoom de acessibilidade bem alto (heurística
  // outerWidth/innerWidth — não existe uma API direta de zoom de
  // página) e troca o balão pra um modo de letras maiores ----
  function zoomCheckTick() {
    if (!window.outerWidth || !window.innerWidth) return;
    var pct = (window.outerWidth / window.innerWidth) * 100;
    mascot.classList.toggle("pm-big-letters", pct > 150);
  }
  every(zoomCheckTick, 3000);

  // ---- #34: reconhece um padrão de "rage click" em OUTRO lugar da
  // página (cliques no próprio bichinho já têm sua reação de
  // irritação própria, ver mood.js/registerPoke) — cliques muito
  // rápidos e repetidos quase no mesmo pixel ----
  var rageClicks = [];
  var rageClickCooldownUntil = 0;
  function onDocumentClickForRage(e) {
    if (mascot.contains(e.target)) return;
    var now = performance.now();
    rageClicks.push({ x: e.clientX, y: e.clientY, t: now });
    while (rageClicks.length && now - rageClicks[0].t > 900) rageClicks.shift();
    if (rageClicks.length < 4 || now < rageClickCooldownUntil) return;
    var first = rageClicks[0];
    var allClose = rageClicks.every(function (c) {
      return Math.hypot(c.x - first.x, c.y - first.y) < 30;
    });
    if (!allClose || !canReact()) return;
    rageClickCooldownUntil = now + 15000;
    rageClicks.length = 0;
    if (startle) startle();
    bubble.queue(randomFrom(dict.rageClickConcern), 2200);
  }
  document.addEventListener("click", onDocumentClickForRage, true);

  // ---- #25: sujeira procedural de negligência — 3 estágios de
  // poeira visual (só classes CSS, nunca CSS Houdini Paint Worklet,
  // que o Firefox/Safari não suportam) conforme o tempo desde o
  // último movimento de mouse em QUALQUER lugar da página (mesmo
  // sinal que idle.js já usa pra tristeza/soneca por negligência, ver
  // dinoNeglected/enterResting em idle.js). Só é removida de verdade
  // com um carinho de verdade (ver notifyPetted, chamado por
  // mascot.js/input.js), não apenas voltando a mexer o mouse em
  // qualquer canto da página. ----
  var grimeClearedAt = getLastMouseMove ? getLastMouseMove() : performance.now();
  var grimeCommentShown = false;
  function grimeCheckTick() {
    if (!getLastMouseMove) return;
    if (grimeClearedAt >= getLastMouseMove()) {
      mascot.classList.remove("pm-grimy-1", "pm-grimy-2", "pm-grimy-3");
      return;
    }
    var idleMs = performance.now() - getLastMouseMove();
    var level = idleMs > 300000 ? 3 : idleMs > 150000 ? 2 : idleMs > 60000 ? 1 : 0;
    mascot.classList.toggle("pm-grimy-1", level === 1);
    mascot.classList.toggle("pm-grimy-2", level === 2);
    mascot.classList.toggle("pm-grimy-3", level === 3);
    if (level === 3 && !grimeCommentShown && canReact()) {
      grimeCommentShown = true;
      bubble.queue(randomFrom(dict.grimyComment), 2000);
    }
    if (level < 3) grimeCommentShown = false;
  }
  every(grimeCheckTick, 5000);
  // Chamado de fora (mascot.js, via input.js) sempre que ele leva um
  // carinho de verdade (segurar sem mover ou o atalho do clique
  // direito) — nunca por cutucada rápida nem por simples movimento de
  // mouse, pra "lavável só com carinho" valer de verdade.
  function notifyPetted() {
    grimeClearedAt = performance.now();
    var wasGrimy =
      mascot.classList.contains("pm-grimy-1") || mascot.classList.contains("pm-grimy-2") || mascot.classList.contains("pm-grimy-3");
    mascot.classList.remove("pm-grimy-1", "pm-grimy-2", "pm-grimy-3");
    if (wasGrimy && canReact()) bubble.queue(randomFrom(dict.cleanedUpComment), 1800);
  }

  // ---- #23: depois de negligenciado por tempo suficiente (e só com a
  // aba de fato visível — não faz sentido mexer no título de uma aba
  // que ninguém está olhando agora), sequestra o <title> por um
  // instante bem curto pedindo atenção, e devolve sozinho. Cooldown
  // longo depois de cada vez, pra nunca virar algo repetitivo/chato. ----
  var ATTENTION_HIJACK_IDLE_MS = 50000;
  var titleHijacked = false;
  var titleHijackCooldownUntil = 0;
  var savedTitle = null;
  function titleHijackTick() {
    if (!getLastMouseMove || document.hidden || titleHijacked) return;
    var idleMs = performance.now() - getLastMouseMove();
    if (idleMs > ATTENTION_HIJACK_IDLE_MS && performance.now() > titleHijackCooldownUntil && canReact()) {
      titleHijacked = true;
      savedTitle = document.title;
      document.title = dict.attentionTitleText;
      after(function () {
        if (titleHijacked) {
          document.title = savedTitle;
          titleHijacked = false;
          titleHijackCooldownUntil = performance.now() + 120000;
        }
      }, 1400);
    }
  }
  every(titleHijackTick, 4000);

  function destroy() {
    // Nunca deixa o <title> sequestrado pra trás se a instância for
    // destruída bem no meio da janela curta do #23.
    if (titleHijacked && savedTitle != null) document.title = savedTitle;
    timers.forEach(clearTimeout);
    intervals.forEach(clearInterval);
    timers.length = 0;
    intervals.length = 0;
    document.removeEventListener("visibilitychange", onVisibilityForIndecision);
    document.removeEventListener("click", onDocumentClickForRage, true);
    var jsIdx = window.__pageMascotOnJsError ? window.__pageMascotOnJsError.indexOf(reactToJsError) : -1;
    if (jsIdx !== -1) window.__pageMascotOnJsError.splice(jsIdx, 1);
    var ssIdx = window.__pageMascotScreenShareOnFns ? window.__pageMascotScreenShareOnFns.indexOf(reactToScreenShare) : -1;
    if (ssIdx !== -1) window.__pageMascotScreenShareOnFns.splice(ssIdx, 1);
  }

  return {
    notifyPetted: notifyPetted,
    destroy: destroy,
  };
}
