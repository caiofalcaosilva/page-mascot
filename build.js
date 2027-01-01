#!/usr/bin/env node
// Monta page-mascot.js a partir dos módulos ES reais em src/ — sem
// nenhuma dependência externa (nem bundler, nem transpilador). Entende
// só o subconjunto de sintaxe de módulo que os arquivos em src/ usam:
//   export var NOME = ...;
//   export function NOME(...) {...}
//   import { NOME1, NOME2 } from "./caminho/relativo.js";
//   import "./caminho/relativo.js"; (efeito colateral, sem bindings)
// Resolve o grafo de imports a partir de src/index.js, ordena
// topologicamente (dependências antes de quem depende delas) e
// concatena os corpos — sem "import"/"export" — dentro do mesmo
// cabeçalho/wrapper IIFE que o arquivo publicado sempre teve.
"use strict";

var fs = require("fs");
var path = require("path");

var ROOT = __dirname;
var SRC = path.join(ROOT, "src");
var ENTRY = path.join(SRC, "index.js");
var OUT = path.join(ROOT, "page-mascot.js");
var HEADER = fs.readFileSync(path.join(SRC, "header.txt"), "utf8");

var IMPORT_NAMED_RE = /^import\s*\{[^}]*\}\s*from\s*"([^"]+)";?\s*$/;
var IMPORT_SIDE_RE = /^import\s*"([^"]+)";?\s*$/;
var EXPORT_RE = /^export (var|function) /;
// ---- #build-robustez: qualquer linha que COMECE com "import"/"export"
// (ignorando espaço à esquerda) mas não bata em nenhum dos 3 regexes
// acima é sintaxe de módulo que este parser não entende — hoje isso só
// aconteceria com um import quebrado em várias linhas (os regexes são
// ancorados com $ numa linha só) ou um "export {...}"/"export default"
// (não suportados, nenhum arquivo de src/ usa). Sem este guard, a linha
// cairia direto no bundle como está, virando um "import"/"export"
// léxico dentro da IIFE final — SyntaxError só na hora de carregar
// page-mascot.js no navegador, sem nenhuma pista de qual arquivo/linha
// causou. Falha aqui, na hora do build, com a linha exata. ----
var UNRECOGNIZED_IMPORT_EXPORT_RE = /^\s*(import|export)\b/;

var visiting = {};
var visited = {};
var order = [];

function processFile(file) {
  var abs = path.resolve(file);
  if (visited[abs]) return;
  if (visiting[abs]) throw new Error("Import cíclico detectado em " + abs);
  visiting[abs] = true;

  var lines = fs.readFileSync(abs, "utf8").split("\n");
  var outLines = [];
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    var m = line.match(IMPORT_NAMED_RE) || line.match(IMPORT_SIDE_RE);
    if (m) {
      processFile(path.resolve(path.dirname(abs), m[1]));
      continue;
    }
    if (UNRECOGNIZED_IMPORT_EXPORT_RE.test(line) && !EXPORT_RE.test(line)) {
      throw new Error(
        "build.js não reconhece esta linha de import/export (provavelmente quebrada em " +
          "várias linhas, ou uma forma de export não suportada) em " +
          abs +
          ":" +
          (i + 1) +
          ":\n  " +
          line
      );
    }
    outLines.push(line.replace(EXPORT_RE, "$1 "));
  }

  visiting[abs] = false;
  visited[abs] = true;
  order.push({ file: abs, body: outLines.join("\n") });
}

processFile(ENTRY);

var combined = order
  .map(function (entry) {
    return entry.body
      .split("\n")
      .map(function (l) {
        return l.length ? "  " + l : l;
      })
      .join("\n");
  })
  .join("\n\n");

var output = HEADER + '(function (global) {\n  "use strict";\n\n' + combined + '\n})(window);\n';

fs.writeFileSync(OUT, output);
console.log("Build ok: " + path.relative(ROOT, OUT) + " gerado a partir de " + order.length + " arquivos de src/.");
