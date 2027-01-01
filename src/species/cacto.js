import { gridNotes } from "./grid-notes.js";

// Grade de pixels fiel a sprites-ref/cacto.png (16×16), célula de 25
// unidades: tronco central (cols5-10) ocupando a altura inteira, braço
// direito mais alto e fino (rows3-9) e braço esquerdo mais baixo e
// largo (rows6-13) — um saguaro assimétrico clássico. A arte não marca
// nenhum olho/boca (só um tom), por isso o rosto é inventado, no meio
// do tronco (ver #cacto-rosto). O tronco+braços moram isolados em
// pm-cacto-body (igual pm-slime-body faz pro slime): só esse grupo
// recebe o esticão do "pulinho enraizado" (ver cactoAdvance em
// species-movement.js) — olhos/sobrancelhas/boca ficam de fora, sempre
// no lugar certo. Os braços reaproveitam as classes genéricas
// pm-arm-left/pm-arm-right (mesmas que o magnetic usa) — herdam de
// graça o aceno genérico (pm-waving) e a pausa em pose/descanso; só a
// flutuação própria de cada espécie é que muda (ver pm-cacto-sway-arm-*
// no CSS).
var CACTO_SVG =
  '<svg class="pm-svg" viewBox="0 0 400 400">' +
  '<g class="pm-torso">' +
  '<g class="pm-cacto-body">' +
  '<rect class="pm-px" x="125" y="0" width="150" height="400"/>' +
  '<g class="pm-arm-right">' +
  '<rect class="pm-px" x="300" y="75" width="50" height="25"/>' +
  '<rect class="pm-px" x="275" y="100" width="100" height="50"/>' +
  '<rect class="pm-px" x="275" y="150" width="125" height="75"/>' +
  '<rect class="pm-px" x="275" y="225" width="100" height="25"/>' +
  "</g>" +
  '<g class="pm-arm-left">' +
  '<rect class="pm-px" x="25" y="150" width="50" height="25"/>' +
  '<rect class="pm-px" x="0" y="175" width="100" height="75"/>' +
  '<rect class="pm-px" x="0" y="250" width="125" height="75"/>' +
  '<rect class="pm-px" x="25" y="325" width="100" height="25"/>' +
  "</g>" +
  "</g>" +
  // #cacto-rosto: sem marcação na arte original — posicionado no meio
  // do tronco (centro de x125-275), por cima do grupo pm-cacto-body
  // (desenhado antes), então nunca fica escondido atrás dele.
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="150" y="165" width="35" height="12"/>' +
  '<rect class="pm-eyebrow pm-eyebrow-right" x="215" y="165" width="35" height="12"/>' +
  "</g>" +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="155" y="185" width="25" height="50"/>' +
  '<rect class="pm-eye" x="220" y="185" width="25" height="50"/>' +
  "</g>" +
  '<rect class="pm-mouth" x="175" y="250" width="50" height="14"/>' +
  "</g>" +
  "</svg>";

// Sem roll: lacunas grandes usam o arco aéreo comum (ver pergunta
// feita ao usuário — "arco único, igual o clássico"), só a caminhada
// normal (cactoAdvance) é que tem o "pulinho enraizado" próprio.
//
// throwWeight: tronco denso e carnudo — cai um pouco mais rápido que a
// média (mais pesado que o normal, mas nada metálico feito o robô).
//
// cacto: xilofone seco e espaçado, bem desértico — poucas notas,
// grandes silêncios entre elas (onda triangular, percussiva), por
// cima de um zumbido gravíssimo e constante (vento no deserto).
export var cacto = {
  svg: CACTO_SVG,
  feetRatio: 1,
  throwWeight: 1.1,
  sound: {
    wave: "triangle",
    musicWave: "triangle",
    musicNoteDur: 0.22,
    music: {
      step: 0.3,
      lead: gridNotes([294, null, null, null, 349, null, null, 262, null, null, 392, null, null, null, 330, null], 0.3, 0.55),
      bass: gridNotes([98, null, null, null, null, null, null, null, 98, null, null, null, null, null, null, null], 0.3, 0.8),
      loop: 16 * 0.3,
    },
    emerge: [
      { freq: 262, dur: 0.1, at: 0 },
      { freq: 392, dur: 0.14, at: 0.1 },
    ],
    jump: { style: "sweep", from: 200, to: 320, dur: 0.1 },
    land: [{ freq: 160, dur: 0.1, at: 0 }],
    grab: [
      { freq: 300, dur: 0.06, at: 0 },
      { freq: 220, dur: 0.08, at: 0.05 },
    ],
    step: { min: 150, max: 180, dur: 0.05 },
  },
};
