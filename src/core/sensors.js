// ---- #ideias-fora-da-caixa: reações a sinais de HARDWARE/ambiente
// físico real — tudo via Web API padrão, sempre feature-detectada (no
// próprio navegador que não suportar, cada pedaço vira um no-op
// silencioso, nunca um erro) e sem jamais pedir geolocalização. Mesmo
// padrão deps-injection de proximity.js/impact-effects.js/awareness.js. ----
export function createSensorReactions(deps) {
  var mascot = deps.mascot;
  var STATE = deps.STATE;
  var getState = deps.getState;
  var isResting = deps.isResting;
  var bubble = deps.bubble;
  var dict = deps.dict;
  var randomFrom = deps.randomFrom;
  var playStumble = deps.playStumble;

  function canReact() {
    return getState() === STATE.WALKING && !isResting() && !document.hidden;
  }

  var timers = [];
  function after(fn, ms) {
    var id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }
  // ---- cada entrada guarda fn/ms junto do id pra pause()/resume()
  // poderem recriar o setInterval depois de pausado (ver #26-viewport
  // em mascot.js) — sem isso, esses timers continuavam rodando com a
  // instância escondida/fora da tela, e podiam inclusive religar de
  // volta um AudioContext que o próprio pause() tinha suspendido
  // (bubble.queue()/tone() chamam ensureAudio(), que faz resume()). ----
  var intervals = [];
  function every(fn, ms) {
    var entry = { fn: fn, ms: ms, id: setInterval(fn, ms) };
    intervals.push(entry);
    return entry.id;
  }
  function pause() {
    for (var i = 0; i < intervals.length; i++) {
      if (intervals[i].id != null) {
        clearInterval(intervals[i].id);
        intervals[i].id = null;
      }
    }
  }
  function resume() {
    for (var i = 0; i < intervals.length; i++) {
      if (intervals[i].id == null) {
        intervals[i].id = setInterval(intervals[i].fn, intervals[i].ms);
      }
    }
  }

  // ---- #14: sabe se o ambiente está escuro (modo escuro do SO OU hora
  // local tardia/madrugada — nunca geolocalização) e "equipa" uma
  // lanterna visual (ver .pm-lantern no CSS) ----
  var darkMql = null;
  try {
    darkMql = window.matchMedia("(prefers-color-scheme: dark)");
  } catch (e) {
    /* matchMedia indisponível — segue só pela hora */
  }
  function isDarkNow() {
    var hour = new Date().getHours();
    var lateHour = hour >= 19 || hour < 6;
    return (darkMql && darkMql.matches) || lateHour;
  }
  var wasDark = false;
  function darkCheckTick() {
    var dark = isDarkNow();
    mascot.classList.toggle("pm-lantern", dark);
    if (dark && !wasDark && canReact()) {
      bubble.queue(randomFrom(dict.darkEnvironmentComment), 1800);
    }
    wasDark = dark;
  }
  darkCheckTick();
  every(darkCheckTick, 60000);
  if (darkMql && darkMql.addEventListener) darkMql.addEventListener("change", darkCheckTick);

  // ---- #15: reage a sacudida do celular (devicemotion) — tontura/
  // tropeço, reaproveitando playStumble() já existente. Em iOS 13+ o
  // navegador só entrega eventos reais depois de uma permissão pedida
  // a partir de um gesto do usuário (não dá pra pedir sozinho aqui, em
  // segundo plano) — nesses aparelhos o listener fica pendurado sem
  // nunca disparar, de forma inofensiva, até esse gesto acontecer em
  // outro lugar do app. Em Android funciona direto, sem prompt nenhum. ----
  var SHAKE_THRESHOLD = 28; // m/s² de variação entre amostras consecutivas
  var shakeCooldownUntil = 0;
  var lastAccel = null;
  function onDeviceMotion(e) {
    var a = e.accelerationIncludingGravity;
    if (!a || a.x == null) return;
    if (lastAccel) {
      var delta = Math.abs(a.x - lastAccel.x) + Math.abs(a.y - lastAccel.y) + Math.abs(a.z - lastAccel.z);
      if (delta > SHAKE_THRESHOLD) {
        var now = performance.now();
        if (now >= shakeCooldownUntil && canReact()) {
          shakeCooldownUntil = now + 4000;
          if (playStumble) playStumble(true);
        }
      }
    }
    lastAccel = a;
  }
  if (window.DeviceMotionEvent) {
    window.addEventListener("devicemotion", onDeviceMotion);
  }

  // ---- #16: camuflagem de verdade — amostra a cor média de uma
  // imagem próxima (canvas 8x8, bem barato) e empresta --pm-color por
  // alguns segundos, tentando se misturar ao fundo. Imagens de outra
  // origem sem CORS liberado "sujam" o canvas (SecurityError ao ler
  // getImageData) — nesse caso simplesmente desiste em silêncio. ----
  var originalColorValue = null;
  var camouflageCooldownUntil = 0;
  function nearestBigImage() {
    var r = mascot.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var cy = r.top + r.height / 2;
    var imgs = document.querySelectorAll("img");
    var best = null;
    var bestDist = 260;
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      if (!img.complete || !img.naturalWidth) continue;
      var ir = img.getBoundingClientRect();
      if (ir.width < 24 || ir.height < 24) continue;
      var d = Math.hypot(ir.left + ir.width / 2 - cx, ir.top + ir.height / 2 - cy);
      if (d < bestDist) {
        bestDist = d;
        best = img;
      }
    }
    return best;
  }
  function tryCamouflage() {
    if (!canReact() || performance.now() < camouflageCooldownUntil) return;
    var img = nearestBigImage();
    if (!img) return;
    try {
      var canvas = document.createElement("canvas");
      canvas.width = 8;
      canvas.height = 8;
      var ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, 8, 8);
      var data = ctx.getImageData(0, 0, 8, 8).data;
      var rr = 0,
        gg = 0,
        bb = 0,
        n = 0;
      for (var p = 0; p < data.length; p += 4) {
        rr += data[p];
        gg += data[p + 1];
        bb += data[p + 2];
        n++;
      }
      rr = Math.round(rr / n);
      gg = Math.round(gg / n);
      bb = Math.round(bb / n);
      var hex =
        "#" +
        [rr, gg, bb]
          .map(function (v) {
            var s = v.toString(16);
            return s.length < 2 ? "0" + s : s;
          })
          .join("");
      if (originalColorValue == null) originalColorValue = window.getComputedStyle(mascot).getPropertyValue("--pm-color");
      camouflageCooldownUntil = performance.now() + 45000;
      mascot.style.setProperty("--pm-color", hex);
      mascot.classList.add("pm-camouflaged");
      bubble.queue(randomFrom(dict.camouflageComment), 1800);
      after(function () {
        mascot.classList.remove("pm-camouflaged");
        if (originalColorValue != null) mascot.style.setProperty("--pm-color", originalColorValue);
      }, 6000);
    } catch (e) {
      /* canvas "sujo" por imagem de outra origem sem CORS — ignora */
    }
  }
  every(tryCamouflage, 17000);

  // ---- #18: "sente" a qualidade da internet (Network Information
  // API — Chrome/Edge, feature-detectada) e deixa o andar visualmente
  // mais truncado/com soluços em conexões lentas, via classe CSS
  // (ver .pm-laggy no CSS) — puramente visual, sem nenhum texto. ----
  var connection = navigator.connection || navigator.webkitConnection || navigator.mozConnection;
  function connectionCheckTick() {
    if (!connection) return;
    var slow = connection.saveData === true || connection.effectiveType === "slow-2g" || connection.effectiveType === "2g";
    mascot.classList.toggle("pm-laggy", slow);
  }
  if (connection) {
    connectionCheckTick();
    if (connection.addEventListener) connection.addEventListener("change", connectionCheckTick);
  }

  // ---- #19: liga a energia dele na bateria REAL do dispositivo
  // (Battery API — depreciada/Chrome-only, feature-detectada) ----
  var batteryObj = null;
  function batteryCheckTick() {
    if (!batteryObj) return;
    var low = batteryObj.level < 0.2 && !batteryObj.charging;
    var wasLow = mascot.classList.contains("pm-low-battery");
    mascot.classList.toggle("pm-low-battery", low);
    if (low && !wasLow && canReact()) bubble.queue(randomFrom(dict.lowBatteryYawn), 2000);
  }
  if (navigator.getBattery) {
    navigator
      .getBattery()
      .then(function (battery) {
        batteryObj = battery;
        batteryCheckTick();
        battery.addEventListener("levelchange", batteryCheckTick);
        battery.addEventListener("chargingchange", batteryCheckTick);
      })
      .catch(function () {
        /* Battery API recusada/indisponível — segue sem esse sinal */
      });
  }

  function destroy() {
    timers.forEach(clearTimeout);
    intervals.forEach(function (entry) {
      if (entry.id != null) clearInterval(entry.id);
    });
    timers.length = 0;
    intervals.length = 0;
    if (darkMql && darkMql.removeEventListener) darkMql.removeEventListener("change", darkCheckTick);
    window.removeEventListener("devicemotion", onDeviceMotion);
    if (connection && connection.removeEventListener) connection.removeEventListener("change", connectionCheckTick);
    if (batteryObj) {
      batteryObj.removeEventListener("levelchange", batteryCheckTick);
      batteryObj.removeEventListener("chargingchange", batteryCheckTick);
    }
  }

  return {
    pause: pause,
    resume: resume,
    destroy: destroy,
  };
}
