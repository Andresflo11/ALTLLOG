// ╔══════════════════════════════════════════════════════════╗
// ║  home.js — PÁGINA DE INICIO (nuevo index)               ║
// ║  Carga todos los items y los muestra por categoría      ║
// ╚══════════════════════════════════════════════════════════╝

const HOME_TIPOS = ["juegos","peliculas","series","animes","mangas","comics","libros"];

async function cargarHome() {
  try {
    const _u = (() => { try { return JSON.parse(localStorage.getItem("nexus_user")) || JSON.parse(sessionStorage.getItem("nexus_user")); } catch { return null; } })();
    const mostrarBtn = _u && _u.rol !== "admin";

    const res   = await fetch("/items");
    const items = await res.json();

    let homeDashIds = new Set();
    if (mostrarBtn) {
      const dashRes   = await fetch(`/mi-dashboard/${_u.id}`);
      const dashItems = await dashRes.json();
      homeDashIds = new Set(dashItems.map(i => i.id));
    }

    renderHomeCategories(items, homeDashIds, _u, mostrarBtn);
  } catch(e) {
    console.error("Error cargando home:", e);
  }
}

function renderHomeCategories(items, homeDashIds = new Set(), _u = null, mostrarBtn = false) {
  const wrap = document.getElementById("home-categorias");
  wrap.innerHTML = "";

  // Limpiar fondo blur para que no se duplique al recargar
  const fondoBlur = document.getElementById("home-fondo-blur");
  if (fondoBlur) fondoBlur.innerHTML = "";

  HOME_TIPOS.forEach(tipo => {
    const cfg   = CONFIG[tipo];
    const lista = shuffleArray(items.filter(i => i.tipo === tipo)).slice(0, 55);

    const bloque = document.createElement("div");
    bloque.className = "home-cat-bloque";
    bloque.style.opacity = "0";
    bloque.style.transform = "translateY(16px)";
    bloque.style.transition = "opacity 0.5s ease, transform 0.5s ease";

    const svgIcon = tipoSVG(tipo, 18);

    bloque.innerHTML = `
      <div class="home-cat-titulo" style="--cat-color:${cfg.color}">
        ${svgIcon}
        <a href="/pages/categoria-index.html?tipo=${tipo}">${cfg.label.slice(2).toUpperCase()}</a>
      </div>
      ${lista.length === 0
        ? `<div class="home-cat-empty">Sin elementos todavía — <a href="#" onclick="abrirFormModal()" style="color:var(--accent);text-decoration:none">añadir</a></div>`
        : ``
      }
    `;

    wrap.appendChild(bloque);

    const delay = 100 + HOME_TIPOS.indexOf(tipo) * 80;
    setTimeout(() => {
      bloque.style.opacity = "1";
      bloque.style.transform = "translateY(0)";
    }, delay);

    if (lista.length > 0) {
      const trackWrap = document.createElement("div");
      trackWrap.className = "home-carrusel-wrap";
      bloque.appendChild(trackWrap);

      const track = document.createElement("div");
      track.className = "home-carrusel-track";
      trackWrap.appendChild(track);

      const _sesionHome = (() => { try { return JSON.parse(localStorage.getItem("nexus_user")) || JSON.parse(sessionStorage.getItem("nexus_user")); } catch { return null; } })();
      const _mostrarBtnHome = _sesionHome && _sesionHome.rol !== "admin";

      lista.forEach(it => {
        const card = document.createElement("div");
        card.className = "home-item-card";
        card.style.position = "relative";
        card.onclick = () => window.location.href = `/pages/item.html?id=${it.id}`;
        const posterHTML = it.imagen
          ? `<img src="${it.imagen}" alt="${it.titulo}" loading="lazy"/>`
          : cfg.label.split(' ')[0];
        card.innerHTML = `
          <div class="home-item-poster">${posterHTML}</div>
          <div class="home-item-info"><div class="home-item-titulo">${it.titulo}</div></div>
        `;

         if (mostrarBtn) {
          const yaAgregado = homeDashIds.has(it.id);
          const btnAgregar = document.createElement("button");
          btnAgregar.className = "catidx-add-btn";
          btnAgregar.title = yaAgregado ? "Ya en tu dashboard" : "Agregar a mi dashboard";

          if (yaAgregado) {
            btnAgregar.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round"><path d="M20 6L9 17l-5-5"/></svg>`;
            btnAgregar.style.borderColor = "#22c55e40";
            btnAgregar.style.cursor = "default";
          } else {
            btnAgregar.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;
            btnAgregar.onclick = async (e) => {
              e.stopPropagation();
              try {
                const res = await fetch("/mi-dashboard", {
                  method: "POST", headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ userId: _u.id, itemId: it.id })
                });
                if (res.ok) {
                  homeDashIds.add(it.id);
                  btnAgregar.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round"><path d="M20 6L9 17l-5-5"/></svg>`;
                  btnAgregar.style.borderColor = "#22c55e40";
                  btnAgregar.style.cursor = "default";
                  btnAgregar.onclick = null;
                }
              } catch { alert("Error al agregar"); }
            };
          }
          card.appendChild(btnAgregar);
        }

        track.appendChild(card);
      });

      const btnLeft = document.createElement("button");
      btnLeft.className = "home-scroll-btn home-scroll-btn-left";
      btnLeft.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`;
      let scrolleando = false;

      btnLeft.onclick = () => {
        if (scrolleando) return;
        scrolleando = true;
        track.scrollBy({ left: -1600, behavior: "smooth" });
        setTimeout(() => { scrolleando = false; }, 600);
      };
      trackWrap.insertBefore(btnLeft, track);

      const btnRight = document.createElement("button");
      btnRight.className = "home-scroll-btn home-scroll-btn-right";
      btnRight.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`;
      btnRight.onclick = () => {
        if (scrolleando) return;
        scrolleando = true;
        track.scrollBy({ left: 1600, behavior: "smooth" });
        setTimeout(() => { scrolleando = false; }, 600);
      };
      trackWrap.appendChild(btnRight);

      track.addEventListener("scroll", () => {
        btnLeft.classList.toggle("visible", track.scrollLeft > 0);
        const alFinal = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
        btnRight.classList.toggle("al-final", alFinal);
      });
    }
  });

  const todasImagenes = items.filter(i => i.imagen).map(i => i.imagen);
  renderFondoBlur(shuffleArray(todasImagenes));
}

function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function renderFondoBlur(imagenes) {
    const fondo = document.getElementById("home-fondo-blur");
    if (!fondo || !imagenes.length) return;

    // Limitar a 20 imágenes únicas aleatorias — suficiente para el fondo
    const MAX = 20;
    const muestra = shuffleArray([...new Set(imagenes)]).slice(0, MAX);
    if (!muestra.length) return;

    // Inyectar estilos de animación CSS una sola vez
    if (!document.getElementById("fondo-blur-style")) {
        const style = document.createElement("style");
        style.id = "fondo-blur-style";
        style.textContent = `
            @keyframes fondo-izq {
                0%   { transform: translateX(0); }
                100% { transform: translateX(-50%); }
            }
            @keyframes fondo-der {
                0%   { transform: translateX(-50%); }
                100% { transform: translateX(0); }
            }
            .fondo-fila-izq {
                animation: fondo-izq 40s linear infinite;
                will-change: transform;
            }
            .fondo-fila-der {
                animation: fondo-der 46s linear infinite;
                will-change: transform;
            }
        `;
        document.head.appendChild(style);
    }

    const NUM_FILAS = 4;
    const CARDS_POR_SET = muestra.length;
    fondo.innerHTML = "";

    const grid = document.createElement("div");
    grid.className = "home-fondo-grid";
    fondo.appendChild(grid);

    for (let f = 0; f < NUM_FILAS; f++) {
        const fila = document.createElement("div");
        fila.className = "home-fondo-fila " + (f % 2 === 0 ? "fondo-fila-izq" : "fondo-fila-der");

        // Solo duplicar una vez (2 sets) — el loop CSS se encarga del infinito
        const orden = shuffleArray([...muestra]);
        [...orden, ...orden].forEach(src => {
            const div = document.createElement("div");
            div.className = "home-fondo-card";
            div.style.backgroundImage = `url('${src}')`;
            fila.appendChild(div);
        });

        grid.appendChild(fila);
    }

    // Ajustar posición del fondo dinámicamente
    function ajustarAltura() {
        const padre = fondo.parentElement;
        if (!padre) return;
        const primerTitulo = document.querySelector(".home-cat-titulo");
        if (!primerTitulo) return;
        const padreRect   = padre.getBoundingClientRect();
        const tituloRect  = primerTitulo.getBoundingClientRect();
        const offsetTop   = tituloRect.bottom - padreRect.top + window.scrollY;
        fondo.style.top    = `${offsetTop}px`;
        fondo.style.bottom = "0";
        fondo.style.height = "auto";
    }

    requestAnimationFrame(() => {
        ajustarAltura();
        const ro = new ResizeObserver(ajustarAltura);
        ro.observe(fondo.parentElement);
    });
}

async function enviarFooterForm(e, tipo) {
  e.preventDefault();
  const form = e.target;
  const okEl = document.getElementById(`footer-ok-${tipo}`);
  const btn  = form.querySelector("button[type='submit']");
  btn.disabled = true;

  try {
    let url, body;

    if (tipo === "contacto") {
      url  = "/contacto";
      body = {
        nombre:  form.nombre.value.trim(),
        email:   form.email.value.trim(),
        mensaje: form.mensaje.value.trim()
      };
    } else {
      url  = "/sugerencias";
      body = {
        titulo:    form.titulo.value.trim(),
        categoria: form.categoria?.value.trim() || "",
        detalle:   form.detalle?.value.trim()   || ""
      };
    }

    const res = await fetch(url, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(body)
    });

    if (res.ok) {
      form.reset();
      if (okEl) {
        okEl.classList.add("visible");
        setTimeout(() => okEl.classList.remove("visible"), 4000);
      }
    }
  } catch { }

  btn.disabled = false;
}

document.addEventListener("DOMContentLoaded", cargarHome);