// ---- #11/#2: expressões (boca) e o acúmulo de "saco cheio" de quem
// é cutucado demais, rápido demais. Isolado do resto do createMascot()
// porque é puro estado de humor, sem depender de locomoção, áudio ou
// balão de fala — só precisa do próprio elemento do mascote. ----
export function createMoodController(deps) {
  var mascot = deps.mascot;

  var pokeTimestamps = [];
  var annoyedTimer = null;

  function setMouth(mood) {
    mascot.classList.remove("pm-mood-happy", "pm-mood-sad", "pm-mood-surprised");
    if (mood && mood !== "neutral") mascot.classList.add("pm-mood-" + mood);
  }

  // ---- #2: fica "de saco cheio" se cutucado demais, rápido demais ----
  function registerPoke() {
    var now = performance.now();
    pokeTimestamps.push(now);
    pokeTimestamps = pokeTimestamps.filter(function (ts) {
      return now - ts < 8000;
    });
    if (pokeTimestamps.length >= 3) {
      mascot.classList.add("pm-annoyed");
      setMouth("sad");
      clearTimeout(annoyedTimer);
      annoyedTimer = setTimeout(function () {
        mascot.classList.remove("pm-annoyed");
        setMouth("neutral");
      }, 4000);
      return true;
    }
    setMouth("surprised");
    setTimeout(function () {
      if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
    }, 500);
    return false;
  }

  function destroy() {
    clearTimeout(annoyedTimer);
  }

  return { setMouth: setMouth, registerPoke: registerPoke, destroy: destroy };
}
