import { gridNotes } from "./grid-notes.js";

// Grade de pixels fiel a models/magnetic.png (16×16), célula de 25
// unidades. Não é uma ferradura só — são 2 "U"s de cabeça pra baixo
// encaixados: o MAIOR (colunas 1-14, não chega até o chão) são os
// braços; o MENOR (colunas 4-11, uma fileira mais fundo que os braços,
// chega até o chão) são as pernas. Cada parte (cabeça esquerda, cabeça
// direita, gola/ombro, braço esquerdo, braço direito, perna esquerda,
// perna direita) é seu próprio grupo com flutuação independente (ver
// .pm-mascot.pm-species-magnetic no CSS) — "flutuando magneticamente
// umas nas outras", em vez de um corpo rígido só. Tudo ainda mora
// dentro de .pm-torso, que segue cuidando dos estados compartilhados
// (dançar, tropeçar, dormir, espiar, bocejar, tremer "grudado").
var MAGNETIC_SVG =
  '<svg class="pm-svg" viewBox="0 0 400 400">' +
  '<g class="pm-torso">' +
  '<g class="pm-magnet-head pm-magnet-head-a">' +
  '<rect class="pm-px" x="25" y="0" width="150" height="50"/>' +
  // Cobrem o footprint dos 2 "pm-eye" desta cabeça — sem isso, o
  // espaço ficava transparente assim que os olhos de verdade se
  // moviam pra acompanhar o cursor, abrindo um buraco.
  '<rect class="pm-px" x="25" y="50" width="25" height="25"/>' +
  '<rect class="pm-px" x="50" y="50" width="25" height="25"/>' +
  '<rect class="pm-px" x="75" y="50" width="50" height="25"/>' +
  '<rect class="pm-px" x="125" y="50" width="25" height="25"/>' +
  '<rect class="pm-px" x="150" y="50" width="25" height="25"/>' +
  '<rect class="pm-px" x="25" y="75" width="150" height="75"/>' +
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="45" y="28" width="35" height="14"/>' +
  '<rect class="pm-eyebrow pm-eyebrow-right" x="120" y="28" width="35" height="14"/>' +
  "</g>" +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="50" y="50" width="25" height="25"/>' +
  '<rect class="pm-eye" x="125" y="50" width="25" height="25"/>' +
  "</g>" +
  '<rect class="pm-mouth" x="75" y="90" width="50" height="10"/>' +
  "</g>" +
  '<g class="pm-magnet-head pm-magnet-head-b">' +
  '<rect class="pm-px" x="225" y="0" width="150" height="50"/>' +
  '<rect class="pm-px" x="225" y="50" width="25" height="25"/>' +
  '<rect class="pm-px" x="250" y="50" width="25" height="25"/>' +
  '<rect class="pm-px" x="275" y="50" width="50" height="25"/>' +
  '<rect class="pm-px" x="325" y="50" width="25" height="25"/>' +
  '<rect class="pm-px" x="350" y="50" width="25" height="25"/>' +
  '<rect class="pm-px" x="225" y="75" width="150" height="75"/>' +
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="245" y="28" width="35" height="14"/>' +
  '<rect class="pm-eyebrow pm-eyebrow-right" x="320" y="28" width="35" height="14"/>' +
  "</g>" +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="250" y="50" width="25" height="25"/>' +
  '<rect class="pm-eye" x="325" y="50" width="25" height="25"/>' +
  "</g>" +
  '<rect class="pm-mouth" x="275" y="90" width="50" height="10"/>' +
  "</g>" +
  '<g class="pm-collar">' +
  '<rect class="pm-px" x="25" y="175" width="350" height="50"/>' +
  "</g>" +
  '<g class="pm-arm-left">' +
  '<rect class="pm-px" x="25" y="225" width="50" height="150"/>' +
  "</g>" +
  '<g class="pm-arm-right">' +
  '<rect class="pm-px" x="325" y="225" width="50" height="150"/>' +
  "</g>" +
  '<g class="pm-leg-left">' +
  '<rect class="pm-px" x="100" y="250" width="100" height="50"/>' +
  '<rect class="pm-px" x="100" y="300" width="50" height="75"/>' +
  '<rect class="pm-px" x="100" y="375" width="50" height="25"/>' +
  "</g>" +
  '<g class="pm-leg-right">' +
  '<rect class="pm-px" x="200" y="250" width="100" height="50"/>' +
  '<rect class="pm-px" x="250" y="300" width="50" height="75"/>' +
  '<rect class="pm-px" x="250" y="375" width="50" height="25"/>' +
  "</g>" +
  "</g>" +
  "</svg>";

// Sem roll nem bouncyJump: anda/pula normal, igual o clássico — só
// não tem a animação de perna alternada (pernas rígidas, ver
// ausência de regra .pm-bob escopada pra "magnetic" no CSS). A
// atração por outras instâncias e o "grudar" temporário vivem em
// pickMagneticTarget()/startMagnetStick() mais abaixo.
//
// ímã: arpejador rápido e denso (16 avos), terminando num tremolo
// de 2 notas bem próximas — a "vibração" da atração magnética — por
// cima de um baixo pulsante bem grave e constante, o motor elétrico
// por trás de tudo.
export var magnetic = {
  svg: MAGNETIC_SVG,
  feetRatio: 1,
  sound: {
    wave: "sawtooth",
    musicWave: "sawtooth",
    musicNoteDur: 0.11,
    music: {
      step: 0.08,
      lead: gridNotes([330, 392, 494, 587, 494, 392, 330, 294, 330, 294, 330, 294, 494, 587, 494, 587], 0.08, 0.75),
      bass: gridNotes([110, null, null, null, 110, null, null, null, 147, null, null, null, 110, null, null, null], 0.08, 0.9),
      loop: 16 * 0.08,
    },
    emerge: [
      { freq: 140, dur: 0.05, at: 0 },
      { freq: 280, dur: 0.05, at: 0.05 },
      { freq: 560, dur: 0.1, at: 0.1 },
    ],
    jump: { style: "sweep", from: 250, to: 700, dur: 0.07 },
    land: [
      { freq: 600, dur: 0.03, at: 0 },
      { freq: 90, dur: 0.07, at: 0.02 },
    ],
    grab: [
      { freq: 500, dur: 0.04, at: 0 },
      { freq: 300, dur: 0.04, at: 0.03 },
      { freq: 500, dur: 0.04, at: 0.06 },
    ],
    step: { min: 260, max: 320, dur: 0.02 },
  },
};
