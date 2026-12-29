// Testes de src/core/species-movement.js — esse módulo não tem
// nenhum import próprio (não toca window/document a nível de módulo),
// só recebe elementos via `deps` (injeção de dependência) — por isso
// dá pra testar a lógica pura de locomoção passando objetos simples
// ({ style: {} }) no lugar de elementos DOM de verdade, sem precisar
// de jsdom nem do stub em helpers/dom-stub.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createSpeciesMovement } from "../src/core/species-movement.js";

function makeEl() {
  return { style: {} };
}

function makeDeps(overrides) {
  var base = {
    mascot: { classList: { contains: function () { return false; } } },
    mascotSvg: makeEl(),
    speciesTorso: makeEl(),
    dinoTailEl: makeEl(),
    circleSpinEl: makeEl(),
    slimeBodyEl: makeEl(),
    cactoBodyEl: makeEl(),
    species: "classic",
    speciesDef: {},
    pos: { x: 0, y: 0 },
    getSize: function () { return 44; },
    getSpeed: function () { return 100; },
    getEdgeY: function () { return 500; },
  };
  for (var k in overrides) base[k] = overrides[k];
  return base;
}

test("canRollAcross: ghost sempre pode 'rolar' (flutua livre), mesmo sem roll:true", () => {
  var m = createSpeciesMovement(makeDeps({ species: "ghost", speciesDef: {} }));
  assert.equal(m.canRollAcross(0, 0, { x: 1000, y: 1000 }), true);
});

test("canRollAcross: espécie sem roll:true nunca rola, nem numa lacuna bem pequena", () => {
  var m = createSpeciesMovement(makeDeps({ species: "classic", speciesDef: {} }));
  assert.equal(m.canRollAcross(0, 0, { x: 5, y: 0 }), false);
});

test("canRollAcross: espécie com roll:true rola em lacuna pequena e no mesmo nível (dy<40, dx<size*5)", () => {
  var m = createSpeciesMovement(makeDeps({ species: "square", speciesDef: { roll: true }, getSize: function () { return 44; } }));
  assert.equal(m.canRollAcross(0, 100, { x: 150, y: 110 }), true); // dy=10<40, dx=150<220
});

test("canRollAcross: espécie com roll:true NÃO rola se a lacuna for alta demais (dy>=40)", () => {
  var m = createSpeciesMovement(makeDeps({ species: "square", speciesDef: { roll: true }, getSize: function () { return 44; } }));
  assert.equal(m.canRollAcross(0, 100, { x: 150, y: 150 }), false); // dy=50>=40
});

test("canRollAcross: espécie com roll:true NÃO rola se a lacuna for longa demais (dx>=size*5)", () => {
  var m = createSpeciesMovement(makeDeps({ species: "square", speciesDef: { roll: true }, getSize: function () { return 44; } }));
  assert.equal(m.canRollAcross(0, 100, { x: 500, y: 100 }), false); // dx=500>=220
});

test("advance (espécie padrão/classic): avança em linha reta na velocidade de getSpeed(), gruda na borda (getEdgeY)", () => {
  var pos = { x: 10, y: 0 };
  var deps = makeDeps({ species: "classic", pos: pos, getSpeed: function () { return 100; }, getEdgeY: function () { return 500; } });
  var m = createSpeciesMovement(deps);
  m.advance(50, 50, 0.1); // dx=50, dist=50 (mesmo sinal), dt=0.1s
  assert.ok(Math.abs(pos.x - (10 + 100 * 0.1)) < 1e-9, "esperava pos.x = 20, got " + pos.x);
  assert.equal(pos.y, 500);
});

test("advance (classic): dt=0 não move nada (velocidade zero no tempo)", () => {
  var pos = { x: 10, y: 0 };
  var deps = makeDeps({ species: "classic", pos: pos });
  var m = createSpeciesMovement(deps);
  m.advance(50, 50, 0);
  assert.equal(pos.x, 10);
});

test("advance (ghost): soma um balanço senoidal em Y acima/abaixo da borda, nunca gruda fixo", () => {
  var pos = { x: 0, y: 0 };
  var deps = makeDeps({ species: "ghost", pos: pos, getEdgeY: function () { return 500; }, getSize: function () { return 44; } });
  var m = createSpeciesMovement(deps);
  m.advance(10, 10, 0.1);
  // floatBobPhase acumulado = 0.1 -> y = 500 + sin(0.1*2.2)*44*0.12
  var expectedY = 500 + Math.sin(0.1 * 2.2) * 44 * 0.12;
  assert.ok(Math.abs(pos.y - expectedY) < 1e-9);
});

test("advance (ufo): compartilha o mesmo floatAdvance do ghost (flutua livre, mesmo balanço senoidal)", () => {
  var pos = { x: 0, y: 0 };
  var deps = makeDeps({ species: "ufo", pos: pos, getEdgeY: function () { return 500; }, getSize: function () { return 44; } });
  var m = createSpeciesMovement(deps);
  m.advance(10, 10, 0.1);
  var expectedY = 500 + Math.sin(0.1 * 2.2) * 44 * 0.12;
  assert.ok(Math.abs(pos.y - expectedY) < 1e-9);
});

test("canRollAcross (ufo): sempre true, igual ghost — nunca pula de verdade entre elementos, flutua direto", () => {
  var deps = makeDeps({ species: "ufo" });
  var m = createSpeciesMovement(deps);
  assert.equal(m.canRollAcross(0, 0, { x: 9999, y: 9999 }), true);
});

test("advance (fish-in-bubble): compartilha o mesmo floatAdvance do ghost/ufo (flutua livre, mesmo balanço senoidal)", () => {
  var pos = { x: 0, y: 0 };
  var deps = makeDeps({ species: "fish-in-bubble", pos: pos, getEdgeY: function () { return 500; }, getSize: function () { return 44; } });
  var m = createSpeciesMovement(deps);
  m.advance(10, 10, 0.1);
  var expectedY = 500 + Math.sin(0.1 * 2.2) * 44 * 0.12;
  assert.ok(Math.abs(pos.y - expectedY) < 1e-9);
});

test("canRollAcross (fish-in-bubble): sempre true, igual ghost/ufo — nunca pula de verdade entre elementos, flutua direto", () => {
  var deps = makeDeps({ species: "fish-in-bubble" });
  var m = createSpeciesMovement(deps);
  assert.equal(m.canRollAcross(0, 0, { x: 9999, y: 9999 }), true);
});

test("advance (robot): fica parado durante toda a pausa, só dá o passo seco depois dela passar", () => {
  var pos = { x: 100, y: 0 };
  var deps = makeDeps({ species: "robot", pos: pos, getEdgeY: function () { return 500; } });
  var m = createSpeciesMovement(deps);
  // Duas chamadas somando 0.18s (abaixo da pausa real, 0.2s) — se a
  // pausa fosse curta demais, a 2ª chamada já teria entrado na fase de
  // passo e movido pos.x; com a pausa certa, continua parado.
  m.advance(50, 50, 0.09);
  m.advance(50, 50, 0.09);
  assert.equal(pos.x, 100, "não devia ter se movido ainda, ainda em pausa");
  assert.equal(pos.y, 500);
});

test("advance (robot): depois que a pausa passa, dá um passo discreto (teleporta um pedaço curto) em vez de deslizar", () => {
  var pos = { x: 100, y: 0 };
  var deps = makeDeps({ species: "robot", pos: pos, getEdgeY: function () { return 500; }, getSize: function () { return 44; } });
  var m = createSpeciesMovement(deps);
  m.advance(50, 50, 0.25); // já passa da pausa de 0.2s
  m.advance(50, 50, 0.06); // avança dentro do passo de 0.12s
  assert.ok(pos.x > 100, "devia ter avançado durante o passo, got " + pos.x);
  assert.ok(pos.x <= 100 + 44 * 0.4, "não devia ultrapassar o tamanho do passo, got " + pos.x);
});

test("advance (circle): gira proporcional à distância andada (spinByDelta), escreve rotate() no elemento", () => {
  var circleSpinEl = makeEl();
  var pos = { x: 0, y: 0 };
  var deps = makeDeps({ species: "circle", pos: pos, circleSpinEl: circleSpinEl, getSpeed: function () { return 100; }, getEdgeY: function () { return 500; } });
  var m = createSpeciesMovement(deps);
  m.advance(10, 10, 0.1); // move = 1*100*0.1 = 10px pra direita
  assert.ok(Math.abs(pos.x - 10) < 1e-9);
  assert.match(circleSpinEl.style.transform, /^rotate\(/);
});

test("spinByDelta: ângulo = distância / raio, em graus (dxMove positivo -> graus positivos)", () => {
  var el = makeEl();
  var m = createSpeciesMovement(makeDeps({ circleSpinEl: el, getSize: function () { return 44; } }));
  m.spinByDelta(20);
  var deg = parseFloat(el.style.transform.match(/rotate\(([-\d.]+)deg\)/)[1]);
  var expected = (20 / (44 / 2)) * (180 / Math.PI);
  assert.ok(deg > 0, "esperava graus positivos pra dxMove positivo, got " + deg);
  assert.ok(Math.abs(deg - expected) < 1e-9, "esperava " + expected + ", got " + deg);
});

test("spinByDelta: delta negativo gira pro lado oposto do positivo (mesmo módulo, sinal trocado)", () => {
  var elA = makeEl();
  var elB = makeEl();
  var mA = createSpeciesMovement(makeDeps({ circleSpinEl: elA, getSize: function () { return 44; } }));
  var mB = createSpeciesMovement(makeDeps({ circleSpinEl: elB, getSize: function () { return 44; } }));
  mA.spinByDelta(20);
  mB.spinByDelta(-20);
  var degA = parseFloat(elA.style.transform.match(/rotate\(([-\d.]+)deg\)/)[1]);
  var degB = parseFloat(elB.style.transform.match(/rotate\(([-\d.]+)deg\)/)[1]);
  assert.ok(degA > 0 && degB < 0, "sinais deviam ser opostos: " + degA + " vs " + degB);
  assert.ok(Math.abs(degA + degB) < 1e-9, "graus deviam ser simétricos: " + degA + " vs " + degB);
});

test("squareAdvance (estilo padrão antes de squareBeginSegment, cai no branch 'slide'): aplica squash-and-stretch no torso e avança na direção de dx", () => {
  var pos = { x: 0, y: 0 };
  var speciesTorso = makeEl();
  var deps = makeDeps({
    species: "square",
    speciesDef: { roll: true },
    pos: pos,
    speciesTorso: speciesTorso,
    getSpeed: function () { return 100; },
    getEdgeY: function () { return 500; },
  });
  var m = createSpeciesMovement(deps);
  m.advance(10, 10, 0.1); // dx positivo -> anda pra direita
  assert.ok(pos.x > 0, "devia ter avançado na direção positiva, got " + pos.x);
  assert.equal(pos.y, 500);
  assert.match(speciesTorso.style.transform, /^scale\(/);
});

test("squareAdvance: direção negativa de dx faz o corpo recuar (x diminui)", () => {
  var pos = { x: 100, y: 0 };
  var deps = makeDeps({ species: "square", speciesDef: { roll: true }, pos: pos, getSpeed: function () { return 100; } });
  var m = createSpeciesMovement(deps);
  m.advance(-10, 10, 0.1);
  assert.ok(pos.x < 100, "devia ter recuado, got " + pos.x);
});

test("slimeAdvance: fase 'reach' só estica o corpo (scaleX > 1), sem mover pos.x", () => {
  var pos = { x: 50, y: 0 };
  var slimeBodyEl = makeEl();
  var deps = makeDeps({ species: "slime", pos: pos, slimeBodyEl: slimeBodyEl, getSize: function () { return 44; }, getEdgeY: function () { return 500; } });
  var m = createSpeciesMovement(deps);
  m.slimeBeginSegment();
  m.advance(10, 10, 0.1); // dt=0.1 ainda dentro da fase reach (0.22s)
  assert.equal(pos.x, 50, "reach não deve mover pos.x");
  assert.equal(pos.y, 500);
  var scale = parseFloat(slimeBodyEl.style.transform.match(/scaleX\(([\d.]+)\)/)[1]);
  assert.ok(scale > 1, "corpo deve esticar durante reach, got " + scale);
});

test("slimeAdvance: fase 'pull' avança pos.x na direção certa e encolhe o esticão de volta", () => {
  var pos = { x: 50, y: 0 };
  var slimeBodyEl = makeEl();
  var deps = makeDeps({ species: "slime", pos: pos, slimeBodyEl: slimeBodyEl, getSize: function () { return 44; }, getEdgeY: function () { return 500; } });
  var m = createSpeciesMovement(deps);
  m.slimeBeginSegment();
  m.advance(10, 1000, 0.25); // dt > 0.22s: termina o reach e entra em pull nesta mesma chamada
  assert.equal(pos.x, 50, "a troca de fase não move pos.x na mesma chamada");
  m.advance(10, 1000, 0.08); // agora dentro da fase pull (0.16s)
  assert.ok(pos.x > 50, "devia ter avançado durante o pull, got " + pos.x);
  var scale = parseFloat(slimeBodyEl.style.transform.match(/scaleX\(([\d.]+)\)/)[1]);
  assert.ok(scale > 1 && scale < 1.45, "esticão deve estar encolhendo de volta pra 1, got " + scale);
});

test("slimeAdvance: direção negativa de dx faz o corpo recuar durante o pull", () => {
  var pos = { x: 100, y: 0 };
  var slimeBodyEl = makeEl();
  var deps = makeDeps({ species: "slime", pos: pos, slimeBodyEl: slimeBodyEl, getSize: function () { return 44; }, getEdgeY: function () { return 500; } });
  var m = createSpeciesMovement(deps);
  m.slimeBeginSegment();
  m.advance(-10, 1000, 0.25);
  m.advance(-10, 1000, 0.08);
  assert.ok(pos.x < 100, "devia ter recuado, got " + pos.x);
});

test("slimeClearVisual: zera o transform do corpo", () => {
  var pos = { x: 0, y: 0 };
  var slimeBodyEl = makeEl();
  var deps = makeDeps({ species: "slime", pos: pos, slimeBodyEl: slimeBodyEl });
  var m = createSpeciesMovement(deps);
  m.slimeBeginSegment();
  m.advance(10, 10, 0.1);
  assert.notEqual(slimeBodyEl.style.transform, "");
  m.slimeClearVisual();
  assert.equal(slimeBodyEl.style.transform, "");
});

test("cactoAdvance: fase 'charge' agacha o corpo (squash) sem mover pos.x nem pos.y", () => {
  var pos = { x: 50, y: 0 };
  var cactoBodyEl = makeEl();
  var deps = makeDeps({ species: "cacto", pos: pos, cactoBodyEl: cactoBodyEl, getSize: function () { return 44; }, getEdgeY: function () { return 500; } });
  var m = createSpeciesMovement(deps);
  m.cactoBeginSegment();
  m.advance(10, 10, 0.08); // dt < CACTO_CHARGE_S (0.14): ainda agachando
  assert.equal(pos.x, 50, "charge não deve mover pos.x");
  assert.equal(pos.y, 500, "charge não deve levantar do chão");
  var scaleY = parseFloat(cactoBodyEl.style.transform.match(/scale\([\d.]+,([\d.]+)\)/)[1]);
  assert.ok(scaleY < 1, "corpo deve agachar (scaleY < 1) durante charge, got " + scaleY);
});

test("cactoAdvance: fase 'hop' avança pos.x e levanta do chão num arco baixo", () => {
  var pos = { x: 50, y: 0 };
  var cactoBodyEl = makeEl();
  var deps = makeDeps({ species: "cacto", pos: pos, cactoBodyEl: cactoBodyEl, getSize: function () { return 44; }, getEdgeY: function () { return 500; } });
  var m = createSpeciesMovement(deps);
  m.cactoBeginSegment();
  m.advance(10, 1000, 0.15); // dt > 0.14s: termina o charge e entra em hop nesta mesma chamada
  assert.equal(pos.x, 50, "a troca de fase não move pos.x na mesma chamada");
  m.advance(10, 1000, 0.08); // agora dentro da fase hop (0.22s)
  assert.ok(pos.x > 50, "devia ter avançado durante o hop, got " + pos.x);
  assert.ok(pos.y < 500, "devia ter levantado do chão (pos.y < edgeY) durante o arco, got " + pos.y);
});

test("cactoAdvance: direção negativa de dx faz o corpo recuar durante o hop", () => {
  var pos = { x: 100, y: 0 };
  var cactoBodyEl = makeEl();
  var deps = makeDeps({ species: "cacto", pos: pos, cactoBodyEl: cactoBodyEl, getSize: function () { return 44; }, getEdgeY: function () { return 500; } });
  var m = createSpeciesMovement(deps);
  m.cactoBeginSegment();
  m.advance(-10, 1000, 0.15);
  m.advance(-10, 1000, 0.08);
  assert.ok(pos.x < 100, "devia ter recuado, got " + pos.x);
});

test("cactoAdvance: ao fim do hop, pousa de volta exatamente na borda (pos.y === edgeY)", () => {
  var pos = { x: 50, y: 0 };
  var cactoBodyEl = makeEl();
  var deps = makeDeps({ species: "cacto", pos: pos, cactoBodyEl: cactoBodyEl, getSize: function () { return 44; }, getEdgeY: function () { return 500; } });
  var m = createSpeciesMovement(deps);
  m.cactoBeginSegment();
  m.advance(10, 1000, 0.15); // termina charge, entra em hop
  m.advance(10, 1000, 0.3); // dt > CACTO_HOP_S (0.22): termina o hop inteiro nesta chamada
  assert.equal(pos.y, 500, "devia ter pousado de volta na borda, got " + pos.y);
});

test("cactoClearVisual: zera o transform do corpo", () => {
  var pos = { x: 0, y: 0 };
  var cactoBodyEl = makeEl();
  var deps = makeDeps({ species: "cacto", pos: pos, cactoBodyEl: cactoBodyEl });
  var m = createSpeciesMovement(deps);
  m.cactoBeginSegment();
  m.advance(10, 10, 0.08);
  assert.notEqual(cactoBodyEl.style.transform, "");
  m.cactoClearVisual();
  assert.equal(cactoBodyEl.style.transform, "");
});
