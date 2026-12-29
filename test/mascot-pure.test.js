// Testes das funções puras de física/matemática extraídas de
// src/core/mascot.js (clamp, lerp, shadeColor, jumpArcHeight) — ver o
// comentário em test/helpers/dom-stub.js pra entender por que esse
// import precisa vir antes do import de mascot.js.
import "./helpers/dom-stub.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { clamp, lerp, shadeColor, jumpArcHeight } from "../src/core/mascot.js";

test("clamp: valor dentro do intervalo não muda", () => {
  assert.equal(clamp(5, 0, 10), 5);
});

test("clamp: valor abaixo do mínimo trava no mínimo", () => {
  assert.equal(clamp(-5, 0, 10), 0);
});

test("clamp: valor acima do máximo trava no máximo", () => {
  assert.equal(clamp(50, 0, 10), 10);
});

test("clamp: nos limites exatos devolve o próprio limite", () => {
  assert.equal(clamp(0, 0, 10), 0);
  assert.equal(clamp(10, 0, 10), 10);
});

test("clamp: min > max (intervalo invertido) — Math.max/Math.min devolve min, nunca quebra", () => {
  // clamp(v, min, max) = Math.max(min, Math.min(max, v)). Com
  // min > max, Math.min(max, v) nunca passa de max, e Math.max(min, ...)
  // sempre vence disso — o resultado final é sempre min, não importa v.
  assert.equal(clamp(5, 10, 0), 10);
  assert.equal(clamp(-5, 10, 0), 10);
  assert.equal(clamp(999, 10, 0), 10);
});

test("clamp: NaN se propaga (não trava em nenhum limite)", () => {
  assert.ok(Number.isNaN(clamp(NaN, 0, 10)));
});

test("lerp: t=0 devolve o início", () => {
  assert.equal(lerp(10, 20, 0), 10);
});

test("lerp: t=1 devolve o fim", () => {
  assert.equal(lerp(10, 20, 1), 20);
});

test("lerp: t=0.5 devolve o meio exato", () => {
  assert.equal(lerp(10, 20, 0.5), 15);
});

test("lerp: velocidade zero (a === b) sempre devolve o mesmo valor, qualquer t", () => {
  assert.equal(lerp(7, 7, 0), 7);
  assert.equal(lerp(7, 7, 0.5), 7);
  assert.equal(lerp(7, 7, 1), 7);
});

test("lerp: t fora de [0,1] extrapola em vez de travar (lerp não faz clamp sozinho)", () => {
  assert.equal(lerp(0, 10, 2), 20);
  assert.equal(lerp(0, 10, -1), -10);
});

test("shadeColor: clareia um hex de 6 dígitos dentro da faixa", () => {
  assert.equal(shadeColor("#000000", 10), "#0a0a0a");
});

test("shadeColor: escurece e trava em 0 (não vai a negativo)", () => {
  assert.equal(shadeColor("#050505", -40), "#000000");
});

test("shadeColor: clareia e trava em 255 (0xff, não estoura)", () => {
  assert.equal(shadeColor("#fafafa", 40), "#ffffff");
});

test("shadeColor: expande hex de 3 dígitos antes de aplicar o shade", () => {
  // #abc -> #aabbcc
  assert.equal(shadeColor("#abc", 0), "#aabbcc");
});

test("shadeColor: hex inválido devolve a cor original sem quebrar", () => {
  assert.equal(shadeColor("not-a-color", 10), "not-a-color");
  assert.equal(shadeColor("#zzzzzz", 10), "#zzzzzz");
});

test("shadeColor: entrada não-string devolve a própria entrada", () => {
  assert.equal(shadeColor(null, 10), null);
  assert.equal(shadeColor(undefined, 10), undefined);
});

test("jumpArcHeight: ghost usa seno contínuo proporcional ao size, ignora bouncyJump/hoppyJump", () => {
  var ctx = { jumpSmooth: false, species: "ghost", speciesDef: { bouncyJump: true }, size: 44 };
  var expected = Math.sin(0.25 * Math.PI * 4) * 44 * 0.08;
  assert.ok(Math.abs(jumpArcHeight(0.25, ctx) - expected) < 1e-9);
});

test("jumpArcHeight: arco comum (sem bouncyJump/hoppyJump) começa e termina em 0, pico no meio", () => {
  var ctx = { jumpSmooth: false, species: "classic", speciesDef: {}, size: 44 };
  assert.ok(Math.abs(jumpArcHeight(0, ctx)) < 1e-9);
  assert.ok(Math.abs(jumpArcHeight(1, ctx)) < 1e-9);
  var mid = jumpArcHeight(0.5, ctx);
  assert.ok(mid > 40 && mid <= 46, "pico esperado perto da amplitude máxima (46), got " + mid);
});

test("jumpArcHeight: arco 'smooth' (ex: pulo suave entre lacunas) usa amplitude menor (12 em vez de 46)", () => {
  var ctxSmooth = { jumpSmooth: true, species: "classic", speciesDef: {}, size: 44 };
  var ctxNormal = { jumpSmooth: false, species: "classic", speciesDef: {}, size: 44 };
  var smoothMid = jumpArcHeight(0.5, ctxSmooth);
  var normalMid = jumpArcHeight(0.5, ctxNormal);
  assert.ok(smoothMid < normalMid);
  assert.ok(Math.abs(smoothMid - 12) < 1e-9);
});

test("jumpArcHeight: bouncyJump perde metade da amplitude a cada um dos 3 quiques", () => {
  var ctx = { jumpSmooth: false, species: "circle", speciesDef: { bouncyJump: true }, size: 44 };
  // Pico do 1º quique (tt=1/6, meio do primeiro terço) ~ amp0=46.
  var firstPeak = jumpArcHeight(1 / 6, ctx);
  // Pico do 2º quique (tt=1/2, meio do segundo terço) ~ metade.
  var secondPeak = jumpArcHeight(0.5, ctx);
  // Pico do 3º quique (tt=5/6, meio do terceiro terço) ~ um quarto.
  var thirdPeak = jumpArcHeight(5 / 6, ctx);
  assert.ok(Math.abs(firstPeak - 46) < 1e-9, "1º pico: " + firstPeak);
  assert.ok(Math.abs(secondPeak - 23) < 1e-9, "2º pico (metade): " + secondPeak);
  assert.ok(Math.abs(thirdPeak - 11.5) < 1e-9, "3º pico (um quarto): " + thirdPeak);
});

test("jumpArcHeight: hoppyJump faz 3 pulinhos de altura IGUAL (não decrescente)", () => {
  var ctx = { jumpSmooth: false, species: "baby-dino", speciesDef: { hoppyJump: true }, size: 44 };
  var firstPeak = jumpArcHeight(1 / 6, ctx);
  var secondPeak = jumpArcHeight(0.5, ctx);
  var thirdPeak = jumpArcHeight(5 / 6, ctx);
  assert.ok(Math.abs(firstPeak - 30) < 1e-9, "1º pulinho: " + firstPeak);
  assert.ok(Math.abs(secondPeak - 30) < 1e-9, "2º pulinho: " + secondPeak);
  assert.ok(Math.abs(thirdPeak - 30) < 1e-9, "3º pulinho: " + thirdPeak);
});

test("jumpArcHeight: hoppyJump tem prioridade sobre bouncyJump quando ambos estão marcados", () => {
  var ctx = { jumpSmooth: false, species: "x", speciesDef: { hoppyJump: true, bouncyJump: true }, size: 44 };
  var mid = jumpArcHeight(0.5, ctx);
  // Se bouncyJump vencesse, o 2º pico seria 23 (metade de 46); como
  // hoppyJump tem prioridade, o pico de qualquer um dos 3 pulinhos é 30.
  assert.ok(Math.abs(mid - 30) < 1e-9, "esperava hoppyJump vencer (30), got " + mid);
});

test("jumpArcHeight: tt=0 e tt=1 sempre no chão (altura ~0) pra qualquer species não-ghost", () => {
  var variants = [
    { speciesDef: {} },
    { speciesDef: { bouncyJump: true } },
    { speciesDef: { hoppyJump: true } },
  ];
  variants.forEach(function (v) {
    var ctx = { jumpSmooth: false, species: "classic", speciesDef: v.speciesDef, size: 44 };
    assert.ok(Math.abs(jumpArcHeight(0, ctx)) < 1e-9, JSON.stringify(v) + " tt=0");
    assert.ok(Math.abs(jumpArcHeight(1, ctx)) < 1e-9, JSON.stringify(v) + " tt=1");
  });
});
