#!/usr/bin/env node
// Minifica o page-mascot.js já montado por build.js num único arquivo
// page-mascot.min.js, pra distribuir via URL (CDN/Release do GitHub).
// terser é dependência só de build (devDependency) — o arquivo gerado
// continua sem nenhuma dependência em runtime, igual o não-minificado.
"use strict";

var fs = require("fs");
var path = require("path");
var terser = require("terser");

var ROOT = path.join(__dirname, "..");
var SRC = path.join(ROOT, "page-mascot.js");
var OUT = path.join(ROOT, "page-mascot.min.js");
var pkg = require(path.join(ROOT, "package.json"));

if (!fs.existsSync(SRC)) {
  console.error("page-mascot.js não existe — rode `npm run build` antes de minificar.");
  process.exit(1);
}

var banner = "/*! page-mascot v" + pkg.version + " | MIT License | https://github.com/caiofalcaosilva/page-mascot */";

terser
  .minify(fs.readFileSync(SRC, "utf8"), {
    compress: true,
    mangle: true,
    format: { comments: false, preamble: banner },
  })
  .then(function (result) {
    if (result.error) throw result.error;
    fs.writeFileSync(OUT, result.code);
    console.log("Minify ok: " + path.relative(ROOT, OUT) + " (" + result.code.length + " bytes).");
  })
  .catch(function (err) {
    console.error("Erro ao minificar:", err);
    process.exit(1);
  });
