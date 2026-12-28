// ---- #34: pisca título/favicon da aba quando ele quer atenção e a
// aba está em segundo plano. Compartilhado entre instâncias (só um
// título/favicon por página), não por instância. ----
var ATTENTION_FAVICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">' +
      '<circle cx="8" cy="8" r="7" fill="#f15b45"/></svg>'
  );
var attentionOriginalTitle = null;
var attentionOriginalFavicon = null;
var attentionFaviconLink = null;
var attentionBlinkOn = false;
var attentionTimer = null;
function attentionFavicon() {
  if (!attentionFaviconLink) {
    attentionFaviconLink = document.querySelector("link[rel~='icon']");
    if (!attentionFaviconLink) {
      attentionFaviconLink = document.createElement("link");
      attentionFaviconLink.rel = "icon";
      document.head.appendChild(attentionFaviconLink);
    }
    // getAttribute (não .href) pra não resolver um link sem href pra
    // URL da própria página — assim dá pra restaurar "sem favicon"
    // de verdade, em vez de apontar o favicon pra página inteira.
    attentionOriginalFavicon = attentionFaviconLink.getAttribute("href");
  }
  return attentionFaviconLink;
}
function setFaviconHref(href) {
  if (href == null) attentionFaviconLink.removeAttribute("href");
  else attentionFaviconLink.href = href;
}
function stopAttention() {
  clearTimeout(attentionTimer);
  attentionTimer = null;
  attentionBlinkOn = false;
  if (attentionOriginalTitle != null) document.title = attentionOriginalTitle;
  if (attentionFaviconLink) setFaviconHref(attentionOriginalFavicon);
  attentionOriginalTitle = null;
  attentionFaviconLink = null;
}
function attentionTick() {
  if (!document.hidden) {
    stopAttention();
    return;
  }
  attentionBlinkOn = !attentionBlinkOn;
  document.title = attentionBlinkOn ? "👀 " + attentionOriginalTitle : attentionOriginalTitle;
  setFaviconHref(attentionBlinkOn ? ATTENTION_FAVICON : attentionOriginalFavicon);
  attentionTimer = setTimeout(attentionTick, 900);
}
export function requestAttention() {
  if (!document.hidden) return;
  if (attentionOriginalTitle == null) attentionOriginalTitle = document.title;
  attentionFavicon();
  if (!attentionTimer) attentionTick();
}
document.addEventListener("visibilitychange", function () {
  if (!document.hidden) stopAttention();
});
