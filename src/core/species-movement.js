// ---- locomoção "própria" por espécie ----
// Isolado do resto do createMascot(): aqui mora só o "como esta
// espécie específica avança no chão", nunca o laço principal de
// caminhada/pulo/queda (esse continua em mascot.js, por depender de
// state/edge/rafId compartilhados com drag, modo foto, volta pra casa
// etc.). "size"/"SPEED"/a borda atual (edge.y) mudam fora daqui (ex:
// setSize()), por isso entram como getters (getSize/getSpeed/getEdgeY)
// em vez de valor fixo — sempre leem o valor atual da instância.
export function createSpeciesMovement(deps) {
  var mascot = deps.mascot;
  var mascotSvg = deps.mascotSvg;
  var speciesTorso = deps.speciesTorso;
  var dinoTailEl = deps.dinoTailEl;
  var circleSpinEl = deps.circleSpinEl;
  var slimeBodyEl = deps.slimeBodyEl;
  var cactoBodyEl = deps.cactoBodyEl;
  var species = deps.species;
  var speciesDef = deps.speciesDef;
  var pos = deps.pos;
  var getSize = deps.getSize;
  var getSpeed = deps.getSpeed;
  var getEdgeY = deps.getEdgeY;
  // #circle-marca-de-pneu: função opcional (ver impact-effects.js) — os
  // testes puros deste módulo (test/species-movement.test.js) não a
  // injetam, por isso todo uso abaixo é condicional (if (spawnTireMark)).
  var spawnTireMark = deps.spawnTireMark;

  function randomFrom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // Ponto único que decide como a posição avança a cada quadro andado.
  // Pro bichinho clássico, continua sendo a reta de sempre (velocidade
  // constante); outras espécies plugam seu próprio jeito de andar
  // aqui, sem precisar duplicar o resto do laço (pausas, tropeço,
  // "lendo", decisão de pular etc., que continuam os mesmos pra todo
  // mundo).
  function advance(dx, dist, dt) {
    if (species === "square") {
      squareAdvance(dx, dist, dt);
      return;
    }
    if (species === "circle") {
      circleAdvance(dx, dist, dt);
      return;
    }
    if (species === "ghost" || species === "ufo" || species === "fish-in-bubble") {
      floatAdvance(dx, dist, dt);
      return;
    }
    if (species === "robot") {
      robotAdvance(dx, dist, dt);
      return;
    }
    if (species === "slime") {
      slimeAdvance(dx, dist, dt);
      return;
    }
    if (species === "cacto") {
      cactoAdvance(dx, dist, dt);
      return;
    }
    pos.x += (dx / dist) * getSpeed() * dt;
    pos.y = getEdgeY();
    if (species === "baby-dino") babyDinoTailUpdate(dx, dt);
  }

  // Cauda do baby-dino: balança com atraso tipo pêndulo, reagindo à
  // direção do movimento (não é física de verdade, só uma interpolação
  // suave em direção a um ângulo-alvo — mesmo espírito das outras
  // "físicas" do pacote). Só atua achando um ângulo-alvo oposto à
  // direção andada; a volta ao repouso é a animação CSS idle (ver
  // pm-dino-tail-idle), que assume assim que .pm-walking sai da classe.
  var dinoTailAngle = 0;
  function babyDinoTailUpdate(dx, dt) {
    if (!dinoTailEl) return;
    var targetAngle = dx > 0 ? -16 : 16;
    dinoTailAngle += (targetAngle - dinoTailAngle) * Math.min(1, dt * 6);
    dinoTailEl.style.transform = "rotate(" + dinoTailAngle.toFixed(2) + "deg)";
  }
  function babyDinoClearTail() {
    if (species !== "baby-dino" || !dinoTailEl) return;
    dinoTailAngle = 0;
    dinoTailEl.style.transform = "";
  }

  // #rola-ou-pula: decide se uma troca de elemento pode ser feita
  // rolando no chão (só pra espécies com roll:true, lacuna pequena e
  // no mesmo nível) em vez do arco aéreo comum.
  function canRollAcross(fromX, fromY, dest) {
    // ghost/ufo/fish-in-bubble nunca "pulam" de um elemento pro outro —
    // flutuam livre por qualquer ponto da tela, então toda troca de
    // alvo continua dentro do próprio WALKING/floatAdvance (ver mais
    // abaixo), nunca vira um arco aéreo de verdade.
    if (species === "ghost" || species === "ufo" || species === "fish-in-bubble") return true;
    if (!speciesDef.roll) return false;
    return Math.abs(dest.y - fromY) < 40 && Math.abs(dest.x - fromX) < getSize() * 5;
  }

  // ---- "square": sorteia um estilo de locomoção (tombo, deslize com
  // squash-and-stretch, ou pulinhos) a cada novo trecho de caminhada ----
  var squareStyle = null;
  var squareElapsed = 0;
  var squareTumblePhase = "pause"; // "pause" | "flip"
  var squareTumblePhaseElapsed = 0;
  var squareTumbleStepX0 = 0;
  var squareTumbleStepSize = 0;
  var squareTumbleDir = 1;
  var SQUARE_TUMBLE_FLIP_S = 0.26;
  var SQUARE_TUMBLE_PAUSE_S = 0.16;
  // Ângulo acumulado do cubo, nunca resetado a cada tombo (só quando
  // uma interrupção de verdade acontece, ver squareClearVisual) — é
  // isso que faz os 90° de cada tombo emendarem um no outro (0→90→
  // 180→270→360...) em vez de "despausar" de volta pra 0° toda vez,
  // o que antes criava um pulo seco e nada fluido a cada passo.
  var squareRotationDeg = 0;
  var squareFlipStartDeg = 0;
  var squareSettleTimer = null;
  function squareBeginSegment() {
    squareStyle = randomFrom(["tumble", "slide", "bounce"]);
    squareElapsed = 0;
    squareTumblePhase = "pause";
    squareTumblePhaseElapsed = 0;
    clearTimeout(squareSettleTimer);
    var normalizedDeg = ((squareRotationDeg % 360) + 360) % 360;
    if (squareStyle !== "tumble" && normalizedDeg !== 0) {
      // "slide" e "bounce" nunca foram pensados pra um cubo tombado —
      // ficar deslizando/pulando de lado ou de cabeça pra baixo parece
      // quebrado. Só o "tumble" carrega a rotação de um passo pro
      // outro; os outros dois assentam de volta no upright, suave
      // (sem pulo seco), antes de começar.
      squareRotationDeg = 0;
      mascotSvg.style.transition = "transform 0.2s ease-out";
      mascotSvg.style.transform = squareFacingTransform(0);
      squareSettleTimer = setTimeout(function () {
        mascotSvg.style.transition = "";
      }, 210);
    } else {
      mascotSvg.style.transition = "";
      mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
    }
    speciesTorso.style.transform = "";
  }
  // Só pra interrupções de verdade (pulo, queda, dormir, arrasto, modo
  // foto, dança): aí sim faz sentido voltar pro upright de uma vez,
  // porque o personagem já vai sumir numa animação bem diferente.
  function squareClearVisual() {
    if (species !== "square") return;
    squareRotationDeg = 0;
    mascotSvg.style.transform = "";
    speciesTorso.style.transform = "";
  }
  // Parar de andar (dist<3 no walkStep) é decidido só pela distância em
  // X — pode acontecer bem no meio de um tombo, com squareRotationDeg
  // num ângulo torto (ex: 87.7°, não múltiplo de 90). Se um espelhamento
  // de direção (facing) acontecer depois, nesse ângulo torto, o "flip"
  // vira um pulo visual de verdade (reflexão não combina com rotação
  // arbitrária — ver nota de matemática). Por isso, toda vez que para,
  // arredonda suavemente pro múltiplo de 90 mais próximo antes de poder
  // virar de direção de novo (mesma técnica do circleSettleFlat).
  function squareSettleUpright() {
    var nearest = Math.round(squareRotationDeg / 90) * 90;
    if (nearest === squareRotationDeg) return;
    squareRotationDeg = nearest;
    mascotSvg.style.transition = "transform 0.15s ease-out";
    mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
    clearTimeout(squareSettleTimer);
    squareSettleTimer = setTimeout(function () {
      mascotSvg.style.transition = "";
    }, 160);
  }
  // Os olhos giram junto com o corpo (não se contra-rotacionam), por
  // isso basta girar o .pm-svg inteiro — sem tratamento especial pros
  // olhos. O flip de direção (scaleX, normalmente por CSS via
  // .pm-facing-left) precisa entrar nessa mesma string porque um
  // transform inline sempre ganha da classe CSS.
  function squareFacingTransform(deg) {
    var flip = mascot.classList.contains("pm-facing-left") ? -1 : 1;
    return "scaleX(" + flip + ") rotate(" + deg + "deg)";
  }
  function squareAdvance(dx, dist, dt) {
    var size = getSize();
    var SPEED = getSpeed();
    var edgeY = getEdgeY();
    var dir = dx > 0 ? 1 : -1;
    squareElapsed += dt;
    if (squareStyle === "tumble") {
      if (squareTumblePhase === "pause") {
        pos.y = edgeY;
        mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
        squareTumblePhaseElapsed += dt;
        if (squareTumblePhaseElapsed >= SQUARE_TUMBLE_PAUSE_S) {
          squareTumblePhase = "flip";
          squareTumblePhaseElapsed = 0;
          squareTumbleDir = dir;
          squareTumbleStepX0 = pos.x;
          squareTumbleStepSize = Math.min(size, dist);
          squareFlipStartDeg = squareRotationDeg;
        }
      } else {
        squareTumblePhaseElapsed += dt;
        var tt = clamp(squareTumblePhaseElapsed / SQUARE_TUMBLE_FLIP_S, 0, 1);
        var deg = squareFlipStartDeg + squareTumbleDir * tt * 90;
        var lift = Math.sin(tt * Math.PI) * size * 0.14;
        pos.x = squareTumbleStepX0 + squareTumbleDir * tt * squareTumbleStepSize;
        pos.y = edgeY - lift;
        mascotSvg.style.transform = squareFacingTransform(deg);
        if (tt >= 1) {
          squareRotationDeg = squareFlipStartDeg + squareTumbleDir * 90;
          squareTumblePhase = "pause";
          squareTumblePhaseElapsed = 0;
        }
      }
      return;
    }
    if (squareStyle === "bounce") {
      pos.x += dir * SPEED * 0.85 * dt;
      var hopT = (squareElapsed % 0.36) / 0.36;
      pos.y = edgeY - Math.abs(Math.sin(hopT * Math.PI)) * size * 0.22;
      // "bounce" e "slide" nunca giram (squareRotationDeg fica em 0
      // aqui), mas o flip de direção (pm-facing-left) ainda pode mudar
      // no meio do trecho — sem reescrever isso a cada quadro feito a
      // "pause" do tumble acima, o cubo ficava "emperrado" virado pro
      // lado antigo até o próximo segmento recomeçar.
      mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
    } else {
      // "slide": squash-and-stretch ancorado na base (ver
      // transform-origin de .pm-torso no CSS) — sem rotação nem salto.
      pos.x += dir * SPEED * dt;
      pos.y = edgeY;
      var cycleT = (squareElapsed % 0.5) / 0.5;
      var squash = Math.sin(cycleT * Math.PI * 2);
      speciesTorso.style.transform = "scale(" + (1 + squash * 0.18) + "," + (1 - squash * 0.18) + ")";
      mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
    }
  }
  // Trava a direção durante o tombo do square (ver walkStep/
  // edgePeekWalkStep em mascot.js): virar no meio de uma rotação em
  // andamento é um espelhamento que nenhuma rotação pura consegue
  // disfarçar (vira um pulo visual) — só reavalia pra onde ele está
  // olhando na pausa entre um tombo e outro.
  function isSquareTumbleFlip() {
    return species === "square" && squareStyle === "tumble" && squareTumblePhase === "flip";
  }
  // #square-squash-pouso: reação de impacto própria do square ao pousar
  // de um pulo em arco ALTO (lacuna grande demais pra rolar — ver
  // SQUARE_SQUASH_DIST_RATIO em mascot.js, que decide o que conta como
  // "alto" a partir da distância do próprio pulo). Só a classe
  // (pm-squashing); a animação de squash-and-stretch (achata e volta à
  // forma normal) mora no CSS, aplicada em .pm-torso — mesmo elemento
  // que o estilo "slide" da locomoção normal já usa pra squash/stretch,
  // então os dois nunca competem ao mesmo tempo (o squash de impacto só
  // acontece bem no instante do pouso, antes de qualquer novo trecho de
  // caminhada decidir um squareStyle).
  var squareSquashTimer = null;
  function squareSquashImpact() {
    if (species !== "square") return;
    clearTimeout(squareSquashTimer);
    mascot.classList.remove("pm-squashing");
    // Força reflow pra garantir que reiniciar a classe reinicie a
    // animação CSS mesmo se, por algum motivo, dois impactos
    // acontecessem bem próximos um do outro.
    void mascot.offsetWidth;
    mascot.classList.add("pm-squashing");
    squareSquashTimer = setTimeout(function () {
      mascot.classList.remove("pm-squashing");
    }, 340);
  }

  // ---- "circle": gira continuamente proporcional à distância andada,
  // feito rodinha de verdade (ângulo = distância / raio). Só o disco
  // (.pm-circle-spin) gira — os olhos (.pm-eyes, fora dessa camada)
  // ficam sempre retos pro observador, sem contra-rotação nenhuma. ----
  var circleRotationDeg = 0;
  var circleSettleTimer = null;
  function spinByDelta(dxMove) {
    circleRotationDeg += (dxMove / (getSize() / 2)) * (180 / Math.PI);
    if (circleSpinEl) circleSpinEl.style.transform = "rotate(" + circleRotationDeg + "deg)";
  }
  // Ao parar de rolar, assenta suavemente no múltiplo de 90° mais perto
  // (o disco é um octógono por retângulos, não um círculo de verdade —
  // uma aresta "chata" alinhada ao eixo garante o mesmo contato com o
  // chão sempre; parado num ângulo qualquer, os "cantos" do octógono
  // alcançam um pouco mais longe que as arestas e ele podia assentar
  // uns pixels fora do lugar). A transição CSS curta também deixa a
  // parada mais fluida em vez de simplesmente travar onde estava.
  function circleSettleFlat() {
    if (!circleSpinEl) return;
    circleRotationDeg = Math.round(circleRotationDeg / 90) * 90;
    circleSpinEl.style.transition = "transform 0.22s ease-out";
    circleSpinEl.style.transform = "rotate(" + circleRotationDeg + "deg)";
    clearTimeout(circleSettleTimer);
    circleSettleTimer = setTimeout(function () {
      if (circleSpinEl) circleSpinEl.style.transition = "";
    }, 230);
  }
  // #circle-marca-de-pneu: a cada CIRCLE_TIRE_MARK_DIST px rolados de
  // verdade (não em linha reta de qualquer espécie — só enquanto
  // circleAdvance roda), deixa uma marquinha sutil na borda em que está
  // pisando (edge.y/pos.y, igual o resto da física do circle), que some
  // sozinha via CSS (ver spawnTireMark em impact-effects.js).
  var circleDistSinceMark = 0;
  var CIRCLE_TIRE_MARK_DIST = 90; // px — ~2 voltas da rodinha no tamanho padrão (44px)
  function circleAdvance(dx, dist, dt) {
    var move = (dx > 0 ? 1 : -1) * getSpeed() * dt;
    pos.x += move;
    pos.y = getEdgeY();
    spinByDelta(move);
    if (spawnTireMark) {
      circleDistSinceMark += Math.abs(move);
      if (circleDistSinceMark >= CIRCLE_TIRE_MARK_DIST) {
        circleDistSinceMark = 0;
        spawnTireMark(pos.x + getSize() / 2, pos.y + getSize());
      }
    }
  }

  // ---- espécies que flutuam livre (ghost, ufo): deslizam mais devagar
  // (efeito flutuante) e somam um balanço vertical senoidal contínuo em
  // cima de edge.y — nunca grudam numa linha fixa feito os outros,
  // mesmo parado o bob não para (ver walkStep: o "dist < 3" que encerra
  // o trecho olha só a distância em X, então o bob em Y não atrapalha a
  // chegada). Compartilhada entre as duas espécies: nenhuma tem motivo
  // pra flutuar diferente da outra. ----
  var floatBobPhase = 0;
  function floatAdvance(dx, dist, dt) {
    pos.x += (dx > 0 ? 1 : -1) * getSpeed() * 0.7 * dt;
    floatBobPhase += dt;
    pos.y = getEdgeY() + Math.sin(floatBobPhase * 2.2) * getSize() * 0.12;
  }

  // ---- "robot": passos discretos e secos — para (pausa) num ponto
  // fixo, dá um "passo" rápido (teleporta um pedaço curto), para de
  // novo — nada de deslizar suave feito as outras espécies. ----
  var robotStepPhase = "pause";
  var robotStepElapsed = 0;
  var robotStepX0 = 0;
  var robotStepDir = 1;
  var robotStepSize = 0;
  var ROBOT_PAUSE_S = 0.2;
  var ROBOT_STEP_S = 0.12;
  function robotBeginSegment() {
    robotStepPhase = "pause";
    robotStepElapsed = 0;
  }
  function robotAdvance(dx, dist, dt) {
    pos.y = getEdgeY();
    robotStepElapsed += dt;
    if (robotStepPhase === "pause") {
      if (robotStepElapsed >= ROBOT_PAUSE_S) {
        robotStepPhase = "step";
        robotStepElapsed = 0;
        robotStepDir = dx > 0 ? 1 : -1;
        robotStepX0 = pos.x;
        robotStepSize = Math.min(getSize() * 0.4, dist);
      }
    } else {
      var tt = clamp(robotStepElapsed / ROBOT_STEP_S, 0, 1);
      pos.x = robotStepX0 + robotStepDir * tt * robotStepSize;
      if (tt >= 1) {
        robotStepPhase = "pause";
        robotStepElapsed = 0;
      }
    }
  }

  // ---- "slime": anda tipo lagarta (inchworm) — a frente estica pra
  // longe (scaleX, sem mover pos.x ainda) e só depois a parte de trás
  // "catch up" (pos.x avança de verdade enquanto o corpo encolhe de
  // volta ao normal), alternando sem parar. Só "pm-slime-body" (o
  // contorno da geleia) recebe esse esticão — olhos/sobrancelhas/boca
  // ficam FORA desse grupo (mas dentro do "pm-torso" comum, igual o
  // circle faz com pm-circle-spin), então nunca deformam, só
  // acompanham o mouse normalmente. transform-origin fica na borda
  // "de trás" (0% local, ver CSS) — com o espelhamento de direção já
  // aplicado no .pm-svg inteiro, essa borda sempre corresponde à
  // traseira de verdade, não importa pra que lado ele anda.
  var slimeStepPhase = "reach"; // "reach" (estica, sem avançar) | "pull" (encolhe, avança de verdade)
  var slimeStepElapsed = 0;
  var slimeStepX0 = 0;
  var slimeStepSize = 0;
  var slimeStepDir = 1;
  var SLIME_REACH_S = 0.22;
  var SLIME_PULL_S = 0.16;
  var SLIME_STRETCH = 0.45; // scaleX vai de 1 até 1+SLIME_STRETCH e volta
  function slimeBeginSegment() {
    slimeStepPhase = "reach";
    slimeStepElapsed = 0;
  }
  function slimeAdvance(dx, dist, dt) {
    pos.y = getEdgeY();
    if (!slimeBodyEl) return;
    var size = getSize();
    var dir = dx > 0 ? 1 : -1;
    slimeStepElapsed += dt;
    if (slimeStepPhase === "reach") {
      var tt = clamp(slimeStepElapsed / SLIME_REACH_S, 0, 1);
      slimeBodyEl.style.transform = "scaleX(" + (1 + tt * SLIME_STRETCH) + ")";
      if (tt >= 1) {
        slimeStepPhase = "pull";
        slimeStepElapsed = 0;
        slimeStepDir = dir;
        slimeStepX0 = pos.x;
        slimeStepSize = Math.min(size * SLIME_STRETCH, dist);
      }
    } else {
      var ttPull = clamp(slimeStepElapsed / SLIME_PULL_S, 0, 1);
      pos.x = slimeStepX0 + slimeStepDir * ttPull * slimeStepSize;
      slimeBodyEl.style.transform = "scaleX(" + (1 + (1 - ttPull) * SLIME_STRETCH) + ")";
      if (ttPull >= 1) {
        slimeStepPhase = "reach";
        slimeStepElapsed = 0;
      }
    }
  }
  function slimeClearVisual() {
    if (species !== "slime") return;
    slimeStepPhase = "reach";
    slimeStepElapsed = 0;
    if (slimeBodyEl) slimeBodyEl.style.transform = "";
  }
  // #slime-splat: cutucar achata bastante por um instante — só a
  // classe (pm-splatting); a animação de squash-and-stretch exagerado
  // mora no CSS, aplicada no mesmo "pm-slime-body" da locomoção (sem
  // conflito: a cutucada nunca acontece enquanto STATE.WALKING segue
  // escrevendo o mesmo transform via JS — vira um pulo logo em
  // seguida, igual square/squareSquashImpact).
  var slimeSplatTimer = null;
  function slimeSplatImpact() {
    if (species !== "slime") return;
    clearTimeout(slimeSplatTimer);
    mascot.classList.remove("pm-splatting");
    void mascot.offsetWidth;
    mascot.classList.add("pm-splatting");
    slimeSplatTimer = setTimeout(function () {
      mascot.classList.remove("pm-splatting");
    }, 360);
  }

  // #bubble-squeeze: cutucar com força achata a bolha inteira (anel +
  // água + peixe, já que a classe anima .pm-torso, que é quem engloba
  // tudo) por um instante, como se quase estourasse — mesma técnica do
  // slime acima, nunca estoura de verdade, só volta à forma normal.
  var bubbleSqueezeTimer = null;
  function bubbleSqueezeImpact() {
    if (species !== "fish-in-bubble") return;
    clearTimeout(bubbleSqueezeTimer);
    mascot.classList.remove("pm-bubble-squeezing");
    void mascot.offsetWidth;
    mascot.classList.add("pm-bubble-squeezing");
    bubbleSqueezeTimer = setTimeout(function () {
      mascot.classList.remove("pm-bubble-squeezing");
    }, 400);
  }

  // ---- cacto: "pulinho enraizado" — nunca desliza nem se inclina,
  // fica plantado. Duas fases: "charge" (se agacha no lugar, sem
  // avançar nada — como se tomasse impulso a partir das raízes) e
  // "hop" (avança de verdade num arco baixo, esticando de volta à
  // forma normal até pousar em pé, exatamente no fim da fase). O
  // esticão/agachamento vive isolado em pm-cacto-body (igual
  // pm-slime-body) — nunca deforma olhos/boca. ----
  var cactoPhase = "charge";
  var cactoElapsed = 0;
  var cactoHopX0 = 0;
  var cactoHopDir = 1;
  var cactoHopDist = 0;
  var CACTO_CHARGE_S = 0.14;
  var CACTO_HOP_S = 0.22;
  var CACTO_HOP_HEIGHT_RATIO = 0.22;
  var CACTO_SQUASH = 0.16;
  function cactoBeginSegment() {
    cactoPhase = "charge";
    cactoElapsed = 0;
  }
  function cactoAdvance(dx, dist, dt) {
    var edgeY = getEdgeY();
    var size = getSize();
    var dir = dx > 0 ? 1 : -1;
    cactoElapsed += dt;
    if (cactoPhase === "charge") {
      pos.y = edgeY;
      var tt = clamp(cactoElapsed / CACTO_CHARGE_S, 0, 1);
      if (cactoBodyEl) {
        var sqScale = tt * CACTO_SQUASH;
        cactoBodyEl.style.transform = "scale(" + (1 + sqScale * 0.6) + "," + (1 - sqScale) + ")";
      }
      if (tt >= 1) {
        cactoPhase = "hop";
        cactoElapsed = 0;
        cactoHopDir = dir;
        cactoHopX0 = pos.x;
        cactoHopDist = Math.min(size * 0.5, dist);
      }
    } else {
      var ttHop = clamp(cactoElapsed / CACTO_HOP_S, 0, 1);
      pos.x = cactoHopX0 + cactoHopDir * ttHop * cactoHopDist;
      pos.y = edgeY - Math.sin(ttHop * Math.PI) * size * CACTO_HOP_HEIGHT_RATIO;
      if (cactoBodyEl) {
        var unsquash = CACTO_SQUASH * (1 - ttHop);
        cactoBodyEl.style.transform = "scale(" + (1 + unsquash * 0.6) + "," + (1 - unsquash) + ")";
      }
      if (ttHop >= 1) {
        cactoPhase = "charge";
        cactoElapsed = 0;
        pos.y = edgeY;
      }
    }
  }
  function cactoClearVisual() {
    if (species !== "cacto") return;
    cactoPhase = "charge";
    cactoElapsed = 0;
    if (cactoBodyEl) cactoBodyEl.style.transform = "";
  }

  // ---- ponto único pra "limpar visual de interrupção de verdade"
  // (pulo, queda, dormir, arrasto, modo foto, dança, mover
  // programaticamente...), chamado de mascot.js/idle.js/input.js. Cada
  // função já se protege sozinha (só age se for mesmo a espécie dela —
  // ver guards acima), então é seguro chamar todas incondicionalmente
  // daqui. Espécie nova que precisar de limpeza própria: só adicionar
  // uma linha aqui, em vez de caçar cada um dos vários pontos de
  // interrupção espalhados pelos 3 arquivos. ----
  function clearSpeciesVisual() {
    squareClearVisual();
    babyDinoClearTail();
    slimeClearVisual();
    cactoClearVisual();
  }

  // ---- os 4 timers de "assentamento/impacto" (squareSettleTimer/
  // circleSettleTimer/slimeSplatTimer/bubbleSqueezeTimer) são
  // inofensivos hoje (só mexem em classList/style de um nó que, após
  // destroy() da instância, já foi removido do DOM), mas não tinham
  // limpeza nenhuma — destroy() aqui fecha essa inconsistência com o
  // resto do arquivo, que sempre limpa antes de reagendar. ----
  function destroy() {
    clearTimeout(squareSettleTimer);
    clearTimeout(circleSettleTimer);
    clearTimeout(slimeSplatTimer);
    clearTimeout(bubbleSqueezeTimer);
  }

  return {
    advance: advance,
    canRollAcross: canRollAcross,
    squareBeginSegment: squareBeginSegment,
    squareClearVisual: squareClearVisual,
    squareSettleUpright: squareSettleUpright,
    isSquareTumbleFlip: isSquareTumbleFlip,
    squareSquashImpact: squareSquashImpact,
    circleSettleFlat: circleSettleFlat,
    spinByDelta: spinByDelta,
    robotBeginSegment: robotBeginSegment,
    babyDinoClearTail: babyDinoClearTail,
    slimeBeginSegment: slimeBeginSegment,
    slimeClearVisual: slimeClearVisual,
    slimeSplatImpact: slimeSplatImpact,
    bubbleSqueezeImpact: bubbleSqueezeImpact,
    cactoBeginSegment: cactoBeginSegment,
    cactoClearVisual: cactoClearVisual,
    clearSpeciesVisual: clearSpeciesVisual,
    destroy: destroy,
  };
}
