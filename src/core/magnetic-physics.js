import { scheduleFrame, cancelFrame } from "./scheduler.js";
import { REGISTRY } from "../registry.js";

// ---- física exclusiva da espécie "magnetic": grudar numa instância
// próxima ao pousar perto dela (#atração-magnética) e, ao bater com
// força numa parede/teto em pleno arremesso, os pedaços se soltarem e
// caírem espalhados, cada um com sua própria física local, até
// tremerem/flutuarem de leve e se remontarem sozinhos de volta ao
// lugar (#magnetic-desmontável) — substitui por completo a tontura/
// desmaio normal só pro magnetic, nesse caso específico. Isolado do
// resto de createMascot() pelo mesmo padrão de deps-injection de
// proximity.js/social.js/awareness.js/impact-effects.js. clamp é
// passado via deps (não importado de mascot.js) pra não criar um
// import circular, mesmo padrão já usado por idle.js. getPos/getSize/
// getPatrolTimer são getters (não valores diretos) de propósito: pos
// é mutado por outras partes do código o tempo todo, size muda se
// setSize() for chamado, e patrolTimer é uma variável COMPARTILHADA de
// verdade com o resto de mascot.js (startMagnetStick precisa dela
// cancelável por quem mais mexer em patrolTimer, não uma cópia
// própria). ----
export function createMagneticPhysics(deps) {
  var mascot = deps.mascot;
  var mascotSvg = deps.mascotSvg;
  var getPos = deps.getPos;
  var getSize = deps.getSize;
  var applyPos = deps.applyPos;
  var clamp = deps.clamp;
  var emit = deps.emit;
  var audio = deps.audio;
  var bubble = deps.bubble;
  var dict = deps.dict;
  var randomFrom = deps.randomFrom;
  var setMouth = deps.setMouth;
  var isResting = deps.isResting;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var setState = deps.setState;
  var startJumpTo = deps.startJumpTo;
  var pickNearestTarget = deps.pickNearestTarget;
  var startPatrolSegment = deps.startPatrolSegment;
  var startLoop = deps.startLoop;
  var getPatrolTimer = deps.getPatrolTimer;
  var setPatrolTimer = deps.setPatrolTimer;
  var getSelfHandle = deps.getSelfHandle;
  var THROW_MAX_SPEED = deps.THROW_MAX_SPEED;

  // ---- #atração-magnética: sempre que pousa perto o bastante de
  // outra instância (por ter ido atrás dela de propósito, ou só por
  // acaso), "gruda" ali tremendo de leve por um tempo antes de soltar
  // e retomar a patrulha normal — não importa o motivo de ter chegado
  // perto, é assim que o magnetismo reage. ----
  function isNearOtherInstance(x, y, threshold) {
    var selfHandle = getSelfHandle();
    for (var i = 0; i < REGISTRY.length; i++) {
      if (REGISTRY[i] === selfHandle) continue;
      var op = REGISTRY[i].getPos();
      if (Math.hypot(op.x - x, op.y - y) < threshold) return true;
    }
    return false;
  }
  function startMagnetStick() {
    mascot.classList.add("pm-magnet-stuck");
    clearTimeout(getPatrolTimer());
    setPatrolTimer(
      setTimeout(function () {
        mascot.classList.remove("pm-magnet-stuck");
        if (getState() !== STATE.WALKING || isResting()) return;
        startPatrolSegment();
        mascot.classList.add("pm-walking");
        startLoop();
      }, 1800 + Math.random() * 1400)
    );
  }

  // ---- #magnetic-desmontável: ao bater com força numa parede/teto,
  // os pedaços se soltam e caem espalhados, cada um com sua própria
  // física local (gravidade + quique, até assentar num "chão" que é
  // mais raso pra pernas — já perto do chão real — e bem mais fundo
  // pra cabeça — ver MAGNET_PIECE_DEFS). Depois de assentados, tremem/
  // flutuam de leve por um tempo e só então se puxam de volta ao
  // lugar.
  //
  // As distâncias de queda e o chute inicial são proporcionais a
  // `size`: usar a razão real da grade do SVG (ex.: braços caem só
  // 50/400 ≈ 12% da altura) deixava o espalhar quase imperceptível em
  // tamanhos normais (uns poucos pixels, sem tempo de voo pra
  // acumular deslocamento horizontal visível) — por isso as frações
  // aqui são bem mais generosas que a geometria real, de propósito,
  // e a gravidade é mais branda que a do arremesso (THROW_GRAVITY)
  // pelo mesmo motivo: gravidade mais fraca por si só não cria
  // "mais quique lateral" (isso quem dá é vx), mas alonga o tempo
  // de voo até cair — e é só com mais tempo no ar que esse vx
  // lateral tem chance de se acumular em deslocamento visível antes
  // de assentar. ----
  var MAGNET_PIECE_DEFS = [
    // groundRatio: fração de `size` que cada peça percorre até
    // "tocar o chão" — cabeça cai mais que os braços, que caem mais
    // que as pernas (já perto do chão de verdade), mas nenhuma cai
    // tão pouco a ponto de não dar pra notar.
    // originX/originY: mesmo transform-origin do CSS de cada peça
    // (page-mascot.css) — o giro não acontece em volta do centro
    // do retângulo, então o cálculo de limite de tela precisa
    // saber o pivô de verdade pra não deixar a ponta mais longe
    // dele escapar da borda.
    { sel: ".pm-magnet-head", groundRatio: 0.7, originX: 0.5, originY: 0.5 },
    { sel: ".pm-magnet-chest", groundRatio: 0.5, originX: 0.5, originY: 0.5 },
    { sel: ".pm-arm-left", groundRatio: 0.45, originX: 1, originY: 0.5 },
    { sel: ".pm-arm-right", groundRatio: 0.45, originX: 0, originY: 0.5 },
    { sel: ".pm-leg-left", groundRatio: 0.3, originX: 0.5, originY: 0 },
    { sel: ".pm-leg-right", groundRatio: 0.3, originX: 0.5, originY: 0 },
  ];
  var MAGNET_SCATTER_GRAVITY = 900; // px/s² — bem mais branda que THROW_GRAVITY, de propósito
  var MAGNET_SCATTER_RESTITUTION = 0.35;
  var MAGNET_SCATTER_MAX_BOUNCES = 3;
  var MAGNET_SCATTER_STOP_SPEED = 20; // px/s
  var MAGNET_SETTLE_PAUSE = 900; // ms — fica parado no chão antes de começar a tremer/levitar
  var MAGNET_TREMBLE_HOLD = 2000; // ms — "leve flutuada... tremer um pouco"
  var MAGNET_REASSEMBLE_MS = 1100; // ms — devagar o bastante pra dar tempo de ver voltando pro lugar
  var magnetScattering = false;
  var magnetPieces = null;
  var magnetScatterLastTs = 0;
  var magnetScatterRafId = 0;
  var magnetSettledAt = 0;
  var magnetTrembleUntil = 0;
  var magnetTrembleTimer = null;
  // A arte do magnetic mora num <svg viewBox="0 0 400 400"> —
  // translate(Npx) num elemento lá dentro desloca N unidades desse
  // espaço de 400, não N pixels reais da tela (o navegador encolhe
  // tudo pelo fator size/400 ao renderizar). A física abaixo é toda
  // calculada em pixels reais (proporcional a `size`, como o resto
  // do arremesso) — esse fator converte de volta pra unidades do
  // viewBox só na hora de escrever o transform, senão o espalhar
  // fica praticamente invisível num mascote pequeno.
  var magnetScatterSvgUnitsPerPx = 1;

  function isScattering() {
    return magnetScattering;
  }

  // Devolve cada pedaço pra pose montada normal, sem animação —
  // usado tanto ao terminar de remontar de verdade quanto ao
  // interromper o espalhar na marra (#cancelThrow, pegar no meio).
  function resetMagnetPieces() {
    cancelFrame(magnetScatterRafId);
    clearTimeout(magnetTrembleTimer);
    if (magnetPieces) {
      magnetPieces.forEach(function (p) {
        p.el.style.transition = "";
        p.el.style.transform = "";
        p.el.style.animation = "";
      });
    }
    magnetScattering = false;
    magnetPieces = null;
  }

  function startMagnetScatter(impactSpeed) {
    if (magnetScattering) return;
    magnetScattering = true;
    var pos = getPos();
    var size = getSize();
    // #eventos: dispara no instante exato em que as peças se soltam
    // (só a espécie magnetic chega aqui, ao bater forte numa parede
    // em pleno arremesso — ver chamador em throwStep).
    emit("scatter", { impactSpeed: impactSpeed });
    // O corpo inteiro parava de "voar" só na aparência (a
    // tontura/desmaio normal ficava suprimida), mas o throwStep
    // continuava rodando por baixo, arrastando o <svg> inteiro
    // (e as peças juntas dentro dele) pela tela — por isso parecia
    // só "bagunçado se ajustando" em vez de pedaços soltando e
    // caindo cada um no seu lugar. Travar aqui (ver chamadores em
    // throwStep) e neutralizar o giro da jogada: dali em diante só
    // o transform local de cada peça manda.
    mascotSvg.style.transition = "";
    mascotSvg.style.transform = "";
    magnetScatterSvgUnitsPerPx = 400 / size;
    var forceFactor = clamp(impactSpeed / THROW_MAX_SPEED, 0.4, 1);
    // Primeiro TODAS as escritas (desligar transition/animation
    // das 6 peças), só depois TODAS as leituras de geometria (ver
    // abaixo) — intercalar escrita e leitura de cada peça, uma de
    // cada vez, forçaria um reflow síncrono por peça (6 ao todo)
    // em vez de só 1.
    var els = MAGNET_PIECE_DEFS.map(function (def) {
      var el = mascot.querySelector(def.sel);
      el.style.transition = "";
      // Cabeça/peito/braços flutuam sozinhos o tempo todo via
      // animação CSS contínua (ver pm-magnet-float-* no CSS) — só
      // pausá-la (animation-play-state) não bastava: uma animação,
      // mesmo pausada, continua ganhando do transform inline do
      // mesmo elemento na cascata, então o espalhar nunca aparecia
      // nessas 4 peças (só as pernas, que não têm essa animação,
      // se moviam de verdade). Precisa desligar a animação de
      // verdade pra o transform calculado aqui valer.
      el.style.animation = "none";
      return el;
    });
    var bodyRect = mascot.getBoundingClientRect();
    magnetPieces = MAGNET_PIECE_DEFS.map(function (def, i) {
      var el = els[i];
      // Mede a posição real (já sem animação, ainda sem nenhum
      // transform do espalhar) de CADA peça, em vez de estimar um
      // deslocamento genérico — só assim dá pra travar exatamente
      // na borda real da tela sem nenhuma sobrar pra fora,
      // independente do tamanho/posição de cada peça dentro do
      // corpo (braço já começa mais pra fora, cabeça é mais larga
      // etc.). O "chão" de cada peça também vira a borda de baixo
      // real da tela (nenhuma mais fica flutuando numa "base" solta
      // no meio do ar, no ponto em que bateu na parede) — groundRatio
      // só entorta um pouco esse chão pra cima, pra dar uma
      // variedade de quem toca primeiro, sem nunca ultrapassar.
      var pieceRect = el.getBoundingClientRect();
      var offLeft = pieceRect.left - bodyRect.left;
      var offTop = pieceRect.top - bodyRect.top;
      // p.x/p.y somam direto em cima de pos.x/pos.y (coordenada de
      // página, por causa do position:absolute) — tem que entrar
      // na conta, senão o limite fica deslocado exatamente pela
      // distância que o corpo já caiu até travar na parede.
      // Cada peça também gira (vrot) sem parar enquanto voa, em
      // torno do SEU próprio pivô (ver originX/originY acima, que
      // reproduz o transform-origin real do CSS — não é o centro
      // do retângulo pra braço/perna). Qualquer canto pode acabar
      // apontando em qualquer direção a partir do pivô, então o
      // raio de giro seguro é a maior distância do pivô até um dos
      // 4 cantos — não a diagonal inteira nem a metade da largura.
      var originPxX = def.originX * pieceRect.width;
      var originPxY = def.originY * pieceRect.height;
      var corners = [
        [0 - originPxX, 0 - originPxY],
        [pieceRect.width - originPxX, 0 - originPxY],
        [0 - originPxX, pieceRect.height - originPxY],
        [pieceRect.width - originPxX, pieceRect.height - originPxY],
      ];
      var rotRadius = 0;
      for (var c = 0; c < corners.length; c++) {
        var dist = Math.sqrt(corners[c][0] * corners[c][0] + corners[c][1] * corners[c][1]);
        if (dist > rotRadius) rotRadius = dist;
      }
      return {
        el: el,
        sel: def.sel,
        // Só a geometria fixa da peça (não muda durante o
        // espalhar) — os limites de tela em si (minPxX/maxPxX/...)
        // são derivados disso a cada frame em
        // magnetPieceScreenBounds(), igual o resto da física do
        // arremesso já faz, pra continuar corretos se a janela for
        // redimensionada ou a página rolar no meio do espalhar.
        offLeft: offLeft,
        offTop: offTop,
        originPxX: originPxX,
        originPxY: originPxY,
        rotRadius: rotRadius,
        groundRatio: def.groundRatio,
        x: 0,
        y: 0,
        // Chute inicial proporcional a `size`, não um px/s fixo —
        // senão um mascote grande espalharia pouco (relativamente) e
        // um pequeno espalharia demais.
        vx: (Math.random() * 2 - 1) * size * 4 * forceFactor,
        vy: -(size * 1.5 + Math.random() * size) * forceFactor,
        rot: 0,
        vrot: (Math.random() * 2 - 1) * 420 * forceFactor,
        bounces: 0,
        settled: false,
      };
    });
    magnetScatterLastTs = performance.now();
    magnetScatterRafId = scheduleFrame(magnetScatterStep);
  }

  // O corpo fica congelado (pos.x/pos.y) no ponto do impacto
  // enquanto as peças se espalham — mas se a janela for
  // redimensionada BEM menor nesse meio-tempo, esse ponto
  // congelado pode deixar de existir dentro da tela nova (a
  // verificação normal de "saiu da área visível" não roda aqui,
  // só vale pra STATE.WALKING). Sem isso, não haveria NENHUMA
  // posição válida pras peças, já que todas são relativas a um
  // âncora que nem está mais na tela. Prende o corpo de volta pra
  // dentro da viewport atual (sem animação — ele já está parado)
  // antes de calcular o limite de cada peça.
  function clampMagnetBodyToViewport() {
    var pos = getPos();
    var size = getSize();
    var nx = clamp(pos.x, window.scrollX, window.scrollX + window.innerWidth - size);
    var ny = clamp(pos.y, window.scrollY, window.scrollY + window.innerHeight - size);
    if (nx !== pos.x || ny !== pos.y) {
      pos.x = nx;
      pos.y = ny;
      applyPos();
    }
  }

  // Deriva os limites reais de tela pra uma peça NO INSTANTE ATUAL
  // (não guardados do início do espalhar) — assim, se a janela for
  // redimensionada ou a página rolar enquanto as peças ainda estão
  // voando/tremendo, o limite acompanha a viewport nova, igual o
  // throwStep já faz pro corpo inteiro.
  function magnetPieceScreenBounds(p) {
    var pos = getPos();
    var minPxX = window.scrollX - pos.x - p.offLeft - p.originPxX + p.rotRadius;
    var maxPxX = window.scrollX + window.innerWidth - pos.x - p.offLeft - p.originPxX - p.rotRadius;
    var minPxY = window.scrollY - pos.y - p.offTop - p.originPxY + p.rotRadius;
    var maxPxY = window.scrollY + window.innerHeight - pos.y - p.offTop - p.originPxY - p.rotRadius;
    return {
      minPxX: minPxX,
      maxPxX: maxPxX,
      minPxY: minPxY,
      maxPxY: maxPxY,
      groundY: maxPxY - p.groundRatio * getSize() * 0.3,
    };
  }

  function magnetScatterStep(ts) {
    if (!magnetScattering) return;
    clampMagnetBodyToViewport();
    var dt = Math.min((ts - magnetScatterLastTs) / 1000, 0.032);
    magnetScatterLastTs = ts;
    var allSettled = true;
    for (var i = 0; i < magnetPieces.length; i++) {
      var p = magnetPieces[i];
      var b = magnetPieceScreenBounds(p);
      if (!p.settled) {
        p.vy += MAGNET_SCATTER_GRAVITY * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        // Nenhuma peça pode ultrapassar a borda da tela — limites
        // exatos medidos pra essa peça específica, recalculados
        // agora mesmo (ver magnetPieceScreenBounds), não uma
        // margem genérica nem um valor congelado do início do voo.
        if (p.x < b.minPxX) {
          p.x = b.minPxX;
          p.vx = -p.vx * MAGNET_SCATTER_RESTITUTION;
          // Mesmo amortecimento de giro do quique no chão (ver
          // abaixo) — sem isso, só a batida no chão freava o
          // giro, e um quique de parede/teto deixava a peça
          // girando pra sempre no mesmo ritmo, sem motivo pra
          // ser diferente.
          p.vrot *= 0.5;
        } else if (p.x > b.maxPxX) {
          p.x = b.maxPxX;
          p.vx = -p.vx * MAGNET_SCATTER_RESTITUTION;
          p.vrot *= 0.5;
        }
        if (p.y < b.minPxY) {
          p.y = b.minPxY;
          p.vy = -p.vy * MAGNET_SCATTER_RESTITUTION;
          p.vrot *= 0.5;
        }
        if (p.y >= b.groundY) {
          p.y = b.groundY;
          p.bounces++;
          if (p.bounces >= MAGNET_SCATTER_MAX_BOUNCES || Math.abs(p.vy) < MAGNET_SCATTER_STOP_SPEED) {
            p.vy = 0;
            p.vx = 0;
            p.vrot = 0;
            p.settled = true;
          } else {
            p.vy = -p.vy * MAGNET_SCATTER_RESTITUTION;
            p.vx *= 0.6;
            p.vrot *= 0.5;
          }
        }
        allSettled = false;
      }
      p.el.style.transform =
        "translate(" +
        (p.x * magnetScatterSvgUnitsPerPx).toFixed(2) +
        "px," +
        (p.y * magnetScatterSvgUnitsPerPx).toFixed(2) +
        "px) rotate(" +
        p.rot.toFixed(2) +
        "deg)";
    }
    if (allSettled) {
      magnetSettledAt = performance.now();
      magnetTrembleUntil = magnetSettledAt + MAGNET_SETTLE_PAUSE + MAGNET_TREMBLE_HOLD;
      magnetScatterRafId = scheduleFrame(magnetScatterTrembleStep);
      return;
    }
    magnetScatterRafId = scheduleFrame(magnetScatterStep);
  }

  // Depois de cair, fica parado de verdade por um tempo (sem
  // nenhum jitter ainda) antes de começar a "leve flutuada... tremer
  // um pouco" — só então começa o jitter, até o tempo de espera
  // acabar, aí sim começa a remontagem de verdade.
  function magnetScatterTrembleStep() {
    if (!magnetScattering) return;
    clampMagnetBodyToViewport();
    var size = getSize();
    var tNow = performance.now();
    if (tNow < magnetSettledAt + MAGNET_SETTLE_PAUSE) {
      magnetScatterRafId = scheduleFrame(magnetScatterTrembleStep);
      return;
    }
    // ---- #tremor-proporcional-ao-size: a amplitude em si (jx/jy)
    // era um valor fixo em px (2.2px, calibrado visualmente num
    // `size` de referência de 44) — invisível demais num mascote
    // bem pequeno (ex. 30) e proporcionalmente fraco demais num bem
    // grande (ex. 120). Agora é uma fração de `size` (mesma
    // proporção de antes: 2.2/44 = 5%), igual o resto da física do
    // magnetic já escala por `size` (ver startMagnetScatter acima).
    // jr (rotação, em graus) não é medido em pixels, então não
    // precisa (nem deve) escalar com size. ----
    var trembleAmp = size * 0.05;
    var trembleYBias = size * (-1.4 / 44);
    magnetPieces.forEach(function (p, i) {
      var b = magnetPieceScreenBounds(p);
      var jx = Math.sin(tNow / 90 + i * 1.7) * trembleAmp;
      var jy = Math.sin(tNow / 70 + i * 2.3) * trembleAmp + trembleYBias;
      var jr = Math.sin(tNow / 110 + i * 0.9) * 2.5;
      // O tremor em si nunca pode empurrar a peça pra fora da tela
      // (mesmos limites exatos do espalhar, recalculados agora).
      var tx = clamp(p.x + jx, b.minPxX, b.maxPxX);
      var ty = clamp(p.y + jy, b.minPxY, b.groundY);
      p.el.style.transform =
        "translate(" +
        (tx * magnetScatterSvgUnitsPerPx).toFixed(2) +
        "px," +
        (ty * magnetScatterSvgUnitsPerPx).toFixed(2) +
        "px) rotate(" +
        (p.rot + jr).toFixed(2) +
        "deg)";
    });
    if (tNow < magnetTrembleUntil) {
      magnetScatterRafId = scheduleFrame(magnetScatterTrembleStep);
      return;
    }
    startMagnetReassemble();
  }

  function startMagnetReassemble() {
    var pos = getPos();
    // Centro de retorno = o tronco: o corpo "sobe" (ou desce) pra
    // onde o peito realmente caiu — não fica remontando no ponto no
    // ar onde bateu na parede. Desloca pos.x/y pelo tanto que o
    // peito andou, e subtrai esse mesmo tanto de toda peça (o
    // próprio peito inclusive, que assim já fica exatamente em
    // translate(0,0)) — ninguém pula de lugar nesse instante, só
    // muda em relação a quê a remontagem converge.
    var chest = magnetPieces.filter(function (p) {
      return p.sel === ".pm-magnet-chest";
    })[0];
    if (chest) {
      // Captura antes de mexer em qualquer peça — chest.x/y mudam
      // assim que o próprio peito for processado no forEach abaixo.
      var chestX = chest.x;
      var chestY = chest.y;
      // ---- #remontagem-sem-piscar: move a âncora do corpo (pos.x/y)
      // e o offset local de cada peça (p.x/y) são as DUAS metades da
      // mesma mudança de referencial — se a âncora andar antes do
      // offset local das peças ser recalculado no DOM (ou vice-versa
      // só no estado JS sem refletir no style.transform ainda), a
      // posição absoluta na tela conta esse deslocamento em DOBRO por
      // um quadro, fazendo as peças "piscarem" longe da tela antes de
      // corrigir sozinhas ao longo da transição. Por isso, antes de
      // mexer em pos.x/y, cada peça já escreve no próprio
      // style.transform o offset JÁ compensado (sem transição, sem
      // animar) — a posição absoluta na tela não muda nada ainda,
      // só a referência interna. Só depois de forçar o navegador a
      // aplicar esse "snap" (reflow) é que a âncora do corpo se move
      // de verdade e a transição suave pra translate(0,0) começa.
      magnetPieces.forEach(function (p) {
        p.el.style.transition = "none";
        p.el.style.transform =
          "translate(" +
          ((p.x - chestX) * magnetScatterSvgUnitsPerPx).toFixed(2) +
          "px," +
          ((p.y - chestY) * magnetScatterSvgUnitsPerPx).toFixed(2) +
          "px) rotate(" +
          p.rot.toFixed(2) +
          "deg)";
        p.x -= chestX;
        p.y -= chestY;
      });
      void mascot.offsetHeight; // força o reflow antes de ligar a transição abaixo
      pos.x += chestX;
      pos.y += chestY;
      applyPos();
    }
    audio.tone(480, 0.04, "sine", 0.1, 0);
    audio.tone(520, 0.05, "sine", 0.09, 0.05);
    magnetPieces.forEach(function (p) {
      p.el.style.transition = "transform " + MAGNET_REASSEMBLE_MS / 1000 + "s cubic-bezier(0.34, 1.56, 0.64, 1)";
      p.el.style.transform = "translate(0px,0px) rotate(0deg)";
    });
    magnetTrembleTimer = setTimeout(function () {
      if (!magnetScattering) return;
      resetMagnetPieces();
      setState(STATE.WALKING);
      bubble.show(randomFrom(dict.reassembled), 2200);
      emit("reassembled", {});
      setMouth("neutral");
      if (isResting()) return;
      startJumpTo(pickNearestTarget());
    }, MAGNET_REASSEMBLE_MS + 30);
  }

  return {
    isNearOtherInstance: isNearOtherInstance,
    startMagnetStick: startMagnetStick,
    startMagnetScatter: startMagnetScatter,
    resetMagnetPieces: resetMagnetPieces,
    isScattering: isScattering,
  };
}
