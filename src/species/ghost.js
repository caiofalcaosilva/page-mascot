// Grade de pixels fiel a sprites-ref/ghost.png (10×12), célula de 40
// unidades. Duas camadas: "pm-ghost-outline" (contorno/máscara, cor
// fixa --pm-eye-color — nunca recolorível) por baixo, "pm-px" (corpo
// recolorível, --pm-color) por cima só onde a imagem mostra branco;
// onde não há "pm-px" cobrindo, o contorno escuro aparece por baixo
// (é assim que nascem os dois olhos e a franja ondulada da saia, sem
// precisar desenhar cada um como peça extra). A saia (linhas 7-11,
// barriga + franja em ziguezague) é um <g> à parte pra poder ondular
// sozinha, independente da cabeça/olhos.
var GHOST_SVG =
  '<svg class="pm-svg" viewBox="0 0 400 480">' +
  '<g class="pm-torso">' +
  '<rect class="pm-ghost-outline" x="80" y="0" width="240" height="40"/>' +
  '<rect class="pm-ghost-outline" x="40" y="40" width="320" height="40"/>' +
  '<rect class="pm-ghost-outline" x="0" y="80" width="400" height="120"/>' +
  '<rect class="pm-ghost-outline" x="40" y="200" width="360" height="80"/>' +
  '<rect class="pm-px" x="80" y="40" width="240" height="40"/>' +
  '<rect class="pm-px" x="40" y="80" width="320" height="80"/>' +
  '<rect class="pm-px" x="80" y="160" width="120" height="120"/>' +
  // Cobrem exatamente o footprint dos 2 "pm-eye" logo abaixo — sem
  // isso, o contorno escuro (pm-ghost-outline) aparecia como um
  // segundo par de olhos fixo assim que o de verdade se movia pra
  // acompanhar o cursor (ele não cobre mais o buraco que deixa).
  '<rect class="pm-px" x="200" y="160" width="40" height="120"/>' +
  '<rect class="pm-px" x="240" y="160" width="40" height="120"/>' +
  '<rect class="pm-px" x="280" y="160" width="40" height="120"/>' +
  '<rect class="pm-px" x="320" y="160" width="40" height="120"/>' +
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="195" y="142" width="50" height="14"/>' +
  '<rect class="pm-eyebrow pm-eyebrow-right" x="275" y="142" width="50" height="14"/>' +
  "</g>" +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="200" y="160" width="40" height="120"/>' +
  '<rect class="pm-eye" x="280" y="160" width="40" height="120"/>' +
  "</g>" +
  '<rect class="pm-mouth" x="235" y="250" width="50" height="18"/>' +
  // ---- #cabeça-saia-conectadas: a saia mora DENTRO de .pm-torso (não
  // mais irmã dele) de propósito — .pm-torso é "o corpo todo" pra
  // qualquer efeito de inclinação (arrasto, tontura/desmaio, ver
  // convenção no topo de mascot.js/input.js); como irmã, um
  // rotate/translateY/scale aplicado só ao torso deixava a cabeça se
  // mexer sozinha, com a saia parada fazendo só o próprio balanço
  // (pm-ghost-skirt-wave). Aninhada, o transform do torso carrega a
  // saia junto, e o balanço próprio dela continua compondo por cima,
  // sem precisar duplicar nada em cada efeito novo. A ordem de pintura
  // não muda (a saia continua sendo o último filho, por cima do resto
  // do corpo). ----
  '<g class="pm-ghost-skirt">' +
  '<rect class="pm-ghost-outline" x="40" y="280" width="360" height="160"/>' +
  '<rect class="pm-ghost-outline" x="80" y="440" width="40" height="40"/>' +
  '<rect class="pm-ghost-outline" x="160" y="440" width="40" height="40"/>' +
  '<rect class="pm-ghost-outline" x="240" y="440" width="40" height="40"/>' +
  '<rect class="pm-ghost-outline" x="320" y="440" width="40" height="40"/>' +
  '<rect class="pm-px" x="80" y="280" width="280" height="120"/>' +
  '<rect class="pm-px" x="80" y="400" width="40" height="40"/>' +
  '<rect class="pm-px" x="160" y="400" width="40" height="40"/>' +
  '<rect class="pm-px" x="240" y="400" width="40" height="40"/>' +
  '<rect class="pm-px" x="320" y="400" width="40" height="40"/>' +
  "</g>" +
  "</g>" +
  "</svg>";

// Flutua livre (ver canRollAcross/jumpArcHeight/pickFreeFloatTarget em
// mascot.js, compartilhado com ufo): nunca pousa de fato num
// elemento-alvo, então
// feetRatio aqui só importa pro único momento em que ele fica em
// cima de um ponto fixo de verdade — parado junto da âncora, bem
// antes de "ir pra casa" (ver startPipeHome). O desenho (10×12,
// mais alto que largo) preenche a caixa de cima a baixo por inteiro
// quando encaixado nela, por isso feetRatio:1, igual square/circle.
//
// fantasma: nada de grade — notas longas e esparsas, soltas no
// tempo, com um choque de segunda menor (220→233) de propósito,
// clássico efeito "mal-assombrado", sobre um zumbido grave contínuo
// (quase um acorde inteiro só de baixo, quase todo o ciclo). Sem
// passo nem pouso — flutua, nunca pisa/pousa de verdade.
export var ghost = {
  svg: GHOST_SVG,
  feetRatio: 1,
  sound: {
    wave: "sine",
    musicWave: "sine",
    musicNoteDur: 0.24,
    music: {
      lead: [
        { freq: 220, dur: 0.5, at: 0 },
        { freq: 233, dur: 0.6, at: 0.6 },
        { freq: 165, dur: 0.7, at: 1.5 },
        { freq: 196, dur: 0.6, at: 2.1 },
      ],
      bass: [{ freq: 110, dur: 2.8, at: 0 }],
      loop: 3.0,
    },
    emerge: [
      { freq: 160, dur: 0.18, at: 0 },
      { freq: 220, dur: 0.22, at: 0.16 },
    ],
    jump: { style: "sweep", from: 300, to: 500, dur: 0.25, vol: 0.1 },
    land: null,
    grab: [
      { freq: 260, dur: 0.12, at: 0 },
      { freq: 180, dur: 0.22, at: 0.1 },
    ],
    step: null,
  },
};
