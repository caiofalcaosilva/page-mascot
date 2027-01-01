#!/usr/bin/env node
// Gera um esqueleto inicial de espécie (src/species/<nome>.js) a partir de
// um PNG pixelado em sprites-ref/. Automatiza só a parte mecânica e repetitiva:
// ler a grade de pixels, agrupar retângulos por cor e escrever o módulo no
// formato esperado por src/species/index.js — a física de locomoção e a
// reclassificação semântica das partes (olhos, boca etc.) continuam sendo
// trabalho manual depois (ver TODOs no arquivo gerado e o resumo impresso
// no fim deste script).
//
// Uso:
//   node tools/scaffold-species.js sprites-ref/<arquivo>.png <nome-da-especie>
//   node tools/scaffold-species.js sprites-ref/<arquivo>.png <nome-da-especie> --cell=16
//
// Zero dependências externas: o parser de PNG abaixo é mínimo e caseiro,
// usando só o módulo "zlib" nativo do Node pra inflar os chunks IDAT (PNG é
// só um container com DEFLATE por dentro). Suporta PNG não-interlaçado,
// 8 bits por canal, nas variantes grayscale, grayscale+alfa, RGB, RGBA e
// paleta (PLTE/tRNS) — que é o que os PNGs de referência em sprites-ref/ já usam
// hoje. Ver limitações completas no comentário no fim do arquivo.
"use strict";

var fs = require("fs");
var path = require("path");
var zlib = require("zlib");

var ROOT = path.join(__dirname, "..");

// ---------------------------------------------------------------------
// 1. Parser de PNG mínimo (assinatura + chunks + inflate + unfilter)
// ---------------------------------------------------------------------

var PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function readChunks(buf) {
  if (buf.length < 8 || !buf.slice(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("Arquivo não parece ser um PNG válido (assinatura incorreta).");
  }
  var chunks = [];
  var offset = 8;
  while (offset < buf.length) {
    // PNG truncado/corrompido: sem esta checagem, um "length" de chunk
    // maior que o resto do arquivo faria buf.slice() devolver menos
    // bytes do que o chunk diz ter, silenciosamente — o erro real só
    // apareceria bem mais adiante (ex. zlib.inflateSync reclamando de
    // dados inválidos), sem dizer que o problema é o PNG de entrada.
    if (offset + 8 > buf.length) {
      throw new Error("PNG corrompido ou truncado: chunk incompleto no offset " + offset + ".");
    }
    var length = buf.readUInt32BE(offset);
    var type = buf.toString("ascii", offset + 4, offset + 8);
    var chunkEnd = offset + 8 + length + 4; // dados + crc
    if (chunkEnd > buf.length) {
      throw new Error(
        "PNG corrompido ou truncado: chunk '" +
          type +
          "' no offset " +
          offset +
          " declara " +
          length +
          " bytes de dados, mas o arquivo só tem " +
          (buf.length - offset - 8) +
          " restantes."
      );
    }
    var data = buf.slice(offset + 8, offset + 8 + length);
    chunks.push({ type: type, data: data });
    offset = chunkEnd; // pula length + type + data + crc
  }
  return chunks;
}

function paethPredictor(a, b, c) {
  var p = a + b - c;
  var pa = Math.abs(p - a);
  var pb = Math.abs(p - b);
  var pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilter(raw, width, height, bpp) {
  var stride = width * bpp;
  var out = Buffer.alloc(stride * height);
  var prevRowStart = -1;
  for (var y = 0; y < height; y++) {
    var inRowStart = y * (stride + 1);
    var filterType = raw[inRowStart];
    var outRowStart = y * stride;
    for (var x = 0; x < stride; x++) {
      var filtX = raw[inRowStart + 1 + x];
      var a = x >= bpp ? out[outRowStart + x - bpp] : 0;
      var b = prevRowStart >= 0 ? out[prevRowStart + x] : 0;
      var c = prevRowStart >= 0 && x >= bpp ? out[prevRowStart + x - bpp] : 0;
      var reconstructed;
      switch (filterType) {
        case 0:
          reconstructed = filtX;
          break;
        case 1:
          reconstructed = filtX + a;
          break;
        case 2:
          reconstructed = filtX + b;
          break;
        case 3:
          reconstructed = filtX + Math.floor((a + b) / 2);
          break;
        case 4:
          reconstructed = filtX + paethPredictor(a, b, c);
          break;
        default:
          throw new Error("Tipo de filtro PNG desconhecido: " + filterType);
      }
      out[outRowStart + x] = reconstructed & 0xff;
    }
    prevRowStart = outRowStart;
  }
  return out;
}

// Decodifica um PNG de 8 bits, não-interlaçado, pra uma matriz RGBA simples.
// Retorna { width, height, getPixel(x, y) -> [r, g, b, a] }.
function decodePNG(buf) {
  var chunks = readChunks(buf);
  var ihdr = chunks.filter(function (c) {
    return c.type === "IHDR";
  })[0];
  if (!ihdr) throw new Error("PNG sem chunk IHDR.");

  var width = ihdr.data.readUInt32BE(0);
  var height = ihdr.data.readUInt32BE(4);
  var bitDepth = ihdr.data.readUInt8(8);
  var colorType = ihdr.data.readUInt8(9);
  var interlace = ihdr.data.readUInt8(12);

  if (bitDepth !== 8) {
    throw new Error(
      "Apenas PNG de 8 bits por canal é suportado (este tem " + bitDepth + " bits). Reexporte a imagem com 8 bits/canal."
    );
  }
  if (interlace !== 0) {
    throw new Error("PNG interlaçado (Adam7) não é suportado. Reexporte sem interlace.");
  }

  var palette = null; // array de [r,g,b]
  var paletteAlpha = null; // array de alfas paralela à paleta
  var idatParts = [];
  chunks.forEach(function (c) {
    if (c.type === "PLTE") {
      palette = [];
      for (var i = 0; i + 2 < c.data.length; i += 3) {
        palette.push([c.data[i], c.data[i + 1], c.data[i + 2]]);
      }
    } else if (c.type === "tRNS") {
      paletteAlpha = Array.from(c.data);
    } else if (c.type === "IDAT") {
      idatParts.push(c.data);
    }
  });

  var channelsByColorType = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  var channels = channelsByColorType[colorType];
  if (!channels) throw new Error("Tipo de cor PNG não suportado: " + colorType);
  if (colorType === 3 && !palette) throw new Error("PNG de paleta sem chunk PLTE.");

  var inflated = zlib.inflateSync(Buffer.concat(idatParts));
  var raw = unfilter(inflated, width, height, channels);

  function getPixel(x, y) {
    var base = (y * width + x) * channels;
    switch (colorType) {
      case 0: {
        var g = raw[base];
        return [g, g, g, 255];
      }
      case 2:
        return [raw[base], raw[base + 1], raw[base + 2], 255];
      case 3: {
        var idx = raw[base];
        var rgb = palette[idx] || [0, 0, 0];
        var a = paletteAlpha && idx < paletteAlpha.length ? paletteAlpha[idx] : 255;
        return [rgb[0], rgb[1], rgb[2], a];
      }
      case 4: {
        var gg = raw[base];
        return [gg, gg, gg, raw[base + 1]];
      }
      case 6:
        return [raw[base], raw[base + 1], raw[base + 2], raw[base + 3]];
      default:
        throw new Error("Tipo de cor PNG não suportado: " + colorType);
    }
  }

  return { width: width, height: height, getPixel: getPixel };
}

// ---------------------------------------------------------------------
// 2. Detecção do tamanho de célula (bloco de N×N pixels reais) e
//    construção da grade lógica de cores
// ---------------------------------------------------------------------

function gcdTwo(a, b) {
  while (b) {
    var t = b;
    b = a % b;
    a = t;
  }
  return a;
}

function gcdAll(nums) {
  return nums.reduce(gcdTwo);
}

function samePixel(p1, p2) {
  return p1[0] === p2[0] && p1[1] === p2[1] && p1[2] === p2[2] && p1[3] === p2[3];
}

// Detecta o tamanho do bloco (célula) observando onde as cores mudam: cada
// transição de cor só pode acontecer numa borda de célula, então o MDC de
// todas as posições de transição aproxima o tamanho da célula. Heurística
// simples (não é garantida contra grades onde a menor transição observada
// seja um múltiplo do tamanho real da célula) — por isso o parâmetro
// --cell=N existe como escape manual.
function detectCellSize(png) {
  var xBoundaries = new Set([png.width]);
  var yBoundaries = new Set([png.height]);
  var x, y;
  for (y = 0; y < png.height; y++) {
    for (x = 1; x < png.width; x++) {
      if (!samePixel(png.getPixel(x, y), png.getPixel(x - 1, y))) xBoundaries.add(x);
    }
  }
  for (x = 0; x < png.width; x++) {
    for (y = 1; y < png.height; y++) {
      if (!samePixel(png.getPixel(x, y), png.getPixel(x, y - 1))) yBoundaries.add(y);
    }
  }
  var cellW = gcdAll(Array.from(xBoundaries)) || png.width;
  var cellH = gcdAll(Array.from(yBoundaries)) || png.height;
  return { cellW: cellW, cellH: cellH };
}

var TRANSPARENT_ALPHA_THRESHOLD = 16;

// Constrói a grade lógica cols×rows, amostrando o pixel central de cada
// célula (suficiente pra pixel art sem anti-aliasing, que é o caso de
// todos os PNGs de referência em sprites-ref/).
function buildColorGrid(png, cellW, cellH) {
  var cols = Math.round(png.width / cellW);
  var rows = Math.round(png.height / cellH);
  if (cols * cellW !== png.width || rows * cellH !== png.height) {
    console.warn(
      "Aviso: o tamanho de célula detectado/informado (" +
        cellW +
        "x" +
        cellH +
        ") não divide a imagem (" +
        png.width +
        "x" +
        png.height +
        ") exatamente. Use --cell=N pra corrigir manualmente."
    );
  }
  var grid = [];
  var colorMap = {}; // colorKey -> [r,g,b,a]
  for (var cy = 0; cy < rows; cy++) {
    var rowArr = [];
    for (var cx = 0; cx < cols; cx++) {
      var sampleX = Math.min(png.width - 1, Math.floor(cx * cellW + cellW / 2));
      var sampleY = Math.min(png.height - 1, Math.floor(cy * cellH + cellH / 2));
      var px = png.getPixel(sampleX, sampleY);
      if (px[3] < TRANSPARENT_ALPHA_THRESHOLD) {
        rowArr.push(null);
      } else {
        var key = px[0] + "," + px[1] + "," + px[2] + "," + px[3];
        colorMap[key] = px;
        rowArr.push(key);
      }
    }
    grid.push(rowArr);
  }
  return { cols: cols, rows: rows, grid: grid, colorMap: colorMap };
}

// ---------------------------------------------------------------------
// 3. Agrupamento greedy de células adjacentes da mesma cor em retângulos
//    ("estende pra direita, depois pra baixo" — não é maximal-rectangles
//    ótimo, mas já reduz bastante a contagem de <rect> final)
// ---------------------------------------------------------------------

function greedyRects(grid, cols, rows) {
  var visited = grid.map(function (row) {
    return row.map(function () {
      return false;
    });
  });
  var rects = [];
  for (var cy = 0; cy < rows; cy++) {
    for (var cx = 0; cx < cols; cx++) {
      if (visited[cy][cx] || grid[cy][cx] === null) continue;
      var color = grid[cy][cx];

      var w = 1;
      while (cx + w < cols && !visited[cy][cx + w] && grid[cy][cx + w] === color) w++;

      var h = 1;
      outer: while (cy + h < rows) {
        for (var k = 0; k < w; k++) {
          if (visited[cy + h][cx + k] || grid[cy + h][cx + k] !== color) break outer;
        }
        h++;
      }

      for (var fy = cy; fy < cy + h; fy++) {
        for (var fx = cx; fx < cx + w; fx++) {
          visited[fy][fx] = true;
        }
      }

      rects.push({ cx: cx, cy: cy, w: w, h: h, color: color });
    }
  }
  return rects;
}

// ---------------------------------------------------------------------
// 4. Geração do SVG e do módulo de espécie
// ---------------------------------------------------------------------

function toHex(n) {
  return n.toString(16).padStart(2, "0");
}

function cssColor(rgba) {
  var r = rgba[0],
    g = rgba[1],
    b = rgba[2],
    a = rgba[3];
  if (a === 255) return "#" + toHex(r) + toHex(g) + toHex(b);
  return "rgba(" + r + "," + g + "," + b + "," + Math.round((a / 255) * 100) / 100 + ")";
}

function kebabToCamel(name) {
  return name.replace(/-([a-z0-9])/g, function (_, c) {
    return c.toUpperCase();
  });
}

function buildSvgAndModule(rects, cols, rows, colorMap, opts) {
  var scale = 400 / cols;
  var vbHeight = Math.round(rows * scale);

  // cor dominante = a que cobre mais área total (vira a camada
  // recolorável "pm-px"; as demais ficam marcadas como "pm-px-detail"
  // com fill fixo, pra reclassificar manualmente depois).
  var areaByColor = {};
  rects.forEach(function (r) {
    areaByColor[r.color] = (areaByColor[r.color] || 0) + r.w * r.h;
  });
  var dominantColor = null;
  var dominantArea = -1;
  Object.keys(areaByColor).forEach(function (key) {
    if (areaByColor[key] > dominantArea) {
      dominantArea = areaByColor[key];
      dominantColor = key;
    }
  });

  var rectLines = rects.map(function (r) {
    var x0 = Math.round(r.cx * scale);
    var y0 = Math.round(r.cy * scale);
    var x1 = Math.round((r.cx + r.w) * scale);
    var y1 = Math.round((r.cy + r.h) * scale);
    var isDominant = r.color === dominantColor;
    var classes = isDominant ? "pm-px" : "pm-px pm-px-detail";
    var styleAttr = isDominant ? "" : ' style="fill:' + cssColor(colorMap[r.color]) + '"';
    return (
      '\'<rect class="' +
      classes +
      '" x="' +
      x0 +
      '" y="' +
      y0 +
      '" width="' +
      (x1 - x0) +
      '" height="' +
      (y1 - y0) +
      '"' +
      styleAttr +
      '/>\' +'
    );
  });

  var constName = opts.name.toUpperCase().replace(/[^A-Z0-9]/g, "_") + "_SVG";
  var camelName = kebabToCamel(opts.name);
  var distinctColors = Object.keys(colorMap).length;

  var svgLines = [];
  svgLines.push("var " + constName + " =");
  svgLines.push('  \'<svg class="pm-svg" viewBox="0 0 400 ' + vbHeight + '">\' +');
  svgLines.push('  \'<g class="pm-torso">\' +');
  rectLines.forEach(function (line) {
    svgLines.push("  " + line);
  });
  svgLines.push('  "</g>" +');
  svgLines.push('  "</svg>";');

  var header = [
    '// Grade de pixels gerada automaticamente por tools/scaffold-species.js a',
    "// partir de " + opts.sourceLabel + " (" + opts.pngWidth + "x" + opts.pngHeight + " px reais, célula " + opts.cellW + "x" + opts.cellH + ", grade lógica " + cols + "x" + rows + ").",
    "// " + rects.length + " retângulo(s), " + distinctColors + " cor(es) distinta(s) detectada(s).",
    "// Agrupamento é heurístico (greedy \"estende direita, depois embaixo\"), não",
    '// ótimo — revise manualmente. A cor dominante (mais área, ' + cssColor(colorMap[dominantColor]) + ") virou a classe",
    '// recolorável "pm-px"; as demais cores ficaram com a classe extra',
    '// "pm-px-detail" e fill fixo inline (não reagem a --pm-color) — ',
    "// reclassifique-as manualmente em pm-eye/pm-mouth/pm-eyebrow ou outras",
    "// partes semânticas, ou crie classes/CSS novas pra elas.",
    "// TODO: revisar manualmente antes de usar em produção.",
  ]
    .map(function (l) {
      return l;
    })
    .join("\n");

  var moduleBody = [
    'import { classic } from "./classic.js";',
    "",
    header,
    svgLines.join("\n"),
    "",
    "// TODO: personalizar a locomoção desta espécie. Por enquanto ela usa o",
    "// comportamento padrão (sem roll nem bouncyJump — anda normal e pula em",
    "// arco entre elementos, igual o clássico; ver square.js/circle.js/ghost.js/",
    "// magnetic.js/robot.js/baby-dino.js pra exemplos de flags de física que dá",
    "// pra sobrescrever: roll, bouncyJump, feetRatio, etc).",
    "export var " + camelName + " = {",
    "  svg: " + constName + ",",
    "  feetRatio: 1, // TODO: ajustar à linha dos \"pés\" real desta espécie",
    "  sound: classic.sound, // TODO: personalizar timbre/música/efeitos sonoros",
    "};",
    "",
  ].join("\n");

  return {
    code: moduleBody,
    dominantColor: colorMap[dominantColor],
    distinctColors: distinctColors,
    rectCount: rects.length,
    vbHeight: vbHeight,
  };
}

// ---------------------------------------------------------------------
// 5. CLI
// ---------------------------------------------------------------------

function parseArgs(argv) {
  var positional = [];
  var flags = {};
  argv.forEach(function (arg) {
    var m = arg.match(/^--([a-zA-Z0-9_-]+)=(.*)$/);
    if (m) {
      flags[m[1]] = m[2];
    } else {
      positional.push(arg);
    }
  });
  return { positional: positional, flags: flags };
}

function main() {
  var parsed = parseArgs(process.argv.slice(2));
  var pngPath = parsed.positional[0];
  var speciesName = parsed.positional[1];

  if (!pngPath || !speciesName) {
    console.error("Uso: node tools/scaffold-species.js <caminho/para/imagem.png> <nome-da-especie> [--cell=N]");
    process.exit(1);
  }
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(speciesName)) {
    console.error('Nome de espécie inválido: "' + speciesName + '". Use kebab-case (ex: "meu-bicho").');
    process.exit(1);
  }

  var absPngPath = path.resolve(process.cwd(), pngPath);
  if (!fs.existsSync(absPngPath)) {
    console.error("Arquivo não encontrado: " + absPngPath);
    process.exit(1);
  }

  var buf = fs.readFileSync(absPngPath);
  var png = decodePNG(buf);

  var cellW, cellH;
  if (parsed.flags.cell) {
    cellW = cellH = parseInt(parsed.flags.cell, 10);
    if (!cellW || cellW < 1) {
      console.error("--cell precisa ser um inteiro positivo.");
      process.exit(1);
    }
  } else {
    var detected = detectCellSize(png);
    cellW = detected.cellW;
    cellH = detected.cellH;
  }

  var gridInfo = buildColorGrid(png, cellW, cellH);
  var rects = greedyRects(gridInfo.grid, gridInfo.cols, gridInfo.rows);

  if (rects.length === 0) {
    console.error("Nenhum pixel não-transparente detectado em " + pngPath + ". Abortando.");
    process.exit(1);
  }

  var outPath = path.join(ROOT, "src", "species", speciesName + ".js");
  if (fs.existsSync(outPath)) {
    console.error(
      "Já existe um arquivo em " + path.relative(ROOT, outPath) + " — escolha outro nome ou apague-o manualmente antes."
    );
    process.exit(1);
  }

  var built = buildSvgAndModule(rects, gridInfo.cols, gridInfo.rows, gridInfo.colorMap, {
    name: speciesName,
    sourceLabel: path.relative(ROOT, absPngPath),
    pngWidth: png.width,
    pngHeight: png.height,
    cellW: cellW,
    cellH: cellH,
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, built.code);

  var camelName = kebabToCamel(speciesName);
  var relOut = path.relative(ROOT, outPath);

  console.log("");
  console.log("Espécie gerada em " + relOut);
  console.log("  Imagem de origem: " + path.relative(ROOT, absPngPath) + " (" + png.width + "x" + png.height + " px)");
  console.log("  Célula detectada/usada: " + cellW + "x" + cellH + " px reais");
  console.log("  Grade lógica: " + gridInfo.cols + "x" + gridInfo.rows + " células");
  console.log("  Retângulos gerados: " + built.rectCount);
  console.log("  Cores distintas detectadas: " + built.distinctColors);
  console.log("  viewBox gerado: 0 0 400 " + built.vbHeight);
  console.log("");
  console.log("Edições manuais que ainda faltam pra registrar \"" + speciesName + "\" no resto do sistema:");
  console.log("  1. src/species/index.js:");
  console.log('       import { ' + camelName + ' } from "./' + speciesName + '.js";');
  console.log('       (e adicionar  "' + speciesName + '": ' + camelName + ',  ao objeto SPECIES)');
  console.log("  2. README.md: adicionar uma linha na tabela da seção \"## Espécies\" descrevendo a locomoção dela.");
  console.log('  3. page-mascot.d.ts: incluir "' + speciesName + '" na união de tipos PageMascotSpecies.');
  console.log('  4. demo/index.html: adicionar <option value="' + speciesName + '">' + speciesName + '</option> no <select> de espécie.');
  console.log("  5. (Opcional) src/core/mascot.js: se quiser comportamentos especiais bespoke (tipo o glitch do robot,");
  console.log("       o rugido do baby-dino, o flutuar livre do ghost ou a atração do magnetic), eles são pontos");
  console.log('       "if (species === \\"...\\")" espalhados nesse arquivo — não são obrigatórios pra espécie funcionar.');
  console.log("  6. Revisar o arquivo gerado: reclassificar os rects \"pm-px-detail\" (olhos/boca/etc. são heurísticos),");
  console.log("       personalizar feetRatio/roll/bouncyJump e o som (está reaproveitando classic.sound por enquanto).");
  console.log("  7. Depois de tudo isso, rodar `node build.js` e `node --check page-mascot.js`.");
  console.log("");
}

main();

// ---------------------------------------------------------------------
// Limitações conhecidas (ver relatório da tarefa pra mais detalhes):
//  - Transparência: qualquer pixel com alfa < 16 é tratado como totalmente
//    transparente (viram "buraco" na grade, sem <rect>); alfa parcial em
//    pixels não-transparentes é preservado via rgba() inline, mas pixels
//    semitransparentes na borda de uma célula são arredondados pelo valor
//    do pixel central amostrado, não pela média da célula inteira.
//  - Detecção de célula: heurística por MDC das posições de transição de
//    cor; pode superestimar o tamanho da célula em grades com baixo
//    contraste entre blocos vizinhos (ex: poucas transições reais). Use
//    --cell=N pra forçar manualmente nesses casos.
//  - Retângulos: greedy "estende direita, depois embaixo", não é um
//    algoritmo ótimo de maximal-rectangles — puderam sair mais <rect> do
//    que um humano desenharia à mão (mas sempre corretos em área/posição).
//  - Semântica zero: o script não sabe o que é olho, boca, pé etc. — tudo
//    vira "pm-px" (cor dominante) ou "pm-px-detail" (demais cores, fill
//    fixo). Reclassificar visualmente é sempre trabalho manual.
//  - Formatos de PNG: só 8 bits/canal, não-interlaçado. PNG de 16 bits ou
//    interlace Adam7 são rejeitados com erro explícito (reexporte a
//    imagem).
