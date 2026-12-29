// ---- reações a eventos globais da página: scroll (reposiciona se sair
// da área visível, comenta perto do fim da página), redimensionamento
// de janela/zoom, envio/validação de formulário, erro de script e erro
// de rede (fetch/XHR — modo debug). Isolado do resto do createMascot()
// porque só reage a eventos de window/document (e, pro erro de rede,
// a network-monitor.js) e decide, no máximo, chamar
// startJumpTo/startFallTo — nunca é chamado de dentro da própria
// locomoção. ----
import { onNetworkError } from "./network-monitor.js";
import { scheduleFrame } from "./scheduler.js";

export function createPageEventReactions(deps) {
  var mascot = deps.mascot;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var isResting = deps.isResting;
  var clearPatrolTimer = deps.clearPatrolTimer;
  var scrollMode = deps.scrollMode;
  var startFallTo = deps.startFallTo;
  var startJumpTo = deps.startJumpTo;
  var pickNearestTarget = deps.pickNearestTarget;
  var bubble = deps.bubble;
  var t = deps.t;
  var isNearMascot = deps.isNearMascot;
  var setMouth = deps.setMouth;
  var debugEnabled = deps.debugEnabled;

  var bottomCommented = false;
  var formReactCooldownUntil = 0;

  // ---- scroll: se ele sair da área visível, reposiciona ----
  var scrollCheckScheduled = false;
  function onScroll() {
    if (scrollCheckScheduled) return;
    scrollCheckScheduled = true;
    scheduleFrame(function () {
      scrollCheckScheduled = false;
      handleScrollCheck();
    });
  }
  function handleScrollCheck() {
    if (getState() !== STATE.WALKING || isResting()) return;
    var r = mascot.getBoundingClientRect();
    var vh = window.innerHeight;
    var floaty = scrollMode === "float";
    if (r.bottom < 0) {
      clearPatrolTimer();
      startFallTo(pickNearestTarget(), floaty);
    } else if (r.top > vh) {
      clearPatrolTimer();
      startJumpTo(pickNearestTarget(), null, floaty);
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  // ---- #35: comenta (uma vez por visita) ao chegar perto do fim de
  // uma página comprida ----
  var bottomCheckScheduled = false;
  function onScrollBottomCheck() {
    if (bottomCheckScheduled) return;
    bottomCheckScheduled = true;
    scheduleFrame(function () {
      bottomCheckScheduled = false;
      if (bottomCommented || getState() !== STATE.WALKING || isResting()) return;
      var doc = document.documentElement;
      var scrolled = window.scrollY + window.innerHeight;
      if (doc.scrollHeight > window.innerHeight * 1.3 && scrolled >= doc.scrollHeight - 40) {
        bottomCommented = true;
        bubble.queue(t("bottomOfPage"), 1800);
      }
    });
  }
  window.addEventListener("scroll", onScrollBottomCheck, { passive: true });

  // ---- #8/#38: reposiciona se o redimensionamento da janela (ou o
  // zoom, via visualViewport) deixar ele fora da área visível ----
  var resizeScheduled = false;
  function onWindowResize() {
    if (resizeScheduled) return;
    resizeScheduled = true;
    scheduleFrame(function () {
      resizeScheduled = false;
      handleScrollCheck();
    });
  }
  window.addEventListener("resize", onWindowResize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", onWindowResize);

  // ---- #19: reage perto de formulários (comemora ao enviar, fica
  // preocupado quando a validação nativa reprova um campo) ----
  function onFormSubmit(e) {
    if (getState() !== STATE.WALKING || isResting()) return;
    if (performance.now() < formReactCooldownUntil) return;
    if (!isNearMascot(e.target, 260)) return;
    formReactCooldownUntil = performance.now() + 6000;
    setMouth("happy");
    bubble.queue(t("formHappy"), 1600);
    setTimeout(function () {
      if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
    }, 1600);
  }
  function onFormInvalid(e) {
    if (getState() !== STATE.WALKING || isResting()) return;
    if (performance.now() < formReactCooldownUntil) return;
    if (!isNearMascot(e.target, 260)) return;
    formReactCooldownUntil = performance.now() + 6000;
    setMouth("sad");
    bubble.queue(t("formSad"), 1600);
    setTimeout(function () {
      if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
    }, 1600);
  }
  document.addEventListener("submit", onFormSubmit, true);
  // "invalid" não borbulha — só chega em quem escuta na fase de captura.
  document.addEventListener("invalid", onFormInvalid, true);

  // ---- #39: se algo quebrar na página (debug apenas), fica preocupado ----
  var onWindowError = null;
  // ---- #erro-de-rede: generalização do #39 acima pra falhas de rede
  // de verdade (fetch/XHR — ver network-monitor.js), mesmo gate de
  // debug:true. Reaproveita a mesma reação de humor triste, mas com
  // uma frase mais específica no balão, já que aqui dá pra saber que
  // foi uma requisição (não um erro de script qualquer) que falhou. ----
  var unsubscribeNetworkError = null;
  if (debugEnabled) {
    onWindowError = function () {
      if (getState() === STATE.WALKING || getState() === STATE.JUMPING) {
        setMouth("sad");
        setTimeout(function () {
          if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
        }, 1200);
      }
    };
    window.addEventListener("error", onWindowError);
    unsubscribeNetworkError = onNetworkError(function () {
      if (getState() === STATE.WALKING || getState() === STATE.JUMPING) {
        setMouth("sad");
        bubble.queue(t("networkError"), 1600);
        setTimeout(function () {
          if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
        }, 1600);
      }
    });
  }

  function destroy() {
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("scroll", onScrollBottomCheck);
    window.removeEventListener("resize", onWindowResize);
    if (window.visualViewport) window.visualViewport.removeEventListener("resize", onWindowResize);
    document.removeEventListener("submit", onFormSubmit, true);
    document.removeEventListener("invalid", onFormInvalid, true);
    if (onWindowError) window.removeEventListener("error", onWindowError);
    if (unsubscribeNetworkError) unsubscribeNetworkError();
  }

  return {
    destroy: destroy,
  };
}
