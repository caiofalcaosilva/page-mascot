import { REGISTRY } from "../registry.js";

// ---- reações entre instâncias DIFERENTES na mesma página: cumprimento
// (#6/#32), pega-pega (#pega-pega), briga/abraço (#20) e o "totem" ao
// soltar bem em cima de outra (#21). Cada instância só lê o REGISTRY
// compartilhado e decide/reage sozinha — nunca controla o estado da
// OUTRA instância nem muda sua trajetória/velocidade; quando duas estão
// perto o bastante, as duas detectam a outra nos seus próprios laços e
// cada uma reage por conta própria, sem nenhuma coordenação entre elas
// além do REGISTRY. Isolado do resto de createMascot() pelo mesmo
// padrão de deps-injection de proximity.js/awareness.js/
// impact-effects.js. getSelfHandle/getPos/getSize são getters (não
// valores diretos) de propósito: selfHandle só existe depois que
// mascot.js termina de montá-lo (REGISTRY.push), e size muda de
// verdade se setSize() for chamado depois — um valor capturado direto
// na criação deste módulo ficaria desatualizado. ----
export function createSocialReactions(deps) {
  var mascot = deps.mascot;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var isResting = deps.isResting;
  var dormant = deps.dormant;
  var getPos = deps.getPos;
  var getSize = deps.getSize;
  var getSelfHandle = deps.getSelfHandle;
  var setMouth = deps.setMouth;
  var bubble = deps.bubble;
  var dict = deps.dict;
  var t = deps.t;
  var randomFrom = deps.randomFrom;
  var emit = deps.emit;
  var startle = deps.startle;
  var startJumpTo = deps.startJumpTo;
  var stopPatrol = deps.stopPatrol;
  var trackCosmetic = deps.trackCosmetic;

  var greetCooldownUntil = 0;
  function greetCheckTick() {
    var state = getState();
    if (state !== STATE.WALKING || isResting()) return;
    var now = performance.now();
    if (now < greetCooldownUntil) return;
    var selfHandle = getSelfHandle();
    var pos = getPos();
    for (var i = 0; i < REGISTRY.length; i++) {
      var other = REGISTRY[i];
      if (other === selfHandle) continue;
      if (other.getState() !== STATE.WALKING) continue;
      var op = other.getPos();
      var d = Math.hypot(op.x - pos.x, op.y - pos.y);
      if (d < 70) {
        greetCooldownUntil = now + 15000;
        // #32: com um grupo grande por perto, uma saudação mais animada.
        var walkingCount = 1;
        for (var k = 0; k < REGISTRY.length; k++) {
          if (REGISTRY[k] !== selfHandle && REGISTRY[k].getState() === STATE.WALKING) walkingCount++;
        }
        bubble.show(walkingCount >= 3 ? t("greetCrowd") : t("greet"), 1200);
        emit("greet", {});
        // #30: às vezes, em vez de seguir patrulhando sozinho, vai
        // atrás de quem acabou de cumprimentar por um tempo.
        if (!dormant && Math.random() < 0.3) {
          stopPatrol();
          startJumpTo({ x: op.x, y: op.y });
        }
        break;
      }
    }
  }
  var greetCheckTimer = setInterval(greetCheckTick, 1500);

  // ---- #pega-pega: duas instâncias (de qualquer espécie) que passam
  // muito perto uma da outra ENQUANTO AMBAS estão de fato andando (não
  // só "disponíveis pra andar", ver isMoving() do selfHandle) trocam
  // uma reação rápida de susto/riso — decisão de design: só isso, nada
  // de perseguição nem fuga de verdade (sem mudar trajetória/
  // velocidade de ninguém), pra ficar decorativo e simples sem
  // precisar controlar o estado interno da OUTRA instância a partir
  // daqui. Limiar proporcional ao próprio tamanho (1.5x), como pedido,
  // em vez de um valor fixo em px. Reaproveita startle() (já usado pro
  // susto de clique fora dele) e as frases de "scared" (já usadas pelo
  // modo arisco) em vez de criar reação/textos exclusivos pra mais
  // esse encontro casual. ----
  var tagCooldownUntil = 0;
  function tagCheckTick() {
    var state = getState();
    if (state !== STATE.WALKING || isResting() || dormant) return;
    var selfHandle = getSelfHandle();
    if (!selfHandle.isMoving()) return;
    var now = performance.now();
    if (now < tagCooldownUntil) return;
    var pos = getPos();
    var size = getSize();
    for (var ti = 0; ti < REGISTRY.length; ti++) {
      var otherTag = REGISTRY[ti];
      if (otherTag === selfHandle) continue;
      if (otherTag.getState() !== STATE.WALKING || !otherTag.isMoving || !otherTag.isMoving()) continue;
      var otp = otherTag.getPos();
      var dTag = Math.hypot(otp.x - pos.x, otp.y - pos.y);
      if (dTag < size * 1.5) {
        tagCooldownUntil = now + 6000;
        startle();
        bubble.queue(randomFrom(dict.scared), 1400);
        break;
      }
    }
  }
  var tagCheckTimer = setInterval(tagCheckTick, 350);

  // ---- #20: duas instâncias que chegam a se ENCOSTAR de verdade (bem
  // mais perto que o #pega-pega acima) "brigam" ou se agarram — mesma
  // filosofia de tagCheckTick: puramente decorativo, cada instância
  // decide e reage sozinha (sem nenhum controle sobre o estado da
  // OUTRA, sem mudar trajetória/velocidade de ninguém), via o mesmo
  // REGISTRY compartilhado. A escolha entre brigar/abraçar é por
  // instância, não combinada entre as duas — às vezes uma abraça
  // enquanto a outra "briga", o que é só mais uma variação de
  // personalidade, não um bug. ----
  var fightCuddleCooldownUntil = 0;
  function fightCuddleCheckTick() {
    var state = getState();
    if (state !== STATE.WALKING || isResting() || dormant) return;
    var selfHandle = getSelfHandle();
    if (!selfHandle.isMoving()) return;
    var now = performance.now();
    if (now < fightCuddleCooldownUntil) return;
    var pos = getPos();
    var size = getSize();
    for (var fi = 0; fi < REGISTRY.length; fi++) {
      var otherFc = REGISTRY[fi];
      if (otherFc === selfHandle) continue;
      if (otherFc.getState() !== STATE.WALKING || !otherFc.isMoving || !otherFc.isMoving()) continue;
      var ofp = otherFc.getPos();
      var dFc = Math.hypot(ofp.x - pos.x, ofp.y - pos.y);
      if (dFc < size * 0.8) {
        fightCuddleCooldownUntil = now + 8000;
        if (Math.random() < 0.5) {
          mascot.classList.add("pm-bumped");
          trackCosmetic(
            setTimeout(function () {
              mascot.classList.remove("pm-bumped");
            }, 420)
          );
          bubble.queue(randomFrom(dict.fightReaction), 1600);
        } else {
          setMouth("happy");
          bubble.queue(randomFrom(dict.cuddleReaction), 1800);
          trackCosmetic(
            setTimeout(function () {
              if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
            }, 1800)
          );
        }
        break;
      }
    }
  }
  var fightCuddleCheckTimer = setInterval(fightCuddleCheckTick, 400);

  // ---- #21: solto (release sem velocidade de arremesso, ver
  // onSoftRelease em input.js) bem em cima de outra instância — reação
  // de "totem" puramente visual/decorativa, sem nenhuma física de
  // encaixe de verdade (não gruda nem acompanha a outra instância
  // depois — só o instante do pouso). ----
  function onSoftRelease(x, y) {
    var selfHandle = getSelfHandle();
    var size = getSize();
    for (var si = 0; si < REGISTRY.length; si++) {
      var otherSt = REGISTRY[si];
      if (otherSt === selfHandle) continue;
      var osp = otherSt.getPos();
      if (Math.hypot(osp.x - x, osp.y - y) < size * 0.9) {
        mascot.classList.add("pm-stacked-on");
        bubble.queue(randomFrom(dict.stackedOnComment), 1800);
        trackCosmetic(
          setTimeout(function () {
            mascot.classList.remove("pm-stacked-on");
          }, 1400)
        );
        break;
      }
    }
  }

  // ---- pausa/retomada completa (ver #26-viewport em mascot.js): os 3
  // setInterval são criados uma vez na construção e rodam pra sempre —
  // aqui param/retomam de verdade, sem perder nenhum estado (os
  // cooldowns continuam intactos; só a batida periódica some enquanto
  // invisível). ----
  function pause() {
    clearInterval(greetCheckTimer);
    greetCheckTimer = null;
    clearInterval(tagCheckTimer);
    tagCheckTimer = null;
    clearInterval(fightCuddleCheckTimer);
    fightCuddleCheckTimer = null;
  }
  function resume() {
    if (!greetCheckTimer) greetCheckTimer = setInterval(greetCheckTick, 1500);
    if (!tagCheckTimer) tagCheckTimer = setInterval(tagCheckTick, 350);
    if (!fightCuddleCheckTimer) fightCuddleCheckTimer = setInterval(fightCuddleCheckTick, 400);
  }
  function destroy() {
    clearInterval(greetCheckTimer);
    clearInterval(tagCheckTimer);
    clearInterval(fightCuddleCheckTimer);
  }

  return {
    onSoftRelease: onSoftRelease,
    pause: pause,
    resume: resume,
    destroy: destroy,
  };
}
