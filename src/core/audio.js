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
  // ---- #item1-áudio: GainNode central — tudo (sfx e trilha) passa por
  // ele antes do destino, em vez de cada tone()/sweep() calcular sua
  // própria fração do volume geral. setVolume() ajusta gain.value direto
  // (jeito "mais direto" com Web Audio); fadeIn/fadeOut (#item2) usam o
  // mesmo node com linearRampToValueAtTime pra não ter nenhum estalo. ----
  var masterGain = null;
  var musicPlaying = false;
  var musicTimer = null;
  var MUSIC_NOTE_DUR = SOUND.musicNoteDur || 0.16;
  // ---- musicNotes é uma opção pública (array de frequências) — um
  // array passado por engano com milhares de itens criaria um
  // OscillatorNode síncrono por item em scheduleMusic(), travando a aba
  // por vários segundos. Tamanho generoso o bastante pra qualquer
  // composição real (a trilha própria de cada espécie usa algumas
  // dezenas de notas), mas que corta o caso patológico. ----
  var MAX_MUSIC_NOTES = 200;
  if (musicNotes && musicNotes.length > MAX_MUSIC_NOTES) {
    musicNotes = musicNotes.slice(0, MAX_MUSIC_NOTES);
  }
  // ---- #item3-áudio: liga/desliga a variação rítmica sutil da trilha
  // depois de muito tempo de sessão acordada — ver setLongSession(),
  // chamada só por mascot.js (que é quem cronometra o "tempo acordado"). ----
  var longSession = false;

  function clampUnit(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function ensureAudio() {
    if (isMuted()) return null;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = volume;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }
  // ---- #item1-áudio: volume em tempo real, sem recriar a instância.
  // Clampa [0,1] e ignora valores inválidos. Se o AudioContext ainda
  // não existe (nenhum som tocou ainda), só guarda o valor — o próximo
  // ensureAudio() já cria o masterGain já nesse volume. ----
  function setVolume(v) {
    if (typeof v !== "number" || isNaN(v)) return volume;
    volume = clampUnit(v);
    if (masterGain && audioCtx) {
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.value = volume;
    }
    return volume;
  }
  // ---- #item3-áudio: chamada por mascot.js quando a instância já está
  // "acordada" há tempo demais seguido (ver AWAKE_VARIATION_MS lá). ----
  function setLongSession(v) {
    longSession = !!v;
  }
  // ---- #item2-áudio: fade suave de volume ao emergir/esconder, pelo
  // próprio masterGain — sem nenhum corte abrupto perceptível. Chamadas
  // ANTES de qualquer som da própria transição (sfxEmerge/sfxSuck),
  // pra esse som nascer/morrer já dentro da rampa. ----
  function fadeIn(durationSeconds) {
    var ctx = ensureAudio();
    if (!ctx || !masterGain) return;
    var now = ctx.currentTime;
    var dur = typeof durationSeconds === "number" ? durationSeconds : 0.4;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(0, now);
    masterGain.gain.linearRampToValueAtTime(volume, now + dur);
  }
  function fadeOut(durationSeconds) {
    // Sem ensureAudio() aqui: se o áudio nunca chegou a iniciar (mudo,
    // ou nenhum som tocou ainda), não há nada pra desvanecer.
    if (!audioCtx || !masterGain) return;
    var now = audioCtx.currentTime;
    var dur = typeof durationSeconds === "number" ? durationSeconds : 0.35;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(masterGain.gain.value, now);
    masterGain.gain.linearRampToValueAtTime(0, now + dur);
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
    gain.gain.linearRampToValueAtTime(vol || 0.15, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(masterGain);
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
    gain.gain.setValueAtTime(vol || 0.16, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.02);
    osc.connect(gain);
    gain.connect(masterGain);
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
  // ---- #item4-áudio: "batida de coração" de brincadeira (dois tons
  // graves próximos, "dum-dum") — reação de cansaço/emoção bem-humorada
  // depois de uma rajada de muitos pokes seguidos (ver mood.js). Usa o
  // próprio tone(), sem nenhum sistema de síntese à parte. ----
  function sfxHeartbeat() {
    tone(85, 0.09, "sine", 0.22, 0);
    tone(75, 0.11, "sine", 0.19, 0.16);
  }
  // ---- #item3-áudio: quando "longSession" está ligado (ver
  // setLongSession), cada nota da trilha ganha um leve desvio de tempo
  // (±25ms, offbeat sutil) e, de vez em quando, uma nota extra curtinha
  // logo depois — sutil o bastante pra não incomodar, mas dá aquele ar
  // de "craqueado"/relaxado de tanto tempo acordado. Sem efeito nenhum
  // enquanto longSession for false (comportamento de trilha de sempre). ----
  function jitteredAt(at) {
    if (!longSession) return at;
    return Math.max(0, at + (Math.random() - 0.5) * 0.05);
  }
  function maybeExtraNote(freq, at, dur, wave) {
    if (!longSession) return;
    if (Math.random() >= 0.12) return;
    tone(freq * 1.5, Math.max(0.05, dur * 0.4), wave, 0.025, at + dur * 0.55);
  }
  // ---- toca uma voz (lead ou baixo) da partitura da espécie, cada
  // nota na sua própria "at" (não numa grade uniforme) ----
  function playMusicVoice(list) {
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      var wave = n.wave || SOUND.musicWave;
      var at = jitteredAt(n.at);
      tone(n.freq, n.dur, wave, 0.05, at);
      maybeExtraNote(n.freq, at, n.dur, wave);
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
        var at = jitteredAt(i * MUSIC_NOTE_DUR);
        tone(musicNotes[i], MUSIC_NOTE_DUR * 0.85, SOUND.musicWave, 0.05, at);
        maybeExtraNote(musicNotes[i], at, MUSIC_NOTE_DUR * 0.85, SOUND.musicWave);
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
  // ---- pausa/retomada completa (ver #26-viewport em mascot.js): além
  // de parar de reagendar a trilha (musicTimer, que senão continuaria
  // se re-chamando pra sempre sozinho), suspende o AudioContext em si
  // — suspend()/resume() nativos pausam o relógio de áudio inteiro,
  // então qualquer nota já agendada (tone/sweep com stop() programado)
  // continua exatamente de onde parou ao retomar, sem precisar
  // recalcular nada aqui. A trilha, por sua vez, recomeça sua própria
  // janela do zero (mesmo padrão do resto do arquivo), não tenta
  // retomar no meio da partitura. ----
  function pause() {
    clearTimeout(musicTimer);
    musicTimer = null;
    if (audioCtx && audioCtx.state === "running") audioCtx.suspend();
  }
  function resume() {
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    if (musicPlaying && !musicTimer) scheduleMusic();
  }
  // ---- fecha o AudioContext de vez ao destruir a instância — sem isso,
  // cada mascote criado/destruído (ex. numa SPA recriando instâncias)
  // deixava pra trás um AudioContext aberto pra sempre; navegadores
  // limitam quantos contextos simultâneos existem (ex. ~6 no Chrome),
  // então algumas recriações bastam pra áudio de instâncias novas parar
  // de funcionar. close() é assíncrono (devolve Promise) — não há nada
  // a fazer com o resultado aqui, só garantir que foi chamado.
  //
  // O guard de `state !== "closed"` não é garantia suficiente: o
  // navegador pode fechar um AudioContext sozinho (ex. ao estourar o
  // limite de contextos simultâneos) bem entre essa checagem e a
  // chamada de close() logo abaixo, fazendo close() lançar uma
  // exceção SÍNCRONA (InvalidStateError), não uma Promise rejeitada —
  // só o catch() não pega isso, por isso o try/catch em volta. ----
  function destroy() {
    clearTimeout(musicTimer);
    musicTimer = null;
    musicPlaying = false;
    if (audioCtx && audioCtx.state !== "closed" && audioCtx.close) {
      try {
        audioCtx.close().catch(function () {});
      } catch (e) {}
    }
    audioCtx = null;
    masterGain = null;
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
    sfxHeartbeat: sfxHeartbeat,
    startMusic: startMusic,
    stopMusic: stopMusic,
    setVolume: setVolume,
    fadeIn: fadeIn,
    fadeOut: fadeOut,
    setLongSession: setLongSession,
    pause: pause,
    resume: resume,
    destroy: destroy,
  };
}
