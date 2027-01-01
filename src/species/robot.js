import { gridNotes } from "./grid-notes.js";

// Grade de pixels fiel a sprites-ref/robot.png (16×16), célula de 25
// unidades: cabeça quadrada com moldura ("pm-robot-outline", recolorível
// como um tom mais escuro da cor principal — ver --pm-color-2 no CSS,
// não mais presa ao preto) + 2 olhos quadrados, pescoço/corpo com 2
// pinos laterais (braços, "pm-arm-left"/"pm-arm-right" — acenam junto
// com os outros bichinhos, ver .pm-waving no CSS), e 2 pés separados
// (um por perna, pra marchar com passos independentes).
var ROBOT_SVG =
  '<svg class="pm-svg" viewBox="0 0 400 400">' +
  '<g class="pm-torso">' +
  '<rect class="pm-robot-outline" x="50" y="0" width="300" height="25"/>' +
  '<rect class="pm-robot-outline" x="50" y="25" width="25" height="175"/>' +
  '<rect class="pm-robot-outline" x="325" y="25" width="25" height="175"/>' +
  '<rect class="pm-robot-outline" x="50" y="200" width="300" height="25"/>' +
  '<rect class="pm-px" x="75" y="25" width="250" height="75"/>' +
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="115" y="76" width="45" height="14"/>' +
  '<rect class="pm-eyebrow pm-eyebrow-right" x="240" y="76" width="45" height="14"/>' +
  "</g>" +
  '<rect class="pm-px" x="75" y="100" width="50" height="25"/>' +
  // Cobrem o footprint dos 2 "pm-eye" — sem isso, o contorno
  // (pm-robot-outline) aparecia como um segundo par de olhos fixo
  // assim que os de verdade se moviam (seguindo o cursor).
  '<rect class="pm-px" x="125" y="100" width="25" height="25"/>' +
  '<rect class="pm-px" x="150" y="100" width="100" height="25"/>' +
  '<rect class="pm-px" x="250" y="100" width="25" height="25"/>' +
  '<rect class="pm-px" x="275" y="100" width="50" height="25"/>' +
  '<rect class="pm-px" x="75" y="125" width="250" height="75"/>' +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="125" y="100" width="25" height="25"/>' +
  '<rect class="pm-eye" x="250" y="100" width="25" height="25"/>' +
  "</g>" +
  '<rect class="pm-mouth" x="150" y="135" width="100" height="10"/>' +
  '<rect class="pm-robot-outline" x="100" y="225" width="200" height="25"/>' +
  '<rect class="pm-robot-outline" x="100" y="250" width="200" height="100"/>' +
  // #robot-led-parado: luzinha de "status" no peito, invisível (opacity
  // 0 — ver CSS) até ficar parado por muito tempo (ver scheduleRobotLed
  // em ambient-fx.js), quando passa a piscar bem devagar.
  '<rect class="pm-robot-led" x="180" y="280" width="40" height="25"/>' +
  "</g>" +
  '<g class="pm-arm-left">' +
  '<rect class="pm-px" x="75" y="250" width="25" height="100"/>' +
  "</g>" +
  '<g class="pm-arm-right">' +
  '<rect class="pm-px" x="300" y="250" width="25" height="100"/>' +
  "</g>" +
  '<g class="pm-leg-left">' +
  '<rect class="pm-px" x="100" y="350" width="50" height="50"/>' +
  "</g>" +
  '<g class="pm-leg-right">' +
  '<rect class="pm-px" x="250" y="350" width="50" height="50"/>' +
  "</g>" +
  "</svg>";

// Passos rígidos e secos (ver robotAdvance mais abaixo): sem roll
// nem bouncyJump, continua pulando normal entre elementos distantes.
//
// robô: só 2 alturas (A4/F4 — um "lá" e um "fá", nada de escala),
// em chamada-resposta binária com o baixo — lead e baixo NUNCA
// tocam juntos, um responde no silêncio do outro, feito um tique-
// taque de relógio/sequenciador, sem nenhum "humanizar" no tempo.
// throwWeight: metálico — cai/ricocheteia como se fosse mais pesado
// (ver THROW_GRAVITY/THROW_WALL_RESTITUTION em mascot.js, que
// multiplicam por este fator): gravidade de arremesso maior e
// restituição menor (perde mais energia, ricocheteia menos) do que a
// espécie clássica (peso 1, implícito quando a espécie não define
// throwWeight).
export var robot = {
  svg: ROBOT_SVG,
  feetRatio: 1,
  throwWeight: 1.35,
  sound: {
    wave: "square",
    musicWave: "square",
    musicNoteDur: 0.1,
    music: {
      step: 0.09,
      lead: gridNotes([440, null, 440, null, 587, null, 440, null, 349, null, 349, null, 440, null, null, null], 0.09, 0.55),
      bass: gridNotes([null, 220, null, 220, null, 294, null, 220, null, 175, null, 175, null, 220, null, null], 0.09, 0.55),
      loop: 16 * 0.09,
    },
    emerge: [
      { freq: 220, dur: 0.05, at: 0 },
      { freq: 330, dur: 0.05, at: 0.05 },
      { freq: 440, dur: 0.05, at: 0.1 },
      { freq: 660, dur: 0.08, at: 0.15 },
    ],
    jump: {
      style: "blip",
      notes: [
        { freq: 300, dur: 0.04, at: 0 },
        { freq: 450, dur: 0.04, at: 0.04 },
        { freq: 600, dur: 0.04, at: 0.08 },
      ],
    },
    land: [
      { freq: 140, dur: 0.04, at: 0 },
      { freq: 100, dur: 0.05, at: 0.04 },
    ],
    grab: [
      { freq: 500, dur: 0.03, at: 0 },
      { freq: 350, dur: 0.03, at: 0.03 },
      { freq: 500, dur: 0.03, at: 0.06 },
    ],
    step: { min: 118, max: 122, dur: 0.02 },
  },
};
