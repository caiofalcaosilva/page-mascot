// ---- #easter-egg-nome: digitar o nome configurável (options.name) em
// qualquer lugar da página faz ele acenar. Mesma ideia arquitetural do
// Konami Code (konami.js) — um listener de "keydown" em document — mas
// aqui o "buffer circular dos últimos N caracteres" é literal (N = o
// tamanho do próprio nome): a cada tecla de verdade (e.key com 1
// caractere, mesma checagem que o Konami já usa pra ignorar Shift,
// Enter etc.), acrescenta ao fim e, se passou do tamanho do nome,
// descarta o(s) mais antigo(s) — então o buffer sempre contém só os
// últimos N caracteres digitados, prontos pra comparar com o nome
// inteiro a cada tecla. Diferente do Konami (que é global, um único
// listener pra toda a página, já que a sequência é fixa), este é por
// INSTÂNCIA: cada mascote pode ter um `name` diferente, então cada um
// precisa do seu próprio buffer. Sem options.name, a feature nem é
// ativada (ver guarda abaixo) — zero custo extra nesse caso. ----
export function createNameEasterEgg(deps) {
  var name = deps.name;
  var onMatch = deps.onMatch;

  if (typeof name !== "string" || !name.trim()) {
    return { destroy: function () {} };
  }
  var target = name.toLowerCase();
  var buffer = "";

  function onKeydown(e) {
    var key = e.key;
    if (typeof key !== "string" || key.length !== 1) return;
    buffer += key.toLowerCase();
    if (buffer.length > target.length) buffer = buffer.slice(buffer.length - target.length);
    if (buffer === target) {
      buffer = "";
      onMatch();
    }
  }
  document.addEventListener("keydown", onKeydown);

  function destroy() {
    document.removeEventListener("keydown", onKeydown);
  }

  return { destroy: destroy };
}
