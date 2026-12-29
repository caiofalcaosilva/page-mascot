// Teste de regressão do processo de build: copia build.js + src/ pra
// um diretório temporário, roda `node build.js` ali de verdade (igual
// o fluxo real), e confere que o page-mascot.js gerado bate
// byte-a-byte com o que já está commitado na raiz do repo — ou seja,
// que ninguém esqueceu de rodar `node build.js` depois de editar
// algo em src/ (ou editou page-mascot.js na mão, por fora do build).
// Roda numa cópia isolada (não no repo de verdade) só pra não
// sobrescrever nenhum arquivo rastreado enquanto os testes rodam.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

var __dirname = path.dirname(fileURLToPath(import.meta.url));
var REPO_ROOT = path.join(__dirname, "..");

test("node build.js regenera page-mascot.js idêntico ao já commitado, e o resultado passa em node --check", () => {
  var committed = fs.readFileSync(path.join(REPO_ROOT, "page-mascot.js"), "utf8");

  var tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "page-mascot-build-test-"));
  try {
    fs.copyFileSync(path.join(REPO_ROOT, "build.js"), path.join(tmpDir, "build.js"));
    fs.cpSync(path.join(REPO_ROOT, "src"), path.join(tmpDir, "src"), { recursive: true });

    execFileSync(process.execPath, ["build.js"], { cwd: tmpDir, stdio: "pipe" });

    var generatedPath = path.join(tmpDir, "page-mascot.js");
    assert.ok(fs.existsSync(generatedPath), "build.js devia ter gerado page-mascot.js");
    var generated = fs.readFileSync(generatedPath, "utf8");

    assert.equal(
      generated,
      committed,
      "page-mascot.js commitado está desatualizado em relação a src/ — rode `node build.js` e commite o resultado"
    );

    // node --check só verifica sintaxe (não precisa de window/document).
    execFileSync(process.execPath, ["--check", generatedPath], { stdio: "pipe" });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("build.js não introduz nenhuma dependência externa (só fs/path do próprio Node)", () => {
  var source = fs.readFileSync(path.join(REPO_ROOT, "build.js"), "utf8");
  var requireCalls = source.match(/require\(["']([^"']+)["']\)/g) || [];
  var allowed = ["fs", "path"];
  requireCalls.forEach(function (call) {
    var mod = call.match(/require\(["']([^"']+)["']\)/)[1];
    assert.ok(allowed.indexOf(mod) !== -1, "build.js não deveria depender de '" + mod + "' (zero-dependência é regra do projeto)");
  });
});
