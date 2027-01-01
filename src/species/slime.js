// Grade de pixels fiel a sprites-ref/slime.png (16×16), célula de 25
// unidades: blob gelatinoso, mais estreito no topo e com a "barriga"
// larga embaixo. Os 2 olhos verticais e a bocarra já vêm marcados na
// própria imagem de referência (branco sobre preto) — não inventados,
// ao contrário do baby-dino/magnetic. O contorno da geleia fica
// isolado em "pm-slime-body" (igual o circle faz com pm-circle-spin):
// só esse grupo recebe o esticão do jeito de andar tipo lagarta (ver
// slimeAdvance em species-movement.js) — olhos/sobrancelhas/boca
// ficam de fora, sempre do mesmo tamanho, só a posição seguindo o
// mouse como em qualquer outra espécie.
var SLIME_SVG =
  '<svg class="pm-svg" viewBox="0 0 400 400">' +
  '<g class="pm-torso">' +
  '<g class="pm-slime-body">' +
  '<rect class="pm-px" x="125" y="75" width="150" height="25"/>' +
  '<rect class="pm-px" x="75" y="100" width="250" height="25"/>' +
  '<rect class="pm-px" x="50" y="125" width="300" height="25"/>' +
  '<rect class="pm-px" x="25" y="150" width="350" height="25"/>' +
  '<rect class="pm-px" x="25" y="175" width="350" height="25"/>' +
  '<rect class="pm-px" x="25" y="200" width="350" height="25"/>' +
  '<rect class="pm-px" x="0" y="225" width="400" height="25"/>' +
  '<rect class="pm-px" x="0" y="250" width="400" height="25"/>' +
  '<rect class="pm-px" x="0" y="275" width="400" height="25"/>' +
  '<rect class="pm-px" x="0" y="300" width="400" height="25"/>' +
  '<rect class="pm-px" x="0" y="325" width="400" height="25"/>' +
  '<rect class="pm-px" x="25" y="350" width="350" height="25"/>' +
  '<rect class="pm-px" x="50" y="375" width="300" height="25"/>' +
  "</g>" +
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="215" y="150" width="45" height="12"/>' +
  '<rect class="pm-eyebrow pm-eyebrow-right" x="290" y="150" width="45" height="12"/>' +
  "</g>" +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="225" y="175" width="25" height="75"/>' +
  '<rect class="pm-eye" x="300" y="175" width="25" height="75"/>' +
  "</g>" +
  '<rect class="pm-mouth" x="250" y="300" width="50" height="25"/>' +
  "</g>" +
  "</svg>";

// roll: true — escorrega/estica sobre lacunas pequenas no mesmo nível
// em vez do arco aéreo comum (ver canRollAcross em species-movement.js),
// igual square/circle. feetRatio: 1 — igual square/circle/robot, sem
// pernas destacadas, ocupa a caixa quase inteira.
//
// geleia: linha bem lenta e "escorregadia", em portamento de glissando
// contínuo (poucas notas, cada uma deslizando até a próxima em vez de
// saltar — bem diferente do staccato seco das outras espécies), com
// um baixo quase estático por baixo, só pulsando bem de leve. Nada de
// percussivo: tudo soa mole, nunca duro.
// throwWeight: corpo mole e oco — gravidade de arremesso um pouco
// menor (ver THROW_GRAVITY em mascot.js), mesma faixa do square/circle.
export var slime = {
  svg: SLIME_SVG,
  feetRatio: 1,
  roll: true,
  throwWeight: 0.85,
  sound: {
    wave: "sine",
    musicWave: "sine",
    musicNoteDur: 0.4,
    music: {
      lead: [
        { freq: 220, dur: 0.9, at: 0 },
        { freq: 247, dur: 0.7, at: 0.9 },
        { freq: 196, dur: 1.0, at: 1.6 },
        { freq: 165, dur: 0.9, at: 2.6 },
      ],
      bass: [
        { freq: 110, dur: 1.7, at: 0 },
        { freq: 98, dur: 1.8, at: 1.7 },
      ],
      loop: 3.5,
    },
    emerge: [
      { freq: 160, dur: 0.18, at: 0 },
      { freq: 220, dur: 0.22, at: 0.1 },
    ],
    jump: { style: "sweep", from: 180, to: 320, dur: 0.16 },
    land: [{ freq: 140, dur: 0.14, at: 0 }],
    grab: [
      { freq: 180, dur: 0.1, at: 0 },
      { freq: 140, dur: 0.12, at: 0.08 },
    ],
    step: { min: 80, max: 100, dur: 0.1 },
  },
};
