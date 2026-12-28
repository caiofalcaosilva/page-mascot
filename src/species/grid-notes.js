// ---- monta uma trilha em grade (passo fixo) a partir de uma lista
// plana de frequências — "null" vira silêncio naquele passo. Só um
// jeito compacto de escrever uma linha (lead ou bass) sem repetir
// "dur"/"at" na mão em cada nota; quem precisa de ritmo livre (fora
// da grade) escreve a lista de {freq,dur,at} direto, sem isso. ----
export function gridNotes(freqs, step, durRatio) {
  var dr = durRatio || 0.82;
  var list = [];
  for (var i = 0; i < freqs.length; i++) {
    if (freqs[i] != null) list.push({ freq: freqs[i], dur: step * dr, at: i * step });
  }
  return list;
}
