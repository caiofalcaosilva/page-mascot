import { gridNotes } from "./grid-notes.js";

var SQUARE_SVG =
  '<svg class="pm-svg" viewBox="0 0 400 400">' +
  '<g class="pm-torso">' +
  '<rect class="pm-px" x="0" y="0" width="400" height="400"/>' +
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="90" y="100" width="70" height="15"/>' +
  '<rect class="pm-eyebrow pm-eyebrow-right" x="240" y="100" width="70" height="15"/>' +
  "</g>" +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="100" y="125" width="50" height="100"/>' +
  '<rect class="pm-eye" x="250" y="125" width="50" height="100"/>' +
  "</g>" +
  '<rect class="pm-mouth" x="175" y="260" width="50" height="12"/>' +
  "</g>" +
  "</svg>";

// roll: true — ao trocar de elemento numa lacuna pequena e no mesmo
// nível, ele rola/tomba até lá em vez de fazer o arco aéreo comum
// (ver canRollAcross() mais abaixo).
//
// blocões: ostinato sincopado em tom menor, com pausas marcando a
// parada-tombo-parada de verdade do jeito de andar dele — nunca é
// "nota, nota, nota" direto, sempre tem um respiro seco no meio. O
// baixo soca junto do lead nos mesmos tempos fortes, uma oitava
// abaixo, pra dar peso de bloco pesado.
// throwWeight: bloco oco, mais leve que o robô metálico — gravidade
// de arremesso um pouco menor (ver THROW_GRAVITY em mascot.js).
export var square = {
  svg: SQUARE_SVG,
  feetRatio: 1,
  roll: true,
  throwWeight: 0.85,
  sound: {
    wave: "square",
    musicWave: "square",
    musicNoteDur: 0.14,
    music: {
      step: 0.15,
      lead: gridNotes([196, null, 233, null, 196, null, 349, null, 294, null, 233, null, 196, null, null, null], 0.15, 0.9),
      bass: gridNotes([98, null, null, null, 98, null, 131, null, 98, null, null, null, 98, null, null, null], 0.15, 0.9),
      loop: 16 * 0.15,
    },
    emerge: [
      { freq: 147, dur: 0.08, at: 0 },
      { freq: 196, dur: 0.08, at: 0.08 },
      { freq: 294, dur: 0.14, at: 0.16 },
    ],
    jump: { style: "sweep", from: 200, to: 480, dur: 0.09 },
    land: [{ freq: 80, dur: 0.1, at: 0 }],
    grab: [
      { freq: 160, dur: 0.07, at: 0 },
      { freq: 120, dur: 0.09, at: 0.06 },
    ],
    step: { min: 70, max: 94, dur: 0.035 },
  },
};
