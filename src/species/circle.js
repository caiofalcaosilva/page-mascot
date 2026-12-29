import { gridNotes } from "./grid-notes.js";

// O disco gira numa camada própria (.pm-circle-spin), separada dos
// olhos (.pm-eyes) — assim o corpo roda sem fim enquanto os olhos
// ficam sempre retos pro observador, sem precisar de contra-rotação:
// eles simplesmente não herdam o transform do disco.
var CIRCLE_SVG =
  '<svg class="pm-svg" viewBox="0 0 400 400">' +
  '<g class="pm-torso">' +
  '<g class="pm-circle-spin">' +
  '<rect class="pm-px" x="100" y="0" width="200" height="25"/>' +
  '<rect class="pm-px" x="50" y="25" width="300" height="25"/>' +
  '<rect class="pm-px" x="25" y="50" width="350" height="50"/>' +
  '<rect class="pm-px" x="0" y="100" width="400" height="200"/>' +
  '<rect class="pm-px" x="25" y="300" width="350" height="50"/>' +
  '<rect class="pm-px" x="50" y="350" width="300" height="25"/>' +
  '<rect class="pm-px" x="100" y="375" width="200" height="25"/>' +
  "</g>" +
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

// bouncyJump: true — o pulo pelo ar (lacunas grandes demais pra
// rolar) vira um quique de bola, com 3 saltos de altura decrescente
// em vez do arco único e suave (ver jumpArcHeight() mais abaixo).
//
// bolinha saltitante: melodia pentatônica em grupos de 3 (efeito
// "skip", como pular corda), com uma pausa respirando bem lá em
// cima — o pico da "subida do quique" — antes de cascatear de
// volta. Baixo é só um toque curto a cada ciclo (o impacto do
// quique no chão), não toca o tempo todo.
// throwWeight: bolinha leve — gravidade de arremesso um pouco menor
// (ver THROW_GRAVITY em mascot.js).
export var circle = {
  svg: CIRCLE_SVG,
  feetRatio: 1,
  roll: true,
  bouncyJump: true,
  throwWeight: 0.85,
  sound: {
    wave: "triangle",
    musicWave: "triangle",
    musicNoteDur: 0.13,
    music: {
      step: 0.1,
      lead: gridNotes(
        [262, 294, 330, 392, 330, 294, 262, 294, 330, 440, 392, 330, 523, null, null, 392, 330, 262],
        0.1,
        0.78
      ),
      bass: gridNotes(
        [196, null, null, null, null, null, 196, null, null, null, null, null, 196, null, null, null, null, null],
        0.1,
        0.6
      ),
      loop: 18 * 0.1,
    },
    emerge: [
      { freq: 262, dur: 0.07, at: 0 },
      { freq: 330, dur: 0.07, at: 0.07 },
      { freq: 392, dur: 0.07, at: 0.14 },
      { freq: 523, dur: 0.12, at: 0.21 },
    ],
    jump: { style: "sweep", from: 400, to: 900, dur: 0.1 },
    land: [
      { freq: 300, dur: 0.05, at: 0 },
      { freq: 420, dur: 0.05, at: 0.05 },
    ],
    grab: [
      { freq: 440, dur: 0.05, at: 0 },
      { freq: 660, dur: 0.06, at: 0.05 },
    ],
    step: { min: 180, max: 220, dur: 0.025 },
  },
};
