// Grade de pixels fiel a sprites-ref/baby-dino.png (16×16), célula de 25
// unidades: filhote de dino de perfil, olhando pra direita. Cabeça com
// 1 olho (o "buraco" da imagem vira um pm-eye de verdade, igual nas
// outras espécies), corpo arredondado, cauda fina à parte ("pm-tail",
// balança sozinha com atraso — ver babyDinoTailUpdate() mais abaixo)
// e 2 pernas separadas (pulinho ao andar, ver CSS pm-dino-bounce).
var BABY_DINO_SVG =
  '<svg class="pm-svg" viewBox="0 0 400 400">' +
  '<g class="pm-tail">' +
  '<rect class="pm-px" x="0" y="100" width="25" height="25"/>' +
  '<rect class="pm-px" x="0" y="125" width="25" height="25"/>' +
  '<rect class="pm-px" x="0" y="150" width="50" height="25"/>' +
  '<rect class="pm-px" x="0" y="175" width="75" height="25"/>' +
  "</g>" +
  '<g class="pm-torso">' +
  '<rect class="pm-px" x="175" y="0" width="200" height="25"/>' +
  '<rect class="pm-px" x="150" y="25" width="50" height="25"/>' +
  '<rect class="pm-px" x="225" y="25" width="175" height="25"/>' +
  '<rect class="pm-px" x="150" y="50" width="250" height="25"/>' +
  '<rect class="pm-px" x="150" y="75" width="250" height="25"/>' +
  '<rect class="pm-px" x="150" y="100" width="150" height="25"/>' +
  // Boca: cavidade aberta (linha4/col12-14, x300-375,y100-125) já é um
  // vazio natural da própria imagem de referência — não precisa de
  // nenhum elemento, só não preencher esse trecho. A base do maxilar
  // (linha5/col7-10, até x275) fica fixa, parte do corpo normal — o
  // próprio maxilar (linha5/col11-14) é desenhado mais abaixo, dentro
  // de "pm-dino-jaw", sem nenhuma cópia fixa duplicada por baixo dele:
  '<rect class="pm-px" x="175" y="125" width="100" height="25"/>' +
  '<rect class="pm-px" x="150" y="150" width="125" height="25"/>' +
  '<rect class="pm-px" x="125" y="175" width="150" height="25"/>' +
  '<rect class="pm-px" x="0" y="200" width="325" height="25"/>' +
  '<rect class="pm-px" x="0" y="225" width="275" height="25"/>' +
  '<rect class="pm-px" x="300" y="225" width="25" height="25"/>' +
  '<rect class="pm-px" x="25" y="250" width="250" height="25"/>' +
  '<rect class="pm-px" x="50" y="275" width="225" height="25"/>' +
  '<rect class="pm-px" x="75" y="300" width="175" height="25"/>' +
  '<rect class="pm-px" x="100" y="325" width="150" height="25"/>' +
  // Cobre o footprint do "pm-eye" — sem isso, o espaço ficava
  // transparente assim que o olho de verdade se movia (rastreando o
  // cursor ou no chilro), abrindo um buraco.
  '<rect class="pm-px" x="200" y="25" width="25" height="25"/>' +
  // Linha9/col11 (275,225) fica vazia de propósito — é o recorte do
  // bracinho curto (tipo T-rex) na própria imagem de referência, não
  // um buraco pra cobrir.
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="188" y="5" width="48" height="12"/>' +
  "</g>" +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="200" y="25" width="25" height="25"/>' +
  "</g>" +
  // Maxilar articulado: ponte levadiça. O pivô (transform-origin, no
  // CSS) fica no canto inferior-esquerdo deste retângulo (x=275,y=150
  // — exatamente onde a col10 fixa termina) — então ele gira a partir
  // dali, e a ponta (col14) é quem mais sobe/desce.
  '<g class="pm-dino-jaw">' +
  '<rect class="pm-px" x="275" y="125" width="100" height="25"/>' +
  "</g>" +
  "</g>" +
  '<g class="pm-leg-left">' +
  '<rect class="pm-px" x="100" y="350" width="25" height="25"/>' +
  '<rect class="pm-px" x="100" y="375" width="50" height="25"/>' +
  "</g>" +
  '<g class="pm-leg-right">' +
  '<rect class="pm-px" x="200" y="350" width="25" height="25"/>' +
  '<rect class="pm-px" x="200" y="375" width="50" height="25"/>' +
  "</g>" +
  "</svg>";

// hoppyJump: true — pulos entre elementos viram 3 pulinhos pequenos
// e de altura igual (não decrescente, diferente do bouncyJump do
// circle — ver jumpArcHeight() mais abaixo), reforçando o lado
// "filhote saltitante". Sem roll: sempre pula/saltita, nunca rola.
//
// filhote: melodia pentatônica em "pergunta e resposta" (uma frase
// curta, ecoada mais aguda), com um swing tipo long-short em vez de
// passo reto, e um floreio final rapidinho subindo — a mesma ideia
// do chilro/rugido (sfxChirp), só que como assinatura musical. Baixo
// bem esparso, só um toque por frase — é um filhote, não precisa de
// peso nenhum.
// throwWeight: filhote leve — gravidade de arremesso um pouco menor
// (ver THROW_GRAVITY em mascot.js).
export var babyDino = {
  svg: BABY_DINO_SVG,
  feetRatio: 1,
  hoppyJump: true,
  throwWeight: 0.9,
  sound: {
    wave: "triangle",
    musicWave: "triangle",
    musicNoteDur: 0.15,
    music: {
      lead: [
        { freq: 392, dur: 0.12, at: 0 },
        { freq: 440, dur: 0.08, at: 0.15 },
        { freq: 494, dur: 0.12, at: 0.26 },
        { freq: 392, dur: 0.08, at: 0.41 },
        { freq: 494, dur: 0.12, at: 0.58 },
        { freq: 587, dur: 0.08, at: 0.73 },
        { freq: 659, dur: 0.14, at: 0.84 },
        { freq: 587, dur: 0.08, at: 1.02 },
        { freq: 440, dur: 0.05, at: 1.2 },
        { freq: 659, dur: 0.1, at: 1.26 },
      ],
      bass: [
        { freq: 196, dur: 0.15, at: 0 },
        { freq: 262, dur: 0.15, at: 0.58 },
      ],
      loop: 2.0,
    },
    emerge: [
      { freq: 300, dur: 0.06, at: 0 },
      { freq: 440, dur: 0.06, at: 0.06 },
      { freq: 600, dur: 0.1, at: 0.12 },
    ],
    jump: { style: "sweep", from: 380, to: 820, dur: 0.1 },
    land: [{ freq: 260, dur: 0.05, at: 0 }],
    grab: [
      { freq: 600, dur: 0.05, at: 0 },
      { freq: 750, dur: 0.06, at: 0.05 },
    ],
    step: { min: 140, max: 170, dur: 0.03 },
  },
};
