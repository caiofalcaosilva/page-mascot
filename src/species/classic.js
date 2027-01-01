import { gridNotes } from "./grid-notes.js";

// Grade de pixels fiel a sprites-ref/classic.png (11×8), célula de 40 unidades:
// corpo arredondado (faixa dos braços na linha dos olhos, com 1 coluna
// de folga nas linhas de cima/baixo) + 2 pés separados de cada lado.
var MASCOT_SVG =
  '<svg class="pm-svg" viewBox="0 0 440 320">' +
  '<g class="pm-torso">' +
  '<rect class="pm-px" x="40" y="0" width="360" height="80"/>' +
  '<rect class="pm-px pm-arm-left" x="0" y="80" width="40" height="80"/>' +
  '<rect class="pm-px" x="40" y="80" width="360" height="80"/>' +
  '<rect class="pm-px pm-arm-right" x="400" y="80" width="40" height="80"/>' +
  '<rect class="pm-px" x="40" y="160" width="360" height="80"/>' +
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="76" y="64" width="48" height="12"/>' +
  '<rect class="pm-eyebrow pm-eyebrow-right" x="316" y="64" width="48" height="12"/>' +
  "</g>" +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="80" y="80" width="40" height="40"/>' +
  '<rect class="pm-eye" x="320" y="80" width="40" height="40"/>' +
  "</g>" +
  '<rect class="pm-mouth" x="190" y="134" width="60" height="12"/>' +
  "</g>" +
  '<g class="pm-leg-left">' +
  '<rect class="pm-px" x="40" y="240" width="40" height="80"/>' +
  '<rect class="pm-px" x="120" y="240" width="40" height="80"/>' +
  "</g>" +
  '<g class="pm-leg-right">' +
  '<rect class="pm-px" x="280" y="240" width="40" height="80"/>' +
  '<rect class="pm-px" x="360" y="240" width="40" height="80"/>' +
  "</g>" +
  "</svg>";

// cheerful, "marchinha" de parquinho: a melodia de sempre, agora
// com um baixo tipo oom-pah (tônica/dominante) por baixo pra dar
// corpo — é o tema "neutro", feliz e simples, por isso o único que
// ainda sobe e desce em arpejo puro e sem dissonância nenhuma.
export var classic = {
  svg: MASCOT_SVG,
  feetRatio: 38 / 44,
  sound: {
    wave: "square",
    musicWave: "triangle",
    musicNoteDur: 0.16,
    music: {
      step: 0.16,
      lead: gridNotes([392, 523, 659, 523, 392, 523, 659, 784, 698, 659, 523, 392, 659, 523, 392, 330], 0.16),
      bass: gridNotes([131, null, null, null, 196, null, null, null, 131, null, null, null, 196, null, null, null], 0.16),
      loop: 16 * 0.16,
    },
    emerge: [
      { freq: 220, dur: 0.09, at: 0 },
      { freq: 440, dur: 0.09, at: 0.09 },
      { freq: 660, dur: 0.14, at: 0.18 },
    ],
    jump: { style: "sweep", from: 320, to: 760, dur: 0.12 },
    land: [{ freq: 130, dur: 0.08, at: 0 }],
    grab: [
      { freq: 190, dur: 0.06, at: 0 },
      { freq: 150, dur: 0.08, at: 0.05 },
    ],
    step: { min: 100, max: 124, dur: 0.03 },
  },
};
