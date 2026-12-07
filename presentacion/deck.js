/* Modo presentación: una lámina a la vez, a pantalla completa, con animaciones.
   Teclas: → espacio o clic = siguiente · ← = anterior · F = pantalla completa · Inicio / Fin.
   Abrir con ?imprimir para ver las 12 láminas estáticas, una debajo de otra.
   Cada lámina indica su transición de entrada con data-tr: bands, pixels, glitch, shutter, scan, zoom o terminal. */
(function () {
  var q = new URLSearchParams(location.search);
  if (q.has("imprimir")) return;

  var root = document.documentElement;
  var slides = [].slice.call(document.querySelectorAll(".slide"));
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var cur = -1, step = 0, busy = false, timers = [], fxTimers = [];
  root.classList.add("deck");

  var TARGETS = ".accent, .kick, h1, h2, .sub, .official, .logo-pill, .authors, .char, .pills, .chat li, .src, .q, .big, .cite, .ref, " +
    ".term li, .frame, .shot, .list li, .polo, .ic, thead, tbody tr, .road li, .split-label, .asks > div, .qr, .photo, p.d";

  function each(list, fn) { [].forEach.call(list, fn); }

  function words(el, inner) {
    var n = 0;
    function wrap(node) {
      each([].slice.call(node.childNodes), function (c) {
        if (c.nodeType === 3) {
          var frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(function (w) {
            if (!w.trim()) { frag.appendChild(document.createTextNode(w)); return; }
            var s = document.createElement("span");
            s.className = "w"; s.style.setProperty("--w", n++);
            if (inner) { var k = document.createElement("span"); k.textContent = w; s.appendChild(k); } else s.textContent = w;
            frag.appendChild(s);
          });
          node.replaceChild(frag, c);
        } else if (c.nodeType === 1) wrap(c);
      });
    }
    wrap(el);
  }

  // ---------- Preparación de cada lámina
  slides.forEach(function (s) {
    var all = [].slice.call(s.querySelectorAll(TARGETS));
    var targets = all.filter(function (el) {
      for (var p = el.parentElement; p && p !== s; p = p.parentElement) if (all.indexOf(p) > -1) return false;
      return true;
    });
    var counts = {}, c = 0;
    s._max = 0;
    targets.forEach(function (el) {
      var st = +(el.getAttribute("data-step") || 0);
      el._step = st;
      s._max = Math.max(s._max, st);
      counts[st] = counts[st] || 0;
      if (el.classList.contains("char")) el.style.setProperty("--c", c++); else el.style.setProperty("--i", counts[st]++);
      el.classList.add("an");
    });
    s._targets = targets;
    each(s.querySelectorAll("tbody tr"), function (tr, r) { tr.style.setProperty("--row", r); });
    each(s.querySelectorAll(".hl"), function (h, k) { h.style.setProperty("--h", k); });
    each(s.querySelectorAll(".pills span"), function (p, k) { p.style.setProperty("--n", k); });
    each(s.querySelectorAll(".bars i"), function (b, k) { b.style.setProperty("--b", k); });
    if (s.querySelector("td.own")) { s._own = true; s._max += 1; }
    var h1 = s.querySelector("h1");
    if (h1) words(h1, true);
    var fin = s.querySelector(".final");
    if (fin) words(fin, false);
  });

  // ---------- Interfaz
  function ui(tag, cls, html) { var e = document.createElement(tag); e.className = cls + " deck-ui"; if (html) e.innerHTML = html; document.body.appendChild(e); return e; }
  var bar = ui("div", "deck-bar");
  var count = ui("div", "deck-count");
  var help = ui("div", "deck-help", "<b>→</b> o clic para avanzar · <b>←</b> regresar · <b>F</b> pantalla completa");
  setTimeout(function () { help.classList.add("out"); }, 5000);

  function fit() { root.style.setProperty("--k", Math.min(innerWidth / 1920, innerHeight / 1080)); }
  addEventListener("resize", fit);
  fit();

  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  // ---------- Efectos dentro de la lámina
  function countUp(node) {
    var end = +node.getAttribute("data-count"), t0 = performance.now(), dur = 1300, s = slides[cur];
    if (reduce) return;
    (function tick(t) {
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      node.textContent = Math.round(end * e);
      if (k < 1 && slides[cur] === s) requestAnimationFrame(tick); else node.textContent = end;
    })(t0);
  }

  function playChat(s, full) {
    var msgs = [].slice.call(s.querySelectorAll(".chat li.an"));
    if (full || reduce) { msgs.forEach(function (m) { m.classList.add("on"); }); return; }
    var t = 1300;
    msgs.forEach(function (m) {
      later(function () {
        var dots = document.createElement("li");
        dots.className = "typing deck-ui" + (m.classList.contains("me") ? " me" : "");
        dots.innerHTML = "<i></i><i></i><i></i>";
        m.parentNode.insertBefore(dots, m);
        m.style.display = "none";
        later(function () { dots.remove(); m.style.display = ""; void m.offsetWidth; m.classList.add("on"); }, 850);
      }, t);
      t += 1500;
    });
  }

  function markLast(s, n) {
    each(s.querySelectorAll(".list li.last"), function (l) { l.classList.remove("last"); });
    var list = [].slice.call(s.querySelectorAll(".list li.an.on"));
    if (list.length && n > 0) list[list.length - 1].classList.add("last");
  }

  function reveal(s, n, full) {
    s._targets.forEach(function (t) {
      if (t._step !== n || t.matches(".chat li")) return;
      t.classList.add("on");
      each(t.matches("[data-count]") ? [t] : t.querySelectorAll("[data-count]"), function (c) { if (!full) later(function () { countUp(c); }, 500); });
    });
    if (n === 0 && s.querySelector(".chat")) playChat(s, full);
    if (s._own && n === s._max) s.classList.add("own-on");
    markLast(s, n);
    if (n === 0) playVideo(s, full);
  }

  // Video del prototipo dentro de la ventana (solo en pantalla; en el PDF queda la captura)
  function playVideo(s, full) {
    var fr = s.querySelector("[data-video]");
    if (!fr || reduce) return;
    var v = fr.querySelector("video");
    if (!v) {
      v = document.createElement("video");
      v.className = "deck-ui";
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto";
      v.src = fr.getAttribute("data-video");
      var barra = fr.querySelector(".bar");
      var alto = barra ? barra.offsetHeight : 0;
      v.style.top = alto + "px";
      v.style.height = "calc(100% - " + alto + "px)";
      fr.appendChild(v);
    }
    later(function () {
      v.currentTime = 0;
      var p = v.play();
      if (p && p.then) p.then(function () { v.classList.add("play"); }).catch(function () {});
    }, full ? 300 : 2000);
  }

  function conceal(s, n) {
    s._targets.forEach(function (t) { if (t._step === n) t.classList.remove("on"); });
    if (s._own && n === s._max) s.classList.remove("own-on");
    markLast(s, n - 1);
  }

  // ---------- Entrar y salir de una lámina
  function enter(i, full) {
    if (cur > -1) leave(cur);
    var s = slides[i];
    cur = i; step = 0;
    s.classList.add("cur");
    bar.style.setProperty("--p", slides.length > 1 ? i / (slides.length - 1) : 1);
    count.textContent = "0x" + (i + 1).toString(16).toUpperCase() + " / 0x" + slides.length.toString(16).toUpperCase();
    try { history.replaceState(null, "", "#" + (i + 1)); } catch (e) {}
    void s.offsetWidth;
    requestAnimationFrame(function () {
      reveal(s, 0, full);
      if (full) { for (var k = 1; k <= s._max; k++) reveal(s, k, true); step = s._max; }
    });
  }

  function leave(i) {
    var s = slides[i];
    clearTimers();
    s.classList.remove("cur", "own-on", "glitch-out", "glitch-in", "zoom-out", "zoom-in");
    each(s.querySelectorAll(".typing"), function (d) { d.remove(); });
    each(s.querySelectorAll("video"), function (v) { v.pause(); v.classList.remove("play"); });
    each(s.querySelectorAll(".chat li"), function (m) { m.style.display = ""; });
    each(s.querySelectorAll("[data-count]"), function (c) { c.textContent = c.getAttribute("data-count"); });
    each(s.querySelectorAll(".an"), function (a) { a.classList.remove("on", "last"); });
  }

  // ---------- Transiciones entre láminas
  function overlay(cls, html) {
    var o = document.createElement("div");
    o.className = "deck-fx deck-ui " + cls;
    o.innerHTML = html;
    document.body.appendChild(o);
    return o;
  }
  var FX = {
    bands: function () { return { el: overlay("fx-bands", "<i></i><i></i><i></i>"), swap: 430, end: 1120 }; },
    scan: function () { return { el: overlay("fx-scan", "<i></i><u></u><b></b>"), swap: 500, end: 1030 }; },
    shutter: function () { return { el: overlay("fx-shutter", "<i></i><i></i><b></b>"), swap: 560, end: 1080 }; },
    pixels: function () {
      var h = "";
      for (var k = 0; k < 144; k++) {
        var r = Math.random(), c = r < .06 ? " class=\"c1\"" : r < .12 ? " class=\"c2\"" : r < .18 ? " class=\"c3\"" : "";
        h += "<i" + c + " style=\"--d:" + Math.round(Math.random() * 380) + "\"></i>";
      }
      return { el: overlay("fx-pixels", h), swap: 470, end: 1420 };
    },
    terminal: function (i) {
      var n = ("0" + (i + 1)).slice(-2);
      return { el: overlay("fx-terminal", "<p>abrir lamina_" + n + ".fci</p><p>cargando [##########] 100 %</p>"), swap: 420, end: 1500 };
    },
    glitch: function () {
      var h = "", cols = ["#f4c20d", "#1c95d8", "#e8423f", "#ffffff"];
      for (var k = 0; k < 7; k++) h += "<i style=\"top:" + Math.round(Math.random() * 96) + "%;height:" + (4 + Math.round(Math.random() * 26)) + "px;background:" + cols[k % 4] + ";animation-delay:" + Math.round(Math.random() * 180) + "ms\"></i>";
      slides[cur].classList.add("glitch-out");
      return { el: overlay("fx-glitch", h), swap: 400, end: 800, inCls: "glitch-in" };
    },
    zoom: function () { slides[cur].classList.add("zoom-out"); return { el: null, swap: 400, end: 1000, inCls: "zoom-in" }; }
  };

  function endFx() {
    fxTimers.forEach(clearTimeout); fxTimers = [];
    each(document.querySelectorAll(".deck-fx"), function (o) { o.remove(); });
    busy = false;
  }

  function go(i, full) {
    if (i < 0 || i >= slides.length || i === cur) return;
    if (busy || reduce || cur === -1) { endFx(); enter(i, full); return; }
    var name = i < cur ? "zoom" : (slides[i].getAttribute("data-tr") || "bands");
    if (!FX[name]) name = "zoom";
    busy = true;
    var fx = FX[name](i);
    fxTimers.push(setTimeout(function () {
      enter(i, full);
      if (fx.inCls) { var s = slides[i]; s.classList.add(fx.inCls); fxTimers.push(setTimeout(function () { s.classList.remove(fx.inCls); }, 650)); }
    }, fx.swap));
    fxTimers.push(setTimeout(function () { if (fx.el) fx.el.remove(); busy = false; }, fx.end));
  }

  function next() {
    var s = slides[cur];
    if (busy) return;
    if (step < s._max) { step++; reveal(s, step, false); } else go(cur + 1, false);
  }
  function prev() {
    var s = slides[cur];
    if (busy) return;
    if (step > 0) { conceal(s, step); step--; } else go(cur - 1, true);
  }

  addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (k === "ArrowRight" || k === "PageDown" || k === " " || k === "Enter" || k === "ArrowDown") { e.preventDefault(); next(); }
    else if (k === "ArrowLeft" || k === "PageUp" || k === "Backspace" || k === "ArrowUp") { e.preventDefault(); prev(); }
    else if (k === "Home") go(0, false);
    else if (k === "End") go(slides.length - 1, false);
    else if (k === "f" || k === "F") { if (document.fullscreenElement) document.exitFullscreen(); else if (root.requestFullscreen) root.requestFullscreen(); }
    help.classList.add("out");
  });
  addEventListener("click", function (e) {
    if (e.target.closest("a")) return;
    if (e.clientX < innerWidth * 0.22) prev(); else next();
    help.classList.add("out");
  });
  var x0 = null;
  addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  addEventListener("touchend", function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) { if (dx < 0) next(); else prev(); }
  }, { passive: true });

  var idle;
  addEventListener("mousemove", function () {
    root.classList.remove("idle");
    clearTimeout(idle);
    idle = setTimeout(function () { root.classList.add("idle"); }, 2500);
  });

  var start = Math.min(slides.length, Math.max(1, parseInt(location.hash.slice(1), 10) || 1)) - 1;
  enter(start, q.has("completo"));
})();
