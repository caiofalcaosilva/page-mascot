export function resolveEl(x) {
  if (!x) return null;
  if (typeof x === "string") return document.querySelector(x);
  if (x && x.nodeType === 1) return x;
  return null;
}

// Envolve o elemento marcado num wrapper nosso (position:relative +
// isolation:isolate), pra: (1) o bichinho ter uma âncora de
// posicionamento mesmo que o elemento original seja estático; (2) um
// possível overflow:hidden no elemento original não cortar a espiada;
// (3) o z-index negativo do estado escondido não vazar pra fora desse
// elemento. O elemento original continua exatamente onde estava, só
// ganha um pai novo — nenhum estilo dele é tocado além do cursor.
export function wrapAnchor(el) {
  var cs = getComputedStyle(el);
  var wrapperEl = document.createElement(/^(inline|none)/.test(cs.display) ? "span" : "div");
  wrapperEl.className = "pm-anchor";
  // "block" preserva a linha própria de um elemento-âncora que já era
  // block (não passa a flutuar ao lado de texto vizinho) — mas sem
  // largura própria, um <div> novo com display:block se estica pra
  // 100% do contêiner-pai (não do elemento-âncora), e o bichinho
  // escondido (posicionado via left:50% relativo a este wrapper)
  // acaba no meio dessa faixa larga demais em vez de atrás da âncora
  // de verdade. fit-content faz o wrapper se ajustar ao tamanho real
  // do que está dentro dele, preservando o acerto de block.
  if (/^(block|flex|grid|table|list-item)/.test(cs.display)) {
    wrapperEl.style.display = "block";
    wrapperEl.style.width = "fit-content";
  } else {
    wrapperEl.style.display = "inline-block";
  }
  el.parentNode.insertBefore(wrapperEl, el);
  wrapperEl.appendChild(el);
  return wrapperEl;
}

export function elVisible(el) {
  var r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
}
