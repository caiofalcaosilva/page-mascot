// ---- fantasia sazonal, "é meu aniversário?" e acessórios ambientais
// (tema escuro do sistema, modo coruja noturna): tudo puro
// classList/matchMedia em cima de opts, sem nenhuma ligação com o
// loop de locomoção — por isso sai inteiro daqui, inclusive o
// matchMedia que o tema escuro usa (themeMql fica só dentro deste
// módulo agora). ----
// ---- #carnaval: data da Páscoa do ano via Computus (algoritmo
// Meeus/Jones/Butcher, calendário gregoriano) — o Carnaval é sempre 47
// dias antes da Páscoa (Terça-feira de Carnaval/Mardi Gras), então a
// "janela" de sexta-feira de Carnaval (4 dias antes dessa terça) até
// quarta-feira de cinzas (1 dia depois) dá 6 dias corridos, calculados
// de novo a cada ano em vez de datas fixas como as outras fantasias.
// Extraída como função pura de módulo (não depende de `opts`/`mascot`)
// só pra poder ser testada isoladamente, no mesmo espírito das outras
// funções puras extraídas de mascot.js (ver test/). ----
export function easterDate(year) {
  var a = year % 19;
  var b = Math.floor(year / 100);
  var c = year % 100;
  var d = Math.floor(b / 4);
  var e = b % 4;
  var f = Math.floor((b + 8) / 25);
  var g = Math.floor((b - f + 1) / 3);
  var h = (19 * a + b - d - g + 15) % 30;
  var i = Math.floor(c / 4);
  var k = c % 4;
  var l = (32 + 2 * e + 2 * i - h - k) % 7;
  var m = Math.floor((a + 11 * h + 22 * l) / 451);
  var month = Math.floor((h + l - 7 * m + 114) / 31); // 3 = março, 4 = abril
  var day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}
export function isCarnivalWindow(now) {
  var easter = easterDate(now.getFullYear());
  var start = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() - 51); // sexta-feira de Carnaval
  var end = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() - 46); // quarta-feira de cinzas
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return today >= start && today <= end;
}

export function createAppearance(deps) {
  var mascot = deps.mascot;
  var opts = deps.opts;

  // ---- #decisão-carnaval/natal: ambos viraram categorias EXPLÍCITAS
  // próprias ("carnival"/"christmas"), não sub-modos de "party"/"winter"
  // ativados só por data — porque o desenho visual de cada uma é
  // diferente o bastante (máscara+confete vs. cone+pompom; laço+sino
  // vs. gorro completo) pra merecer sua própria classe CSS e seu
  // próprio valor de `costume` que também pode ser forçado o ano todo
  // (`costume: "carnival"`/`"christmas"`), exatamente como halloween/
  // valentine/etc. já funcionam. "party" continua sendo só o
  // chapéu-cone de aniversário; "winter" continua sendo o gorro
  // genérico de fim de ano pro resto do inverno que sobra fora da
  // janela mais estreita do Natal. ----
  var COSTUMES = ["party", "winter", "halloween", "valentine", "carnival", "christmas"];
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
    // Carnaval vem logo depois do aniversário na prioridade — raramente
    // (só em anos de Páscoa bem cedo) a janela de Carnaval pode tocar a
    // borda inicial da janela de Valentine (10-14 de fevereiro); nesse
    // caso raro o Carnaval vence, por ser a janela calculada (mais
    // específica daquele ano) em vez de uma data fixa de calendário.
    if (isCarnivalWindow(now)) {
      mascot.classList.add("pm-costume-carnival");
      return;
    }
    var month = now.getMonth() + 1;
    var day = now.getDate();
    if (month === 10 && day >= 25) {
      mascot.classList.add("pm-costume-halloween");
    } else if (month === 2 && day >= 10 && day <= 14) {
      mascot.classList.add("pm-costume-valentine");
    } else if (month === 12 && day >= 1 && day <= 25) {
      // Janela estreita e específica do Natal (1-25/dez) tem prioridade
      // sobre a janela genérica de inverno, que cobre só o que sobra
      // (26/dez a 5/jan) — ver tabela no README.
      mascot.classList.add("pm-costume-christmas");
    } else if ((month === 12 && day >= 26) || (month === 1 && day <= 5)) {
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
