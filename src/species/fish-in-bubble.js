import { gridNotes } from "./grid-notes.js";

// Grade de pixels fiel a sprites-ref/fish-in-bubble.png (16×16), célula de
// 25 unidades: uma bolha d'água circular (anel escuro + água azul,
// linhas 0-15) com um peixinho de perfil boiando lá dentro (silhueta
// escura sólida, cabeça pra esquerda — só 1 olho marcado na arte,
// branco, linhas 6-7/col4 — igual baby-dino, perfil só tem 1 olho de
// verdade). O peixe é recortado em 2 grupos por coluna (nunca por cor
// — nas linhas mais largas o corpo e a cauda são pixels contínuos no
// PNG original, sem nenhuma lacuna real separando as partes, igual o
// maxilar do baby-dino): "pm-fish-body" (cabeça+corpo, colunas 0-9) e
// "pm-fish-tail" (nadadeira traseira, colunas 10-15) — o pivô da cauda
// fica exatamente na borda entre os dois (col9/10), pra ela balançar
// como uma dobradiça de verdade (ver pm-fish-tail-wag no CSS). Bolha
// (anel+água, pm-px/pm-bubble-outline) é sempre azul, fixa — nunca
// controlada por --pm-color; é o peixe (pm-fish-px) que usa a cor
// escolhida, igual o corpo de qualquer outra espécie (ver as regras
// de maior especificidade em page-mascot.css) — assim a identidade
// visual da bolha nunca muda, e é o bicho lá dentro que se recolore.
// Boca inventada (a arte não marca nenhuma, só o olho).
var FISH_BUBBLE_SVG =
  '<svg class="pm-svg" viewBox="0 0 400 400">' +
  '<g class="pm-torso">' +
  '<rect class="pm-bubble-outline" x="125" y="0" width="150" height="25"/>' +
  '<rect class="pm-bubble-outline" x="75" y="25" width="50" height="25"/>' +
  '<rect class="pm-bubble-outline" x="275" y="25" width="50" height="25"/>' +
  '<rect class="pm-bubble-outline" x="50" y="50" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="325" y="50" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="25" y="75" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="350" y="75" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="25" y="100" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="350" y="100" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="0" y="125" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="375" y="125" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="0" y="150" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="375" y="150" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="0" y="175" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="375" y="175" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="0" y="200" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="375" y="200" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="0" y="225" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="375" y="225" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="0" y="250" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="375" y="250" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="25" y="275" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="350" y="275" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="25" y="300" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="350" y="300" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="50" y="325" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="325" y="325" width="25" height="25"/>' +
  '<rect class="pm-bubble-outline" x="75" y="350" width="50" height="25"/>' +
  '<rect class="pm-bubble-outline" x="275" y="350" width="50" height="25"/>' +
  '<rect class="pm-bubble-outline" x="125" y="375" width="150" height="25"/>' +
  '<rect class="pm-px" x="125" y="25" width="150" height="25"/>' +
  '<rect class="pm-px" x="75" y="50" width="100" height="25"/>' +
  '<rect class="pm-px" x="200" y="50" width="125" height="25"/>' +
  '<rect class="pm-px" x="50" y="75" width="100" height="25"/>' +
  '<rect class="pm-px" x="200" y="75" width="150" height="25"/>' +
  '<rect class="pm-px" x="50" y="100" width="50" height="25"/>' +
  '<rect class="pm-px" x="225" y="100" width="75" height="25"/>' +
  '<rect class="pm-px" x="325" y="100" width="25" height="25"/>' +
  '<rect class="pm-px" x="25" y="125" width="50" height="25"/>' +
  '<rect class="pm-px" x="250" y="125" width="25" height="25"/>' +
  '<rect class="pm-px" x="350" y="125" width="25" height="25"/>' +
  '<rect class="pm-px" x="25" y="150" width="25" height="25"/>' +
  // #peixe-sem-buraco: a coluna 4 (x=100), linhas 6-7 (y=150-200) não
  // tinha NENHUM rect — nem água nem peixe — só o próprio ".pm-eye"
  // (que mora dentro do grupo ".pm-fish", junto com o corpo) cobria
  // esse espaço. Como ".pm-fish" balança de um lado a outro sozinho
  // (ver pm-fish-swim no CSS), o olho se afastava dali e expunha um
  // buraco de verdade (fundo transparente da página, não água) bem no
  // formato do soquete do olho — agora a água cobre o espaço inteiro
  // por baixo, sempre, não importa pra onde o peixe nade.
  '<rect class="pm-px" x="100" y="150" width="25" height="25"/>' +
  '<rect class="pm-px" x="350" y="150" width="25" height="25"/>' +
  '<rect class="pm-px" x="25" y="175" width="25" height="25"/>' +
  '<rect class="pm-px" x="100" y="175" width="25" height="25"/>' +
  '<rect class="pm-px" x="325" y="175" width="50" height="25"/>' +
  '<rect class="pm-px" x="25" y="200" width="25" height="25"/>' +
  '<rect class="pm-px" x="350" y="200" width="25" height="25"/>' +
  '<rect class="pm-px" x="25" y="225" width="50" height="25"/>' +
  '<rect class="pm-px" x="250" y="225" width="25" height="25"/>' +
  '<rect class="pm-px" x="350" y="225" width="25" height="25"/>' +
  '<rect class="pm-px" x="25" y="250" width="75" height="25"/>' +
  '<rect class="pm-px" x="225" y="250" width="75" height="25"/>' +
  '<rect class="pm-px" x="325" y="250" width="50" height="25"/>' +
  '<rect class="pm-px" x="50" y="275" width="100" height="25"/>' +
  '<rect class="pm-px" x="175" y="275" width="175" height="25"/>' +
  '<rect class="pm-px" x="50" y="300" width="100" height="25"/>' +
  '<rect class="pm-px" x="200" y="300" width="150" height="25"/>' +
  '<rect class="pm-px" x="75" y="325" width="250" height="25"/>' +
  '<rect class="pm-px" x="125" y="350" width="150" height="25"/>' +
  // #peixe-sem-buraco-2: a água acima só preenchia as células que o
  // PNG original deixava livres (onde não tinha peixe desenhado) —
  // embaixo de todo o resto do CORPO/CAUDA do peixe (não só o olho,
  // ver o outro #peixe-sem-buraco logo acima) nunca existiu rect de
  // água nenhum, só o ".pm-fish-px" do peixe mesmo. Isso era
  // invisível com o peixe parado (o peixe cobre o próprio buraco),
  // mas ".pm-fish" balança de um lado a outro sozinho (pm-fish-swim) —
  // ao se afastar, expunha uma "cópia vazia" de boa parte da própria
  // silhueta (fundo transparente da página em vez de água). Os rects
  // abaixo preenchem o resto do interior da bolha com água de
  // verdade, por baixo do peixe inteiro, pra sempre ter algo sólido lá
  // não importa pra onde ele nade.
  '<rect class="pm-px" x="175" y="50" width="25" height="25"/>' +
  '<rect class="pm-px" x="150" y="75" width="50" height="25"/>' +
  '<rect class="pm-px" x="100" y="100" width="125" height="25"/>' +
  '<rect class="pm-px" x="300" y="100" width="25" height="25"/>' +
  '<rect class="pm-px" x="75" y="125" width="175" height="25"/>' +
  '<rect class="pm-px" x="275" y="125" width="75" height="25"/>' +
  '<rect class="pm-px" x="50" y="150" width="50" height="25"/>' +
  '<rect class="pm-px" x="125" y="150" width="225" height="25"/>' +
  '<rect class="pm-px" x="50" y="175" width="50" height="25"/>' +
  '<rect class="pm-px" x="125" y="175" width="200" height="25"/>' +
  '<rect class="pm-px" x="50" y="200" width="300" height="25"/>' +
  '<rect class="pm-px" x="75" y="225" width="175" height="25"/>' +
  '<rect class="pm-px" x="275" y="225" width="75" height="25"/>' +
  '<rect class="pm-px" x="100" y="250" width="125" height="25"/>' +
  '<rect class="pm-px" x="300" y="250" width="25" height="25"/>' +
  '<rect class="pm-px" x="150" y="275" width="25" height="25"/>' +
  '<rect class="pm-px" x="150" y="300" width="50" height="25"/>' +
  '<g class="pm-fish">' +
  '<g class="pm-fish-body">' +
  '<rect class="pm-fish-px" x="175" y="50" width="25" height="25"/>' +
  '<rect class="pm-fish-px" x="150" y="75" width="50" height="25"/>' +
  '<rect class="pm-fish-px" x="100" y="100" width="125" height="25"/>' +
  '<rect class="pm-fish-px" x="75" y="125" width="175" height="25"/>' +
  // #olho-nao-e-mais-buraco: antes faltava o pedaço x=100-125 aqui
  // (col4) de propósito — virava o "soquete" onde só o .pm-eye (que
  // se move sozinho seguindo o mouse, ver onEyeTrackMouseMove em
  // idle.js) aparecia. Como o olho se move e esse buraco ficava
  // sempre fixo no mesmo lugar, o olho "andava" mas o buraco não o
  // acompanhava — descolava completamente assim que o olho saísse
  // dali. Preenchendo o corpo por completo aqui (sem buraco nenhum),
  // o olho (agora de cor própria, diferente da do corpo) simplesmente
  // pinta por cima de onde quer que esteja, sem precisar de nenhum
  // soquete fixo.
  '<rect class="pm-fish-px" x="50" y="150" width="75" height="25"/>' +
  '<rect class="pm-fish-px" x="125" y="150" width="125" height="25"/>' +
  '<rect class="pm-fish-px" x="50" y="175" width="75" height="25"/>' +
  '<rect class="pm-fish-px" x="125" y="175" width="125" height="25"/>' +
  '<rect class="pm-fish-px" x="50" y="200" width="200" height="25"/>' +
  '<rect class="pm-fish-px" x="75" y="225" width="175" height="25"/>' +
  '<rect class="pm-fish-px" x="100" y="250" width="125" height="25"/>' +
  '<rect class="pm-fish-px" x="150" y="275" width="25" height="25"/>' +
  '<rect class="pm-fish-px" x="150" y="300" width="50" height="25"/>' +
  "</g>" +
  '<g class="pm-fish-tail">' +
  '<rect class="pm-fish-px" x="300" y="100" width="25" height="25"/>' +
  '<rect class="pm-fish-px" x="275" y="125" width="75" height="25"/>' +
  '<rect class="pm-fish-px" x="250" y="150" width="100" height="25"/>' +
  '<rect class="pm-fish-px" x="250" y="175" width="75" height="25"/>' +
  '<rect class="pm-fish-px" x="250" y="200" width="100" height="25"/>' +
  '<rect class="pm-fish-px" x="275" y="225" width="75" height="25"/>' +
  '<rect class="pm-fish-px" x="300" y="250" width="25" height="25"/>' +
  "</g>" +
  '<g class="pm-eyebrows">' +
  '<rect class="pm-eyebrow pm-eyebrow-left" x="88" y="138" width="35" height="10"/>' +
  "</g>" +
  '<g class="pm-eyes">' +
  '<rect class="pm-eye" x="100" y="150" width="25" height="50"/>' +
  "</g>" +
  '<rect class="pm-mouth" x="50" y="187" width="40" height="13"/>' +
  "</g>" +
  "</g>" +
  "</svg>";

// Flutua livre, igual ghost/ufo (ver canRollAcross/jumpArcHeight/
// pickFreeFloatTarget/floatAdvance em mascot.js e species-movement.js,
// compartilhados entre as três espécies): nunca pousa de fato num
// elemento-alvo, nunca toca o chão, nunca desmaia de verdade. Sem
// throwWeight de propósito (mesma razão do ghost/ufo). feetRatio:1
// porque o viewBox preenche a caixa inteira, sem letterboxing.
//
// fish-in-bubble: arpejo aquático suave (onda senoidal, bem líquido),
// com um "glub" grave ocasional por cima — nada percussivo, tudo flui.
export var fishBubble = {
  svg: FISH_BUBBLE_SVG,
  feetRatio: 1,
  sound: {
    wave: "sine",
    musicWave: "sine",
    musicNoteDur: 0.3,
    music: {
      lead: gridNotes([330, null, 392, null, 440, null, 392, null, 330, null, 262, null, 330, null, null, null], 0.3, 0.6),
      bass: [{ freq: 131, dur: 2.8, at: 0 }],
      loop: 16 * 0.3,
    },
    emerge: [
      { freq: 440, dur: 0.1, at: 0 },
      { freq: 330, dur: 0.14, at: 0.08 },
    ],
    jump: { style: "sweep", from: 260, to: 440, dur: 0.2, vol: 0.09 },
    land: null,
    grab: [
      { freq: 392, dur: 0.1, at: 0 },
      { freq: 294, dur: 0.14, at: 0.08 },
    ],
    step: null,
  },
};
