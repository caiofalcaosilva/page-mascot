import { gridNotes } from "./grid-notes.js";

// Grade de pixels fiel a sprites-ref/magnetic.png (16×16), célula de 25
// unidades: cabeça, peito, 2 braços e 2 pernas bem definidos e
// separados uns dos outros por um vão (em vez da "ferradura" confusa
// da versão anterior). Cada parte é seu próprio grupo com flutuação
// independente e fora de sincronia (ver .pm-mascot.pm-species-magnetic
// no CSS) — "flutuando magneticamente umas nas outras", em vez de um
// corpo rígido só. Tudo ainda mora dentro de .pm-torso, que segue
// cuidando dos estados compartilhados (dançar, tropeçar, dormir,
// espiar, bocejar, tremer "grudado").
var MAGNETIC_SVG =
  '<svg class="pm-svg" viewBox="0 0 400 400">' +
  '<g class="pm-torso">' +
  '<g class="pm-magnet-head">' +
  '<rect class="pm-px" x="125" y="0" width="150" height="150"/>' +
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="145" y="3" width="35" height="14"/>' +
  '<rect class="pm-eyebrow pm-eyebrow-right" x="220" y="3" width="35" height="14"/>' +
  "</g>" +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="150" y="25" width="25" height="50"/>' +
  '<rect class="pm-eye" x="225" y="25" width="25" height="50"/>' +
  "</g>" +
  '<rect class="pm-mouth" x="175" y="110" width="50" height="12"/>' +
  "</g>" +
  '<g class="pm-magnet-chest">' +
  '<rect class="pm-px" x="125" y="175" width="150" height="100"/>' +
  "</g>" +
  '<g class="pm-arm-left">' +
  '<rect class="pm-px" x="50" y="175" width="50" height="175"/>' +
  "</g>" +
  '<g class="pm-arm-right">' +
  '<rect class="pm-px" x="300" y="175" width="50" height="175"/>' +
  "</g>" +
  '<g class="pm-leg-left">' +
  '<rect class="pm-px" x="125" y="300" width="50" height="100"/>' +
  "</g>" +
  '<g class="pm-leg-right">' +
  '<rect class="pm-px" x="225" y="300" width="50" height="100"/>' +
  "</g>" +
  "</g>" +
  "</svg>";

// Sem roll nem bouncyJump: anda/pula normal, igual o clássico. As
// pernas alternam com passo pendular "humano desengonçado" (giro no
// quadril, keyframes assimétricos) em vez da flutuação magnética das
// outras partes — são a única parte apoiada no chão, ver CSS
// (pm-magnet-walk-leg-left/right) pra detalhes. A atração por outras
// instâncias e o "grudar" temporário vivem em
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
