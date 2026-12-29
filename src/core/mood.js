// ---- #11/#2: expressões (boca) e o acúmulo de "saco cheio" de quem
// é cutucado demais, rápido demais. Isolado do resto do createMascot()
// porque é puro estado de humor, sem depender de locomoção, áudio ou
// balão de fala — só precisa do próprio elemento do mascote. ----
export function createMoodController(deps) {
  var mascot = deps.mascot;
  var audio = deps.audio;

  var pokeTimestamps = [];
  var annoyedTimer = null;
  // ---- #item4-áudio: "batida de coração" de brincadeira depois de uma
  // rajada de muitos pokes/cliques bem rápidos seguidos — reaproveita a
  // própria janela de timestamps de "saco cheio" acima (já filtrada pra
  // <8s), só olhando uma fatia mais curta (5s) e um limiar mais alto.
  // "heartbeatFired" garante um disparo só por rajada: ele só pode
  // disparar de novo depois que a contagem recente cair abaixo do
  // limiar de novo (a rajada "esfriou"). ----
  var heartbeatFired = false;
  var HEARTBEAT_WINDOW_MS = 5000;
  var HEARTBEAT_POKE_THRESHOLD = 8;

  function setMouth(mood) {
    mascot.classList.remove("pm-mood-happy", "pm-mood-sad", "pm-mood-surprised");
    if (mood && mood !== "neutral") mascot.classList.add("pm-mood-" + mood);
  }

  function clearAnnoyed() {
    mascot.classList.remove("pm-annoyed");
    setMouth("neutral");
  }

  // ---- #2: fica "de saco cheio" se cutucado demais, rápido demais ----
  function registerPoke() {
    var now = performance.now();
    pokeTimestamps.push(now);
    pokeTimestamps = pokeTimestamps.filter(function (ts) {
      return now - ts < 8000;
    });
    var recentCount = pokeTimestamps.filter(function (ts) {
      return now - ts < HEARTBEAT_WINDOW_MS;
    }).length;
    if (recentCount >= HEARTBEAT_POKE_THRESHOLD) {
      if (!heartbeatFired && audio && typeof audio.sfxHeartbeat === "function") {
        audio.sfxHeartbeat();
      }
      heartbeatFired = true;
    } else {
      heartbeatFired = false;
    }
    if (pokeTimestamps.length >= 3) {
      mascot.classList.add("pm-annoyed");
      setMouth("sad");
      clearTimeout(annoyedTimer);
      annoyedTimer = setTimeout(clearAnnoyed, 4000);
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
  // ---- pausa/retomada completa (ver #26-viewport em mascot.js): só
  // o annoyedTimer precisa — nada mais aqui depende de relógio
  // enquanto invisível. Ao retomar, se ainda estiver "de saco cheio"
  // (classe ainda presente), reinicia a janela completa de 4s do
  // zero, em vez de tentar lembrar quanto já tinha passado. ----
  function pause() {
    clearTimeout(annoyedTimer);
    annoyedTimer = null;
  }
  function resume() {
    if (mascot.classList.contains("pm-annoyed")) {
      clearTimeout(annoyedTimer);
      annoyedTimer = setTimeout(clearAnnoyed, 4000);
    }
  }

  return { setMouth: setMouth, registerPoke: registerPoke, pause: pause, resume: resume, destroy: destroy };
}
