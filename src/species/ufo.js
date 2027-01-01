import { gridNotes } from "./grid-notes.js";

// Grade de pixels fiel a sprites-ref/ufo.png (16×16), célula de 25
// unidades: domo (linhas 3-7) + casco largo (linhas 8-9) + franja de
// luzes alternadas na borda (linha 10) + fundo fechando por baixo
// (linha 11). Corpo inteiro (domo+casco+franja) é só pm-px (recolorível
// via --pm-color, igual square/circle/cacto) — a distinção
// branco/preto do PNG original não é preservada de propósito, pra
// seguir o mesmo padrão das outras espécies de um só tom. Como nenhuma
// linha tem face marcada, o rosto (olhos/sobrancelhas/boca) é
// inventado dentro do domo (ver pergunta #rosto), igual baby-dino/
// magnetic/cacto. As 5 luzes da franja (linha 10) viram rects à parte
// (pm-ufo-light-1..5, cada uma com seu próprio atraso de animação) pra
// piscarem em rodízio contínuo, tipo "chasing lights" de pista de
// pouso (ver pm-ufo-light-blink no CSS) — nunca mexe na posição/
// locomoção, só brilho.
var UFO_SVG =
  '<svg class="pm-svg" viewBox="0 0 400 400">' +
  '<g class="pm-torso">' +
  '<rect class="pm-px" x="150" y="75" width="100" height="25"/>' +
  '<rect class="pm-px" x="100" y="100" width="200" height="25"/>' +
  '<rect class="pm-px" x="75" y="125" width="250" height="25"/>' +
  '<rect class="pm-px" x="75" y="150" width="250" height="25"/>' +
  '<rect class="pm-px" x="25" y="175" width="350" height="25"/>' +
  '<rect class="pm-px" x="0" y="200" width="400" height="25"/>' +
  '<rect class="pm-px" x="0" y="225" width="400" height="25"/>' +
  '<g class="pm-ufo-rim">' +
  '<rect class="pm-px" x="25" y="250" width="50" height="25"/>' +
  '<rect class="pm-ufo-light pm-ufo-light-1" x="75" y="250" width="25" height="25"/>' +
  '<rect class="pm-px" x="100" y="250" width="25" height="25"/>' +
  '<rect class="pm-ufo-light pm-ufo-light-2" x="125" y="250" width="25" height="25"/>' +
  '<rect class="pm-px" x="150" y="250" width="25" height="25"/>' +
  '<rect class="pm-ufo-light pm-ufo-light-3" x="175" y="250" width="50" height="25"/>' +
  '<rect class="pm-px" x="225" y="250" width="25" height="25"/>' +
  '<rect class="pm-ufo-light pm-ufo-light-4" x="250" y="250" width="25" height="25"/>' +
  '<rect class="pm-px" x="275" y="250" width="25" height="25"/>' +
  '<rect class="pm-ufo-light pm-ufo-light-5" x="300" y="250" width="25" height="25"/>' +
  '<rect class="pm-px" x="325" y="250" width="50" height="25"/>' +
  "</g>" +
  '<rect class="pm-px" x="75" y="275" width="250" height="25"/>' +
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="140" y="135" width="35" height="10"/>' +
  '<rect class="pm-eyebrow pm-eyebrow-right" x="225" y="135" width="35" height="10"/>' +
  "</g>" +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="145" y="150" width="25" height="35"/>' +
  '<rect class="pm-eye" x="230" y="150" width="25" height="35"/>' +
  "</g>" +
  '<rect class="pm-mouth" x="180" y="190" width="40" height="12"/>' +
  "</g>" +
  "</svg>";

// Flutua livre, igual o ghost (ver canRollAcross/jumpArcHeight/
// pickFreeFloatTarget/floatAdvance em mascot.js e species-movement.js,
// compartilhados entre as duas espécies): nunca pousa de fato num
// elemento-alvo, nunca toca o chão, nunca desmaia de verdade. Sem
// throwWeight de propósito (mesma razão do ghost — a física de
// arremesso dele ignora THROW_GRAVITY por completo). feetRatio:1
// porque o viewBox preenche a caixa inteira, sem letterboxing.
//
// ufo: zumbido grave contínuo de fundo (como um motor/campo de força)
// com bipes curtos e agudos por cima, em staccato — bem "rádio
// alienígena", nada de melodia humana reconhecível.
export var ufo = {
  svg: UFO_SVG,
  feetRatio: 1,
  sound: {
    wave: "square",
    musicWave: "square",
    musicNoteDur: 0.08,
    music: {
      step: 0.2,
      lead: gridNotes([990, null, null, 660, null, null, null, 880, null, 740, null, null, null, null, 990, null], 0.2, 0.5),
      bass: [{ freq: 55, dur: 3.2, at: 0 }],
      loop: 16 * 0.2,
    },
    emerge: [
      { freq: 440, dur: 0.06, at: 0 },
      { freq: 880, dur: 0.08, at: 0.07 },
    ],
    jump: { style: "sweep", from: 500, to: 900, dur: 0.15, vol: 0.09 },
    land: null,
    grab: [
      { freq: 760, dur: 0.05, at: 0 },
      { freq: 520, dur: 0.1, at: 0.05 },
    ],
    step: null,
  },
};
