// ---- fantasia sazonal, "é meu aniversário?" e acessórios ambientais
// (tema escuro do sistema, modo coruja noturna): tudo puro
// classList/matchMedia em cima de opts, sem nenhuma ligação com o
// loop de locomoção — por isso sai inteiro daqui, inclusive o
// matchMedia que o tema escuro usa (themeMql fica só dentro deste
// módulo agora). ----
export function createAppearance(deps) {
  var mascot = deps.mascot;
  var opts = deps.opts;

  var COSTUMES = ["party", "winter", "halloween", "valentine"];
  function applyCostume() {
    var i;
    for (i = 0; i < COSTUMES.length; i++) mascot.classList.remove("pm-costume-" + COSTUMES[i]);
    var mode = opts.costume || "auto";
    if (mode === "none") return;
    if (mode !== "auto") {
      if (COSTUMES.indexOf(mode) !== -1) mascot.classList.add("pm-costume-" + mode);
      return;
    }
    var now = new Date();
    var mm = String(now.getMonth() + 1);
    if (mm.length < 2) mm = "0" + mm;
    var dd = String(now.getDate());
    if (dd.length < 2) dd = "0" + dd;
    if (opts.birthday && opts.birthday === mm + "-" + dd) {
      mascot.classList.add("pm-costume-party");
      return;
    }
    var month = now.getMonth() + 1;
    var day = now.getDate();
    if (month === 10 && day >= 25) {
      mascot.classList.add("pm-costume-halloween");
    } else if (month === 2 && day >= 10 && day <= 14) {
      mascot.classList.add("pm-costume-valentine");
    } else if ((month === 12 && day >= 15) || (month === 1 && day <= 5)) {
      mascot.classList.add("pm-costume-winter");
    }
  }
  applyCostume();

  function isBirthdayToday() {
    if (!opts.birthday) return false;
    var now = new Date();
    var mm = String(now.getMonth() + 1);
    if (mm.length < 2) mm = "0" + mm;
    var dd = String(now.getDate());
    if (dd.length < 2) dd = "0" + dd;
    return opts.birthday === mm + "-" + dd;
  }

  // ---- #33/#34: acessórios ambientais (não são fantasia sazonal —
  // reagem ao tema do sistema e à hora do relógio, não à data) ----
  var themeMql = null;
  function applyAmbientAccessories() {
    mascot.classList.toggle("pm-theme-dark", !!(themeMql && themeMql.matches));
    var hour = new Date().getHours();
    mascot.classList.toggle("pm-night-owl", hour >= 23 || hour < 5);
  }
  if (window.matchMedia) {
    themeMql = window.matchMedia("(prefers-color-scheme: dark)");
    applyAmbientAccessories();
    if (themeMql.addEventListener) themeMql.addEventListener("change", applyAmbientAccessories);
  } else {
    applyAmbientAccessories();
  }

  function destroy() {
    if (themeMql && themeMql.removeEventListener) themeMql.removeEventListener("change", applyAmbientAccessories);
  }

  return {
    applyAmbientAccessories: applyAmbientAccessories,
    isBirthdayToday: isBirthdayToday,
    destroy: destroy,
  };
}
