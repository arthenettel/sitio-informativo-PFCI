// Comportamiento del sitio: menú móvil, video del pitch, contactos y descargas.
// Los datos variables viven en assets/config.js (generado por herramientas/actualizar.py).
(function () {
  var cfg = window.PROYECTO || {};

  // Menú móvil
  var btn = document.querySelector(".menu-btn");
  var links = document.getElementById("menu");
  if (btn && links) {
    btn.addEventListener("click", function () {
      var open = links.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    });
  }

  // Video del pitch: se incrusta cuando hay un identificador de YouTube
  var video = document.querySelector("[data-video]");
  if (video && cfg.youtubeId) {
    var frame = document.createElement("iframe");
    frame.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(cfg.youtubeId) + "?rel=0";
    frame.title = "Pitch en video: Plataforma de trámites FCI";
    frame.loading = "lazy";
    frame.allow = "accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    video.innerHTML = "";
    video.appendChild(frame);
  }

  // Correos de contacto: solo se muestran si están definidos
  document.querySelectorAll("[data-contacto]").forEach(function (el) {
    var correo = (cfg.contactos || {})[el.getAttribute("data-contacto")];
    if (!correo) return;
    var a = el.querySelector("a");
    a.href = "mailto:" + correo;
    a.querySelector("span").textContent = correo;
    el.hidden = false;
  });
  var sinCorreo = document.querySelector("[data-sin-contacto]");
  if (sinCorreo) {
    var c = cfg.contactos || {};
    sinCorreo.hidden = Boolean(c.arthemisa || c.fatima || c.cesar);
  }

  // Enlaces que dependen de la configuración: activos si hay dirección, en espera si no
  document.querySelectorAll("[data-link]").forEach(function (el) {
    var url = cfg[el.getAttribute("data-link")];
    var estado = el.querySelector("[data-estado]");
    if (url) {
      el.href = url;
      if (/^https?:/.test(url)) { el.target = "_blank"; el.rel = "noopener"; }
      if (estado) estado.textContent = estado.getAttribute("data-listo") || estado.textContent;
    } else {
      el.removeAttribute("href");
      el.classList.add("pending");
      el.setAttribute("aria-disabled", "true");
    }
  });
})();

// Animaciones: aparición de bloques al llegar a ellos y conteo de cifras.
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var selector = ".section-head, .keys li, .chips .chip, .funnel-arrow, .one-place, .stat, .video, .cta, .card, .goal, .steps li, .shot, .checks li, .table-scroll, .timeline li, .deliverables li, .download, .poster-slot > *, .person, .facts > div, .logo-row, .prose";
  var items = Array.prototype.slice.call(document.querySelectorAll(selector));

  // Los listones se dibujan: cada trazo se normaliza a longitud 1
  document.querySelectorAll(".ribbons path").forEach(function (p) { p.setAttribute("pathLength", "1"); });

  function contar(el) {
    // Cuenta el primer número del texto y conserva lo que sigue («8 de 60», «17.2 %»)
    var m = /^(\d+)(\.\d+)?(.*)$/.exec(el.textContent.trim());
    if (!m) return;
    var fin = parseFloat(m[1] + (m[2] || "")), dec = m[2] ? m[2].length - 1 : 0, resto = m[3];
    var inicio = performance.now(), dur = 1300;
    (function paso(t) {
      var k = Math.min(1, (t - inicio) / dur);
      el.textContent = (fin * (1 - Math.pow(1 - k, 3))).toFixed(dec) + resto;
      if (k < 1) requestAnimationFrame(paso);
    })(inicio);
  }

  if (reduce || !("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("is-in"); });
    return;
  }

  // Escalonado: cada elemento espera un poco más que su hermano anterior
  items.forEach(function (el) {
    var hermanos = Array.prototype.filter.call(el.parentNode.children, function (h) { return h.matches(selector); });
    var i = hermanos.indexOf(el);
    el.style.setProperty("--d", Math.min(i, 7) * 70 + "ms");
  });

  var io = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target;
      el.classList.add("is-in");
      // Terminada la entrada, se quita la espera para que el hover responda al instante
      setTimeout(function () { el.style.setProperty("--d", "0ms"); }, (parseInt(el.style.getPropertyValue("--d"), 10) || 0) + 800);
      if (el.classList.contains("stat")) {
        var b = el.querySelector("b");
        if (b) setTimeout(function () { contar(b); }, parseInt(el.style.getPropertyValue("--d"), 10) || 0);
      }
      io.unobserve(el);
    });
  }, { rootMargin: "0px 0px -40px 0px", threshold: 0.05 });
  items.forEach(function (el) { io.observe(el); });
})();

// Animaciones II: titular palabra por palabra, avance de lectura, brillo e inclinación con el cursor.
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fino = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // Barra de avance de lectura bajo el encabezado
  var header = document.querySelector(".site-header");
  if (header) {
    var barra = document.createElement("div");
    barra.className = "scroll-bar";
    barra.setAttribute("aria-hidden", "true");
    header.appendChild(barra);
    var pendiente = false;
    var medir = function () {
      pendiente = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      barra.style.setProperty("--p", max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : "0");
      header.classList.toggle("scrolled", window.scrollY > 8);
    };
    window.addEventListener("scroll", function () {
      if (!pendiente) { pendiente = true; requestAnimationFrame(medir); }
    }, { passive: true });
    medir();
  }

  // Brillo que sigue al cursor dentro de las tarjetas
  if (fino) {
    document.querySelectorAll(".card, .person, a.download").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty("--mx", e.clientX - r.left + "px");
        el.style.setProperty("--my", e.clientY - r.top + "px");
      });
    });
  }

  if (reduce) return;

  // Titular: cada palabra se envuelve para animarla por separado
  document.querySelectorAll(".hero h1, .page-head h1").forEach(function (h1) {
    var n = 0;
    (function separar(nodo) {
      Array.prototype.slice.call(nodo.childNodes).forEach(function (hijo) {
        if (hijo.nodeType === 1) return separar(hijo);
        if (hijo.nodeType !== 3) return;
        var frag = document.createDocumentFragment();
        hijo.textContent.split(/(\s+)/).forEach(function (parte) {
          if (!parte) return;
          if (/^\s+$/.test(parte)) { frag.appendChild(document.createTextNode(" ")); return; }
          var w = document.createElement("span");
          w.className = "w";
          w.style.setProperty("--i", n++);
          w.textContent = parte;
          frag.appendChild(w);
        });
        nodo.replaceChild(frag, hijo);
      });
    })(h1);
  });

  // Iconos de los puntos clave: cada trazo se normaliza para poder dibujarlo
  document.querySelectorAll(".keys .icon-tile svg > *").forEach(function (t) {
    t.setAttribute("pathLength", "1");
    t.classList.add("draw");
  });

  // Inclinación en 3D del marco del prototipo y del cartel según el cursor
  if (fino) {
    document.querySelectorAll(".hero-visual, .poster-slot > a").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--ry", (x * 9).toFixed(2) + "deg");
        el.style.setProperty("--rx", (-y * 7).toFixed(2) + "deg");
      });
      el.addEventListener("pointerleave", function () {
        el.style.setProperty("--rx", "0deg");
        el.style.setProperty("--ry", "0deg");
      });
    });
  }
})();
