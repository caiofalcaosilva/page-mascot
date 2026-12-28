// ---- áudio: tudo sintetizado na hora (osciladores 8-bit), sem nenhum
// arquivo de música/som de terceiros. Só inicializa no primeiro clique
// (gesto do usuário), por causa da autoplay policy dos navegadores.
// "isMuted" é injetado (em vez de um "muted" próprio aqui) pra não
// duplicar esse estado — quem manda nele é sempre a instância em
// core/mascot.js (API pública setMuted/isMuted, persistência). ----
export function createAudioEngine(deps) {
  var SOUND = deps.sound;
  var musicNotes = deps.musicNotes;
  var musicEnabled = deps.musicEnabled;
  var volume = deps.volume;
  var isMuted = deps.isMuted;

  var audioCtx = null;
  var musicPlaying = false;
  var musicTimer = null;
  var MUSIC_NOTE_DUR = SOUND.musicNoteDur || 0.16;

  function ensureAudio() {
    if (isMuted()) return null;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }
  function tone(freq, dur, type, vol, when) {
    var ctx = ensureAudio();
    if (!ctx) return;
    var t0 = ctx.currentTime + (when || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || "square";
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime((vol || 0.15) * volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  function sweep(from, to, dur, vol, wave) {
    var ctx = ensureAudio();
    if (!ctx) return;
    var t0 = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = wave || "square";
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    gain.gain.setValueAtTime((vol || 0.16) * volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.02);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }
  // ---- toca uma lista de notas {freq,dur,at,wave?,vol?} da espécie,
  // cada uma na sua onda (ou na onda geral da espécie, se não disser
  // a sua própria) — usado por emerge/grab/land/jump "blip" ----
  function playNotes(list) {
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      tone(n.freq, n.dur, n.wave || SOUND.wave, n.vol, n.at || 0);
    }
  }
  function sfxEmerge() {
    playNotes(SOUND.emerge);
  }
  function sfxJump() {
    var j = SOUND.jump;
    if (!j) return;
    if (j.style === "blip") playNotes(j.notes);
    else sweep(j.from, j.to, j.dur, j.vol, SOUND.wave);
  }
  function sfxLand() {
    playNotes(SOUND.land);
  }
  function sfxGrab() {
    playNotes(SOUND.grab);
  }
  function sfxPipe() {
    sweep(520, 90, 0.42, 0.17, SOUND.wave);
  }
  function sfxSuck(durationSeconds) {
    sweep(240, 980, durationSeconds, 0.15, SOUND.wave);
  }
  function sfxBubble() {
    tone(900, 0.04, SOUND.wave, 0.07, 0);
  }
  function sfxStep() {
    var s = SOUND.step;
    if (!s) return;
    tone(s.min + Math.random() * (s.max - s.min), s.dur, SOUND.wave, 0.045, 0);
  }
  // ---- toca uma voz (lead ou baixo) da partitura da espécie, cada
  // nota na sua própria "at" (não numa grade uniforme) ----
  function playMusicVoice(list) {
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      tone(n.freq, n.dur, n.wave || SOUND.musicWave, 0.05, n.at);
    }
  }
  function scheduleMusic() {
    if (!musicPlaying) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    // musicNotes (API pública) sobrescreve a composição própria da
    // espécie por uma lista plana, numa grade uniforme — compatível
    // com versões anteriores, antes de existir lead+baixo por aqui.
    if (musicNotes) {
      for (var i = 0; i < musicNotes.length; i++) {
        tone(musicNotes[i], MUSIC_NOTE_DUR * 0.85, SOUND.musicWave, 0.05, i * MUSIC_NOTE_DUR);
      }
      musicTimer = setTimeout(scheduleMusic, musicNotes.length * MUSIC_NOTE_DUR * 1000);
      return;
    }
    playMusicVoice(SOUND.music.lead);
    playMusicVoice(SOUND.music.bass);
    musicTimer = setTimeout(scheduleMusic, SOUND.music.loop * 1000);
  }
  function startMusic() {
    if (!musicEnabled || musicPlaying) return;
    ensureAudio();
    musicPlaying = true;
    scheduleMusic();
  }
  function stopMusic() {
    musicPlaying = false;
    clearTimeout(musicTimer);
  }

  return {
    ensureAudio: ensureAudio,
    tone: tone,
    sweep: sweep,
    sfxEmerge: sfxEmerge,
    sfxJump: sfxJump,
    sfxLand: sfxLand,
    sfxGrab: sfxGrab,
    sfxPipe: sfxPipe,
    sfxSuck: sfxSuck,
    sfxBubble: sfxBubble,
    sfxStep: sfxStep,
    startMusic: startMusic,
    stopMusic: stopMusic,
  };
}
