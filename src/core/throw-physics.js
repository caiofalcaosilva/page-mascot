import { scheduleFrame, cancelFrame } from "./scheduler.js";

// ---- #física-de-arremesso: extraído de mascot.js — voo físico de
// verdade ao soltar o arrasto com velocidade (ver THROW_MIN_SPEED em
// input.js), ricocheteando nas bordas da área visível até encontrar o
// chão (ou, pras espécies que flutuam livre — ghost/ufo/fish-in-bubble
// — até a resistência do ar parar o voo sem nunca "cair"), depois
// arrastando no chão por atrito até parar e reagir (tontura/desmaio).
// Também cuida do som/efeito de impacto por espécie e do acoplamento
// com o magnetic (que se espalha em pedaços num baque forte em vez de
// só ricochetear inteiro — ver magneticPhysics.startMagnetScatter). ----
export function createThrowPhysics(deps) {
  var mascot = deps.mascot;
  var getPos = deps.getPos;
  var getSize = deps.getSize;
  var applyPos = deps.applyPos;
  var clamp = deps.clamp;
  var species = deps.species;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var setState = deps.setState;
  var isResting = deps.isResting;
  var getRafId = deps.getRafId;
  var setRafId = deps.setRafId;
  var getPatrolTimer = deps.getPatrolTimer;
  var setPatrolTimer = deps.setPatrolTimer;
  var setStandingEl = deps.setStandingEl;
  var setClasses = deps.setClasses;
  var svgSpinSet = deps.svgSpinSet;
  var svgSpinSetTransition = deps.svgSpinSetTransition;
  var svgSpinClear = deps.svgSpinClear;
  var clearSpeciesVisual = deps.clearSpeciesVisual;
  var audio = deps.audio;
  var bubble = deps.bubble;
  var dict = deps.dict;
  var randomFrom = deps.randomFrom;
  var emit = deps.emit;
  var setMouth = deps.setMouth;
  var updateAria = deps.updateAria;
  var updateDebug = deps.updateDebug;
  var checkAchievements = deps.checkAchievements;
  var stats = deps.stats;
  var effects = deps.effects;
  var registerSevereThrow = deps.registerSevereThrow;
  var startJumpTo = deps.startJumpTo;
  var pickNearestTarget = deps.pickNearestTarget;
  var magneticPhysics = deps.magneticPhysics;
  var trackCosmetic = deps.trackCosmetic;
  var THROW_GRAVITY = deps.THROW_GRAVITY;
  var THROW_MAX_SPEED = deps.THROW_MAX_SPEED;
  var THROW_WALL_RESTITUTION = deps.THROW_WALL_RESTITUTION;
  var THROW_FAINT_IMPACT = deps.THROW_FAINT_IMPACT;

  var THROW_SPIN_RATE = 0.6; // grau de giro no ar por px percorrido na horizontal
  var THROW_SLIDE_FRICTION = 2000; // px/s² — freia o arrasto no chão
  var THROW_SLIDE_STOP_SPEED = 15; // px/s — abaixo disso, considera parado de vez
  // ghost/ufo não têm física de chão (flutuam livre, atravessam tudo,
  // nunca tocam o chão — mesma razão de já serem excluídos do tropeço
  // aleatório e da espiada de borda em outro lugar deste arquivo).
  // Arremessá-los não os faz "cair": sem gravidade, só resistência do
  // ar freando até parar, flutuando onde for que parem.
  var THROW_FLOAT_DRAG = 1400; // px/s² — resistência do ar
  // ---- #rastro-de-voo: conta quadros dentro do voo físico atual
  // (throwStep) só pra espaçar a criação do rastro, zerado a cada novo
  // arremesso (startThrow), nunca durante o arrasto/tontura.
  var THROW_TRAIL_EVERY_N_FRAMES = 3; // um rastro a cada 3 quadros, não todo quadro

  // ---- #física-de-arremesso: velocidade de verdade ao soltar o arrasto ----
  var throwVX = 0;
  var throwVY = 0;
  var throwLastTs = 0;
  var throwPeakImpact = 0;
  var throwSpinDeg = 0;
  var throwTrailFrame = 0;
  // Enquanto true, o rAF em andamento é throwSlideStep (arrastando no
  // chão), não throwStep (ainda no ar) — só usado por
  // resumeThrowStep pra retomar a função certa se a aba ficar em
  // segundo plano no meio do arremesso.
  var throwOnGround = false;
  // Enquanto true, o arremesso em andamento é de uma espécie que
  // flutua livre (ghost/ufo/fish-in-bubble — sem gravidade/chão) —
  // usado por resumeThrowStep pra retomar o rAF certo.
  var throwIsFloating = false;
  // Decidido no instante do impacto com o chão: se vai desmaiar,
  // continua rolando durante o arrasto (ver throwSlideStep) em vez de
  // endireitar, pra desmaiar na posição em que realmente parou.
  var throwWillFaint = false;
  // Enquanto true, o impacto já terminou e ele só está tonto/
  // desmaiado esperando acordar (um setTimeout comum, sem rAF) — usado
  // por isRecovering()/resumeThrowStep pra saber que não há voo pra
  // retomar nesse momento.
  var throwRecovering = false;

  function isRecovering() {
    return throwRecovering;
  }

  // ---- permite pegar o mascote a qualquer momento do arremesso (voo,
  // arrasto no chão, tontura/desmaio ou o magnetic se espalhando/
  // remontando) — ele não deveria ficar "intangível" só por estar no
  // meio de uma reação física. Cancela o que estiver rolando (rAF e o
  // timer de despertar) e limpa qualquer giro/transição pendentes
  // antes do arrasto normal assumir o controle. ----
  function cancelThrow() {
    cancelFrame(getRafId());
    clearTimeout(getPatrolTimer());
    throwRecovering = false;
    throwOnGround = false;
    throwIsFloating = false;
    throwWillFaint = false;
    svgSpinClear();
    magneticPhysics.resetMagnetPieces();
  }

  function startThrow(vx, vy) {
    cancelFrame(getRafId());
    clearTimeout(getPatrolTimer());
    clearSpeciesVisual();
    var speed0 = Math.hypot(vx, vy);
    if (speed0 > THROW_MAX_SPEED) {
      var scale = THROW_MAX_SPEED / speed0;
      vx *= scale;
      vy *= scale;
      speed0 = THROW_MAX_SPEED;
    }
    throwVX = vx;
    throwVY = vy;
    throwPeakImpact = speed0;
    throwSpinDeg = 0;
    throwOnGround = false;
    throwTrailFrame = 0;
    throwIsFloating = species === "ghost" || species === "ufo" || species === "fish-in-bubble";
    throwLastTs = performance.now();
    setState(STATE.THROWN);
    setClasses("pm-out pm-thrown");
    // Garante giro instantâneo quadro a quadro (sem herdar a transição
    // suave que o pouso anterior deixou, ver throwStep).
    svgSpinSetTransition("");
    audio.tone(320, 0.05, "triangle", 0.12, 0);
    // #eventos: só chega aqui quando a velocidade de soltura já passou
    // do THROW_MIN_SPEED (ver input.js) — ou seja, a física de
    // arremesso de verdade vai mesmo ativar, não um arrasto normal.
    // vx/vy já vêm clampados ao THROW_MAX_SPEED acima.
    emit("thrown", { vx: throwVX, vy: throwVY });
    // ---- #conquistas: "thrown10" conta arremessos de verdade (só
    // chega aqui quando a física de arremesso realmente ativa, ver
    // THROW_MIN_SPEED em input.js — não um arrasto solto suave) ----
    stats.throws++;
    checkAchievements();
    setRafId(scheduleFrame(throwIsFloating ? throwStepFloat : throwStep));
  }
  // ghost/ufo/fish-in-bubble: sem gravidade, só desaceleram no ar por
  // resistência até parar — ricocheteiam nas 4 bordas da área visível
  // (igual já flutuam livre só dentro da viewport), mas nunca "caem":
  // a reação de tontura/desmaio acontece flutuando, onde quer que
  // tenham parado, nunca no chão.
  function throwStepFloat(ts) {
    if (getState() !== STATE.THROWN) return;
    var pos = getPos();
    var size = getSize();
    var dt = Math.min((ts - throwLastTs) / 1000, 0.032);
    throwLastTs = ts;
    var speed = Math.hypot(throwVX, throwVY);
    if (speed > 0) {
      var dragFactor = Math.max(0, 1 - (THROW_FLOAT_DRAG * dt) / speed);
      throwVX *= dragFactor;
      throwVY *= dragFactor;
    }
    var nx = pos.x + throwVX * dt;
    var ny = pos.y + throwVY * dt;

    var minX = window.scrollX + 2;
    var maxX = window.scrollX + window.innerWidth - size - 2;
    var minY = window.scrollY + 2;
    var maxY = window.scrollY + window.innerHeight - size - 2;
    var bounced = false;
    if (nx < minX) {
      nx = minX;
      throwVX = -throwVX * THROW_WALL_RESTITUTION;
      bounced = true;
    } else if (nx > maxX) {
      nx = maxX;
      throwVX = -throwVX * THROW_WALL_RESTITUTION;
      bounced = true;
    }
    if (ny < minY) {
      ny = minY;
      throwVY = -throwVY * THROW_WALL_RESTITUTION;
      bounced = true;
    } else if (ny > maxY) {
      ny = maxY;
      throwVY = -throwVY * THROW_WALL_RESTITUTION;
      bounced = true;
    }
    pos.x = nx;
    pos.y = ny;
    applyPos();
    updateDebug();

    if (bounced) {
      var impact = Math.hypot(throwVX, throwVY);
      if (impact > throwPeakImpact) throwPeakImpact = impact;
      var bounceIntensity = clamp(impact / THROW_MAX_SPEED, 0.2, 1);
      playImpactSound(240, 0.05, bounceIntensity, 0.04, 0.14);
      effects.spawnParticles(pos.x + size / 2, pos.y + size / 2);
    }

    if (Math.hypot(throwVX, throwVY) < THROW_SLIDE_STOP_SPEED) {
      setStandingEl(null);
      // Espécies que flutuam livre nunca desmaiam de verdade (o ghost
      // já "morreu" antes, e um disco voador nunca toca o chão pra
      // desmaiar nele) — no máximo ficam tontas/assustadas.
      playThrowImpactReaction(false);
      return;
    }
    setRafId(scheduleFrame(throwStepFloat));
  }
  // Voo físico: gravidade de verdade, ricocheteando nas paredes
  // esquerda/direita/teto da área visível (perdendo energia a cada
  // batida) até encontrar o "chão" — a borda inferior da página
  // visível AGORA, nunca a de baixo do documento inteiro — e então
  // passa pro arrasto (ver startThrowSlide). Nunca ignora o chão: é a
  // única condição que de fato encerra o voo, então ele sempre acaba
  // pousando ali, mais cedo ou mais tarde.
  function throwStep(ts) {
    if (getState() !== STATE.THROWN) return;
    var pos = getPos();
    var size = getSize();
    var dt = Math.min((ts - throwLastTs) / 1000, 0.032);
    throwLastTs = ts;
    throwVY += THROW_GRAVITY * dt;
    var nx = pos.x + throwVX * dt;
    var ny = pos.y + throwVY * dt;

    var minX = window.scrollX + 2;
    var maxX = window.scrollX + window.innerWidth - size - 2;
    var minY = window.scrollY + 2;
    var floorY = window.scrollY + window.innerHeight - size;
    var bounced = false;
    // Velocidade de ANTES do ricochete (a restituição, logo abaixo,
    // sempre perde energia — nunca bate em 2300px/s DEPOIS de um
    // ricochete, já que o arremesso em si tem teto de 2800px/s). O
    // espalhar do magnetic precisa da força real do baque, não do que
    // sobrou depois de perder metade da energia na parede.
    var preBounceSpeed = Math.hypot(throwVX, throwVY);
    if (nx < minX) {
      nx = minX;
      throwVX = -throwVX * THROW_WALL_RESTITUTION;
      bounced = true;
    } else if (nx > maxX) {
      nx = maxX;
      throwVX = -throwVX * THROW_WALL_RESTITUTION;
      bounced = true;
    }
    if (ny < minY) {
      ny = minY;
      throwVY = -throwVY * THROW_WALL_RESTITUTION;
      bounced = true;
    }

    if (ny >= floorY) {
      // Bateu no chão: nunca "passa direto" dele — trava exatamente na
      // linha certa (nunca abaixo) e vira arrasto, carregando a
      // velocidade horizontal que ainda tinha no momento do impacto.
      var floorImpact = Math.hypot(throwVX, throwVY);
      if (floorImpact > throwPeakImpact) throwPeakImpact = floorImpact;
      // Intensidade do baque — som e volume devem refletir a força
      // real do impacto, não ser sempre o mesmo "toc" não importa se
      // foi um tombo leve ou uma pancada forte.
      var floorIntensity = clamp(floorImpact / THROW_MAX_SPEED, 0.2, 1);
      // Decide aqui, no instante do impacto, se vai desmaiar — o
      // impacto do chão é sempre o último que pode contar (depois
      // disso só arrasto, sem mais choques), então throwPeakImpact já
      // está no valor final que a reação vai usar.
      throwWillFaint = throwPeakImpact >= THROW_FAINT_IMPACT;
      pos.x = nx;
      pos.y = floorY;
      applyPos();
      if (throwWillFaint) {
        // Vai desmaiar: continua rolando (ver throwSlideStep) em vez
        // de endireitar — desmaia na posição exata em que parar de
        // rolar, não de pé.
      } else {
        // Não vai desmaiar: só tontura, continua caindo em pé —
        // desacelera o giro até a posição ereta mais próxima em vez de
        // travar em 0deg num único quadro (um giro de verdade não para
        // instantaneamente ao tocar o chão, ele vai freando).
        var nearestUpright = Math.round(throwSpinDeg / 360) * 360;
        svgSpinSetTransition("transform 0.18s ease-out");
        svgSpinSet(nearestUpright);
        trackCosmetic(
          setTimeout(function () {
            svgSpinClear();
          }, 190)
        );
      }
      setStandingEl(null);
      playImpactSound(220, 0.06, floorIntensity, 0.05, 0.15);
      effects.spawnParticles(pos.x + size / 2, pos.y + size / 2);
      startThrowSlide(throwVX);
      return;
    }

    pos.x = nx;
    pos.y = ny;
    applyPos();
    throwSpinDeg += throwVX * dt * THROW_SPIN_RATE;
    svgSpinSet(throwSpinDeg);
    updateDebug();
    // ---- #rastro-de-voo: em pleno voo (chegou até aqui sem bater em
    // nada neste quadro) — um a cada THROW_TRAIL_EVERY_N_FRAMES
    // quadros, nunca todo quadro, pra não sobrecarregar; o próprio
    // effects.spawnTrail cuida do teto de elementos vivos ao mesmo
    // tempo e da limpeza (ver impact-effects.js). ----
    throwTrailFrame++;
    if (throwTrailFrame % THROW_TRAIL_EVERY_N_FRAMES === 0) {
      effects.spawnTrail(pos.x, pos.y, size);
    }

    if (bounced) {
      var impact = Math.hypot(throwVX, throwVY);
      if (impact > throwPeakImpact) throwPeakImpact = impact;
      // Mesma ideia do baque no chão: um raspão de leve na parede não
      // pode soar igual a uma batida forte.
      var bounceIntensity = clamp(impact / THROW_MAX_SPEED, 0.2, 1);
      playImpactSound(240, 0.05, bounceIntensity, 0.04, 0.14);
      effects.spawnParticles(pos.x + size / 2, pos.y + size / 2);
      // Jogado com força e bateu numa parede/teto: pro magnetic, os
      // pedaços se soltam e se espalham em vez de só ricochetear
      // inteiro — substitui a tontura/desmaio normal dele só nesse
      // caso (ver startMagnetScatter).
      if (species === "magnetic" && preBounceSpeed >= THROW_FAINT_IMPACT) {
        // O corpo trava exatamente no ponto do baque — a partir daqui
        // quem continua a animação são as peças soltas
        // (startMagnetScatter), não o voo do corpo inteiro.
        magneticPhysics.startMagnetScatter(preBounceSpeed);
        return;
      }
    }
    setRafId(scheduleFrame(throwStep));
  }
  // Arrasto no chão: a velocidade horizontal que sobrou do impacto vai
  // freando por atrito até parar — "se arrasta um pouco de acordo com
  // a velocidade" (quanto mais forte bateu, mais longe escorrega) — só
  // então reage (tontura/desmaio).
  function startThrowSlide(vx) {
    throwVX = vx;
    throwOnGround = true;
    throwLastTs = performance.now();
    setRafId(scheduleFrame(throwSlideStep));
  }
  function throwSlideStep(ts) {
    if (getState() !== STATE.THROWN) return;
    var pos = getPos();
    var size = getSize();
    var dt = Math.min((ts - throwLastTs) / 1000, 0.032);
    throwLastTs = ts;
    var decel = THROW_SLIDE_FRICTION * dt;
    if (Math.abs(throwVX) <= decel) throwVX = 0;
    else throwVX += throwVX > 0 ? -decel : decel;
    var minX = window.scrollX + 2;
    var maxX = window.scrollX + window.innerWidth - size - 2;
    pos.x = clamp(pos.x + throwVX * dt, minX, maxX);
    applyPos();
    // Vai desmaiar: continua rolando, girando junto com a mesma
    // velocidade (já freando pelo atrito) que também freia o arrasto —
    // pára de rolar exatamente quando pára de escorregar, na posição
    // em que realmente ficou, não de pé.
    if (throwWillFaint) {
      throwSpinDeg += throwVX * dt * THROW_SPIN_RATE;
      svgSpinSet(throwSpinDeg);
    }
    if (Math.abs(throwVX) < THROW_SLIDE_STOP_SPEED) {
      throwOnGround = false;
      // Se o magnetic já se espalhou em pedaços (ver startMagnetScatter),
      // é essa sequência quem decide quando ele acorda/volta a andar —
      // não a tontura/desmaio normal.
      if (!magneticPhysics.isScattering()) playThrowImpactReaction(throwWillFaint);
      return;
    }
    setRafId(scheduleFrame(throwSlideStep));
  }
  function playThrowImpactReaction(severe) {
    // O voo físico (throwStep/throwSlideStep) já terminou, mas o
    // estado continua STATE.THROWN enquanto ele fica tonto/desmaiado —
    // de propósito: qualquer sistema de fundo que só age com
    // state===WALKING (aceno, espelho, espiada de borda, soneca por
    // inatividade...) precisa continuar bloqueado durante essa pausa,
    // senão invade o patrolTimer compartilhado e cancela o despertar
    // antes da hora (foi exatamente isso que, numa versão anterior
    // desse código, fazia ele acordar cedo demais). throwRecovering só
    // existe pra avisar resumeThrowStep que não há voo pra retomar
    // nesse meio-tempo, já que aqui não roda nenhum rAF.
    throwRecovering = true;
    // ---- #9/#43: conta pro abuso mesmo quando a espécie flutua livre
    // e por isso nunca desmaia de verdade (severe sempre false nela,
    // ver throwStepFloat) — o que importa aqui é a força real do
    // baque, não se ele resultou em desmaio visível.
    if (throwPeakImpact >= THROW_FAINT_IMPACT) registerSevereThrow();
    setMouth("sad");
    if (severe) {
      setClasses("pm-out pm-fainted");
      bubble.show("💫", 2600);
      clearTimeout(getPatrolTimer());
      setPatrolTimer(
        setTimeout(function () {
          if (!throwRecovering) return;
          throwRecovering = false;
          setState(STATE.WALKING);
          updateAria();
          mascot.classList.remove("pm-fainted");
          // O giro em que ele desmaiou (rolou até parar, ver
          // throwSlideStep) fica no giro inline do voo — sem isso ele
          // acordava e seguia andando pra sempre tombado de lado,
          // porque só a espécie square limpa esse transform sozinha
          // (squareClearVisual, dentro de startJumpTo).
          svgSpinClear();
          bubble.show(randomFrom(dict.fainted), 2200);
          setMouth("neutral");
          if (isResting()) return;
          startJumpTo(pickNearestTarget());
        }, 2800)
      );
    } else {
      setClasses("pm-out pm-dizzy");
      bubble.show(randomFrom(dict.thrown), 1900);
      clearTimeout(getPatrolTimer());
      setPatrolTimer(
        setTimeout(function () {
          if (!throwRecovering) return;
          throwRecovering = false;
          setState(STATE.WALKING);
          updateAria();
          mascot.classList.remove("pm-dizzy");
          // Mesmo cuidado do desmaio: garante que nenhum giro residual
          // sobreviva à tontura, não importa a espécie.
          svgSpinClear();
          if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
          if (isResting()) return;
          startJumpTo(pickNearestTarget());
        }, 1300)
      );
    }
  }

  // ---- #som-de-impacto-por-espécie: o volume/tom já escalava com a
  // força real da colisão (floorIntensity/bounceIntensity, 0.2-1,
  // calculados no chamador a partir de THROW_MAX_SPEED) — isso
  // continua intacto aqui, só o TIMBRE (osc.type) e a curva de
  // frequência mudam por espécie, sempre via tone()/sweep() já
  // existentes (sem nenhuma síntese paralela). baseFreq/dur/volBase/
  // volRange são os mesmos valores que cada chamador já usava antes
  // desta função existir (220/0.06 pro chão, 240/0.05 pra parede). ----
  function playImpactSound(baseFreq, dur, intensity, volBase, volRange) {
    var vol = volBase + intensity * volRange;
    if (species === "circle") {
      // "boing" elástico: sweep rápido de frequência (já existe em
      // audio.js) em vez de um tone() só — soa mais parecido com uma
      // bola quicando do que uma nota fixa.
      audio.sweep(baseFreq * 1.3, baseFreq * 2.8, dur + 0.03, vol, "triangle");
      return;
    }
    if (species === "ghost") {
      // Etéreo/suave: onda senoidal, bem mais grave e um pouco mais
      // longa — nunca o "toc" seco das espécies sólidas.
      audio.tone(baseFreq * 0.55 - intensity * 15, dur + 0.09, "sine", vol * 0.85, 0);
      return;
    }
    if (species === "ufo") {
      // Zap sci-fi: dois tons curtos em sequência (onda quadrada, bem
      // agudos) — soa mais como um disco voador "levando um choque" ao
      // ricochetear do que um impacto físico comum.
      audio.tone(baseFreq * 1.8 - intensity * 60, dur * 0.6, "square", vol, 0);
      audio.tone(baseFreq * 1.2 - intensity * 40, dur * 0.6, "square", vol * 0.8, dur * 0.5);
      return;
    }
    if (species === "fish-in-bubble") {
      // "Glub" aquático: sweep curto e grave (triangle), igual o
      // timbre líquido do resto do som dessa espécie — nunca o "toc"
      // seco das espécies sólidas, nem o tom fixo do ghost.
      audio.sweep(baseFreq * 0.9, baseFreq * 0.5 - intensity * 10, dur + 0.05, vol * 0.8, "triangle");
      return;
    }
    if (species === "magnetic") {
      // Zune elétrico, igual o resto do timbre dessa espécie (ver
      // SOUND.wave em species/magnetic.js).
      audio.tone(baseFreq - intensity * 40, dur, "sawtooth", vol, 0);
      return;
    }
    if (species === "baby-dino") {
      // Mais agudo/fofo, condizente com o resto do timbre dela.
      audio.tone(baseFreq * 1.3 - intensity * 30, dur * 0.85, "triangle", vol, 0);
      return;
    }
    // square/robot/classic: onda quadrada seca — comportamento
    // original, igual antes desta função existir.
    audio.tone(baseFreq - intensity * 40, dur, "square", vol, 0);
  }

  // ---- #22: pausa quando a aba sai de foco, retoma de onde parou ----
  // Chamado de resumeLoopIfNeeded quando state===STATE.THROWN: se já
  // estiver só tonto/desmaiado esperando acordar (throwRecovering), não
  // há voo pra retomar — é um setTimeout comum, que continua contando
  // sozinho mesmo em segundo plano.
  function resumeThrowStep() {
    if (throwRecovering) return;
    throwLastTs = performance.now();
    setRafId(scheduleFrame(throwIsFloating ? throwStepFloat : throwOnGround ? throwSlideStep : throwStep));
  }

  return {
    startThrow: startThrow,
    cancelThrow: cancelThrow,
    isRecovering: isRecovering,
    resumeThrowStep: resumeThrowStep,
  };
}
