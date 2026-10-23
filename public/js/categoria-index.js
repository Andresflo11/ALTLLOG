// ╔══════════════════════════════════════════════════════════╗
// ║  categoria-index.js — Vista explorador de categoría     ║
// ╚══════════════════════════════════════════════════════════╝

const TIPO = location.pathname.split("/").filter(Boolean)[0] || "juegos";
const CFG    = CONFIG[TIPO] || {};

document.documentElement.style.setProperty("--cat-color", CFG.color || "var(--accent)");
document.title = `ALTLLOG — ${CFG.label || TIPO}`;

let todosItems   = [];
let dashIds      = new Set();
const POR_PAGINA = 54;
let paginaActual = 1;

const filtros = {
    buscar:      "",
    generos:     new Set(),
    plataformas: new Set(),
    creador:     "",
    estadoSerie: "",
    orden:       "reciente",
    año:         null
};

// ── Definición de filtros por categoría ──────────────────
function getDefinicionFiltros() {
    const defs = [];
    if (CFG.generosOpciones?.length)
        defs.push({ id: "generos", label: "Género", tipo: "chips-multi", opciones: CFG.generosOpciones });
    if (CFG.plataformasOpciones?.length)
        defs.push({ id: "plataformas", label: CFG.usaPlataforma ? "Plataforma / Servicio" : "Formato", tipo: "chips-multi", opciones: CFG.plataformasOpciones });
    if (CFG.creadorLabel)
        defs.push({ id: "creador", label: CFG.creadorLabel, tipo: "texto", placeholder: `Buscar por ${CFG.creadorLabel.toLowerCase()}...` });
        if (CFG.usaEstadoSerie)
        defs.push({ id: "estadoSerie", label: "Estado de la obra", tipo: "chips-uno", opciones: ["En emisión","Finalizada","Temporada confirmada","Temporada sin confirmar","No se continúa","Cancelada","Publicación"] });
    return defs;
}

// ── Renderizar sidebar ────────────────────────────────────
function renderizarSidebar() {
    const cont = document.getElementById("ci-filtros-dinamicos");
    cont.innerHTML = "";
    getDefinicionFiltros().forEach(def => {
        const sec = document.createElement("div");
        sec.className = "ci-filtro-seccion";

        if (def.tipo === "chips-multi" || def.tipo === "chips-uno") {
            const opcionesPresentes = def.opciones.filter(op => todosItems.some(it => {
                if (def.id === "generos") {
                    const g = it.generos ? (Array.isArray(it.generos) ? it.generos : (() => { try { return JSON.parse(it.generos); } catch { return []; } })()) : [];
                    return g.includes(op);
                }
                if (def.id === "plataformas") return normalizarPlataformas(it.plataforma).includes(op);
                if (def.id === "estadoSerie") return it.estadoSerie === op;
                return false;
            }));
            if (!opcionesPresentes.length) return;

            sec.innerHTML = `<div class="ci-filtro-label">${def.label}</div><div class="ci-chips" id="chips-${def.id}"></div>`;
            cont.appendChild(sec);
            const chipsWrap = sec.querySelector(`#chips-${def.id}`);

            opcionesPresentes.forEach(op => {
                const chip = document.createElement("button");
                chip.className = "ci-chip";
                chip.textContent = op;
                const est = filtros[def.id];
                if (def.tipo === "chips-multi" && est instanceof Set && est.has(op)) chip.classList.add("activo");
                if (def.tipo === "chips-uno" && est === op) chip.classList.add("activo");
                chip.onclick = () => {
                    if (def.tipo === "chips-multi") {
                        filtros[def.id].has(op) ? filtros[def.id].delete(op) : filtros[def.id].add(op);
                    } else {
                        filtros[def.id] = filtros[def.id] === op ? "" : op;
                    }
                    paginaActual = 1;
                    actualizarClearBtn();
                    renderizarGrid();
                    chipsWrap.querySelectorAll(".ci-chip").forEach(c => {
                        const v = c.textContent, e2 = filtros[def.id];
                        c.classList.toggle("activo", e2 instanceof Set ? e2.has(v) : e2 === v);
                    });
                };
                chipsWrap.appendChild(chip);
            });

        } else if (def.tipo === "texto") {
            sec.innerHTML = `<div class="ci-filtro-label">${def.label}</div>
                <input class="ci-input" id="input-${def.id}" placeholder="${def.placeholder || ""}" value="${filtros[def.id] || ""}">`;
            cont.appendChild(sec);
            sec.querySelector(`#input-${def.id}`).addEventListener("input", e => {
                filtros[def.id] = e.target.value.trim().toLowerCase();
                paginaActual = 1;
                actualizarClearBtn();
                renderizarGrid();
            });
        }
    });
}

// ── Limpiar filtros ───────────────────────────────────────
function limpiarFiltros() {
    filtros.buscar = ""; filtros.generos.clear(); filtros.plataformas.clear();
    filtros.creador = ""; filtros.estadoSerie = "";
    paginaActual = 1;
    document.getElementById("ci-buscar").value = "";
    renderizarSidebar(); actualizarClearBtn(); renderizarGrid();
}

function actualizarClearBtn() {
    const hay = filtros.buscar || filtros.generos.size || filtros.plataformas.size || filtros.creador || filtros.estadoSerie;
    document.getElementById("ci-clear-btn").classList.toggle("visible", !!hay);
}

// ── Filtrar y ordenar ─────────────────────────────────────
let _fuseCategoria = null;

function filtrarItems() {
    let idsFuzzy = null;
    if (filtros.buscar) {
        if (!_fuseCategoria) {
            _fuseCategoria = new Fuse(todosItems, {
                keys: [
                    { name: "titulo",      weight: 0.7 },
                    { name: "titulos_alt", weight: 0.3 }
                ],
                threshold: 0.4,
                ignoreLocation: true,
                minMatchCharLength: 2
            });
        }
        idsFuzzy = new Set(_fuseCategoria.search(filtros.buscar).map(r => r.item.id));
    }

    return todosItems.filter(it => {
        if (idsFuzzy && !idsFuzzy.has(it.id)) return false;
        if (filtros.generos.size) {
            const g = it.generos ? (Array.isArray(it.generos) ? it.generos : (() => { try { return JSON.parse(it.generos); } catch { return []; } })()) : [];
            if (![...filtros.generos].every(gen => g.includes(gen))) return false;
        }
        if (filtros.plataformas.size) {
            if (![...filtros.plataformas].every(pl => normalizarPlataformas(it.plataforma).includes(pl))) return false;
        }
        if (filtros.creador && !it.creador?.toLowerCase().includes(filtros.creador)) return false;
        if (filtros.estadoSerie && it.estadoSerie !== filtros.estadoSerie) return false;
        return true;
    });
}

function ordenarItems(lista) {
    const copy = [...lista], o = filtros.orden;
    if (o === "titulo")      copy.sort((a,b) => (a.titulo||"").localeCompare(b.titulo||""));
    if (o === "titulo-desc") copy.sort((a,b) => (b.titulo||"").localeCompare(a.titulo||""));
    if (o === "rating-desc") copy.sort((a,b) => (b.valoracion||0) - (a.valoracion||0));
    if (o === "rating-asc")  copy.sort((a,b) => (a.valoracion||0) - (b.valoracion||0));
    if (o === "año-desc")    copy.sort((a,b) => (b.anio||0)    - (a.anio||0));
    if (o === "año-asc")     copy.sort((a,b) => (a.anio||9999) - (b.anio||9999));
    return copy;
}

// ── Paginación ────────────────────────────────────────────
function crearPaginacion(totalPags) {
    if (totalPags <= 1) return null;
    const pag = document.createElement("div");
    pag.style.cssText = "display:flex;align-items:center;justify-content:flex-end;gap:0.5rem;flex-wrap:wrap";

    const estilo = (activo) =>
        `padding:0.4rem 0.85rem;border-radius:8px;border:1px solid ${activo ? "var(--cat-color)" : "var(--border)"};background:${activo ? "color-mix(in srgb,var(--cat-color) 15%,transparent)" : "var(--surface)"};color:${activo ? "var(--cat-color)" : "var(--muted)"};font-family:'JetBrains Mono',monospace;font-size:0.72rem;cursor:${activo ? "default" : "pointer"};transition:all 0.15s`;

    const btnPrev = document.createElement("button");
    btnPrev.textContent = "←";
    btnPrev.style.cssText = estilo(false);
    btnPrev.disabled = paginaActual === 1;
    if (paginaActual === 1) btnPrev.style.opacity = "0.3";
    btnPrev.onclick = () => { paginaActual--; renderizarGrid(); window.scrollTo({top:0,behavior:"smooth"}); };
    pag.appendChild(btnPrev);

    for (let p = 1; p <= totalPags; p++) {
        if (totalPags > 7 && Math.abs(p - paginaActual) > 2 && p !== 1 && p !== totalPags) {
            if (p === 2 || p === totalPags - 1) {
                const dots = document.createElement("span");
                dots.textContent = "…";
                dots.style.cssText = "color:var(--muted);font-size:0.8rem;padding:0 0.2rem";
                pag.appendChild(dots);
            }
            continue;
        }
        const btn = document.createElement("button");
        btn.textContent = p;
        btn.style.cssText = estilo(p === paginaActual);
        if (p !== paginaActual) {
            btn.onmouseover = () => { btn.style.borderColor = "var(--cat-color)"; btn.style.color = "var(--cat-color)"; };
            btn.onmouseout  = () => { btn.style.borderColor = "var(--border)"; btn.style.color = "var(--muted)"; };
            btn.onclick = () => { paginaActual = p; renderizarGrid(); window.scrollTo({top:0,behavior:"smooth"}); };
        }
        pag.appendChild(btn);
    }

    const btnNext = document.createElement("button");
    btnNext.textContent = "→";
    btnNext.style.cssText = estilo(false);
    btnNext.disabled = paginaActual === totalPags;
    if (paginaActual === totalPags) btnNext.style.opacity = "0.3";
    btnNext.onclick = () => { paginaActual++; renderizarGrid(); window.scrollTo({top:0,behavior:"smooth"}); };
    pag.appendChild(btnNext);

    return pag;
}

// ── Cambiar pestaña de año ────────────────────────────────
function cambiarTabAñoCi(año) {
    filtros.año  = año;
    paginaActual = 1;
    renderizarGrid();
}

// ── Renderizar grid ───────────────────────────────────────
function renderizarGrid() {
    const _u         = (() => { try { return JSON.parse(localStorage.getItem("nexus_user")) || JSON.parse(sessionStorage.getItem("nexus_user")); } catch { return null; } })();
    const mostrarBtn = _u && _u.rol !== "admin";
    const listaFiltrada = ordenarItems(filtrarItems());
    let   listaFull     = listaFiltrada;

    // ── Pestañas por año (solo si se ordena por año) ──
    const wrapTabsAño = document.getElementById("ci-año-tabs");
    const porAño      = filtros.orden === "año-desc" || filtros.orden === "año-asc";
    if (wrapTabsAño) wrapTabsAño.innerHTML = "";

    if (porAño && listaFiltrada.length) {
        const grupos = {};
        listaFiltrada.forEach(it => {
            const a = it.anio ? String(it.anio) : "Sin año";
            if (!grupos[a]) grupos[a] = [];
            grupos[a].push(it);
        });

        const claves = Object.keys(grupos).sort((a, b) => {
            if (a === "Sin año") return 1;
            if (b === "Sin año") return -1;
            return filtros.orden === "año-desc" ? b - a : a - b;
        });

        if (!filtros.año || !claves.includes(filtros.año)) filtros.año = claves[0];

        if (wrapTabsAño) {
            wrapTabsAño.innerHTML = `<div class="item-tabs" style="margin-bottom:0.25rem">${
                claves.map(a => {
                    const activo = a === filtros.año;
                    return `<button class="item-tab ${activo ? "activo" : ""}"
                        style="${activo ? "background:var(--cat-color);border-color:var(--cat-color);color:#000" : ""}"
                        onclick="cambiarTabAñoCi('${a}')">${a} <span style="opacity:0.6">(${grupos[a].length})</span></button>`;
                }).join("")
            }</div>`;
        }
        listaFull = grupos[filtros.año];
    }

    const totalPags  = Math.ceil(listaFull.length / POR_PAGINA);
    paginaActual     = Math.min(paginaActual, totalPags || 1);
    const lista      = listaFull.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA);

    document.getElementById("ci-count").textContent = `${listaFiltrada.length} elemento${listaFiltrada.length !== 1 ? "s" : ""}`;

    // Paginación arriba
    const elPagArriba = document.getElementById("ci-pag-arriba");
    const elPagAbajo  = document.getElementById("ci-pag-abajo");
    if (elPagArriba) { elPagArriba.innerHTML = ""; const p = crearPaginacion(totalPags); if (p) elPagArriba.appendChild(p); }
    if (elPagAbajo)  { elPagAbajo.innerHTML  = ""; const p = crearPaginacion(totalPags); if (p) elPagAbajo.appendChild(p); }

    const grid = document.getElementById("ci-grid");
    grid.innerHTML = "";

    if (!listaFull.length) {
        const hayFiltros = filtros.buscar || filtros.generos.size || filtros.plataformas.size || filtros.creador || filtros.estadoSerie;
        grid.innerHTML = `<div class="ci-empty">
            <div class="ci-empty-icon">${tipoPlaceholder(TIPO)}</div>
            <h3>Sin resultados</h3>
            <p>${hayFiltros ? "Prueba con otros filtros." : "Esta categoría está vacía."}</p>
        </div>`;
        return;
    }

    function crearCard(it, i) {
        const card = document.createElement("div");
        card.className = "ci-card";
        card.style.animationDelay = `${Math.min(i, 12) * 30}ms`;
        card.id = `ci-card-${it.id}`;
        card.onclick = () => {
            const origen = encodeURIComponent(window.location.pathname + window.location.search);
            sessionStorage.setItem("nexus_item_origen", decodeURIComponent(origen));
            sessionStorage.setItem(`nexus_ci_pagina_${TIPO}`, paginaActual);
            sessionStorage.setItem(`nexus_ci_item_${TIPO}`, it.id);
            window.location.href = `${urlItem(it)}?origen=${origen}`;
        };

        const posterHTML = it.imagen
            ? `<img src="${esc(it.imagen)}" alt="${esc(it.titulo)}" loading="lazy">`
            : `<span>${tipoPlaceholder(TIPO)}</span>`;

        const generos = it.generos ? (Array.isArray(it.generos) ? it.generos : (() => { try { return JSON.parse(it.generos); } catch { return []; } })()) : [];
        const metaPartes = [];
        if (it.creador) metaPartes.push(it.creador);
        if (generos.length) metaPartes.push(generos[0]);
        const metaText = metaPartes.length ? `<div class="ci-card-meta"><span>${esc(metaPartes.join(" · "))}</span></div>` : "";

        card.innerHTML = `
            <div class="ci-poster">
                ${posterHTML}
                <div class="ci-poster-overlay"></div>
            </div>
            <div class="ci-card-info">
                <div class="ci-card-nombre">${esc(it.titulo || "Sin título")}</div>
                ${metaText}
            </div>`;

        if (mostrarBtn) {
            const yaAgregado = dashIds.has(it.id);
            const btn = document.createElement("button");
            btn.className = "catidx-add-btn";
            btn.title = yaAgregado ? "Ya en tu dashboard" : "Agregar a mi dashboard";
            if (yaAgregado) {
                btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round"><path d="M20 6L9 17l-5-5"/></svg>`;
                btn.style.borderColor = "#22c55e40";
                btn.style.cursor = "default";
            } else {
                btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;
                btn.onclick = async (e) => {
                    e.stopPropagation();
                    try {
                        const res = await fetch("/mi-dashboard", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({userId:_u.id, itemId:it.id}) });
                        if (res.ok) {
                            dashIds.add(it.id);
                            btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round"><path d="M20 6L9 17l-5-5"/></svg>`;
                            btn.style.borderColor = "#22c55e40"; btn.style.cursor = "default"; btn.onclick = null;
                        }
                    } catch {}
                };
            }
            card.appendChild(btn);
        }
        return card;
    }

    // Renderizar por lotes: las primeras (lo que suele caber en pantalla)
    // de inmediato, el resto en lotes vía requestAnimationFrame — así el
    // navegador no construye/decodifica 60 imágenes de golpe cuando solo
    // 15-20 son visibles al cargar.
    const LOTE_INICIAL = 18;
    const LOTE_SIGUIENTE = 18;
    let idx = 0;

    function renderLote() {
        const fin = Math.min(idx + (idx === 0 ? LOTE_INICIAL : LOTE_SIGUIENTE), lista.length);
        const frag = document.createDocumentFragment();
        for (; idx < fin; idx++) frag.appendChild(crearCard(lista[idx], idx));
        grid.appendChild(frag);
        if (idx < lista.length) requestAnimationFrame(renderLote);
    }
    renderLote();
}

// ── Toggle sidebar: escritorio oculta/muestra, móvil abre panel deslizable ──
function toggleSidebarCi() {
    if (window.innerWidth <= 860) toggleSidebarMovil();
    else toggleSidebarColapsadoCi();
}

function toggleSidebarColapsadoCi() {
    const wrap = document.querySelector(".ci-wrap");
    if (!wrap) return;
    const colapsado = wrap.classList.toggle("sidebar-colapsado");
    localStorage.setItem("nexus_ci_sidebar_colapsado", colapsado ? "1" : "0");
}

document.addEventListener("DOMContentLoaded", () => {
    if (localStorage.getItem("nexus_ci_sidebar_colapsado") === "1") {
        document.querySelector(".ci-wrap")?.classList.add("sidebar-colapsado");
    }
});

function _crearOverlaySidebarCi() {
    let overlay = document.querySelector(".sidebar-overlay");
    if (!overlay) {
        const sidebar = document.getElementById("ci-sidebar");
        overlay = document.createElement("div");
        overlay.className = "sidebar-overlay";
        overlay.onclick = cerrarSidebarMovil;
        sidebar?.parentNode?.insertBefore(overlay, sidebar);
    }
    return overlay;
}

function toggleSidebarMovil() {
    const sidebar = document.getElementById("ci-sidebar");
    if (!sidebar) return;
    const overlay = _crearOverlaySidebarCi();
    const abierto = sidebar.classList.toggle("abierto");
    overlay.classList.toggle("visible", abierto);
    document.body.style.overflow = abierto ? "hidden" : "";
}

function cerrarSidebarMovil() {
    const sidebar = document.getElementById("ci-sidebar");
    if (sidebar) sidebar.classList.remove("abierto");
    document.querySelector(".sidebar-overlay")?.classList.remove("visible");
    document.body.style.overflow = "";
}

// Si el panel móvil queda abierto y la pantalla crece a escritorio, limpiarlo
let _resizeTimerCi;
window.addEventListener("resize", () => {
    document.body.classList.add("resize-en-curso");
    clearTimeout(_resizeTimerCi);
    _resizeTimerCi = setTimeout(() => document.body.classList.remove("resize-en-curso"), 200);

    if (window.innerWidth > 860) cerrarSidebarMovil();
});

// ── Gestos táctiles: deslizar para abrir/cerrar el panel en móvil ──
(function () {
    const BORDE_ACTIVACION = 45;
    const UMBRAL_SWIPE     = 60;
    let inicioX = null, inicioY = null, arrastrando = false, modo = null;

    document.addEventListener("touchstart", (e) => {
        if (window.innerWidth > 860) return;
        const sidebar = document.getElementById("ci-sidebar");
        if (!sidebar) return;

        const x = e.touches[0].clientX;
        const abierto = sidebar.classList.contains("abierto");

        if (!abierto && x <= BORDE_ACTIVACION) modo = "abrir";
        else if (abierto) modo = "cerrar";
        else { modo = null; return; }

        inicioX = x;
        inicioY = e.touches[0].clientY;
        arrastrando = true;
    }, { passive: true });

    document.addEventListener("touchmove", (e) => {
        if (!arrastrando || inicioX === null) return;
        const sidebar = document.getElementById("ci-sidebar");
        if (!sidebar) return;

        const x = e.touches[0].clientX;
        const y = e.touches[0].clientY;
        const deltaX = x - inicioX;
        const deltaY = y - inicioY;
        if (Math.abs(deltaY) > Math.abs(deltaX)) { arrastrando = false; return; }

        const anchoPanel = sidebar.offsetWidth;

        if (modo === "abrir") {
            const overlay = _crearOverlaySidebarCi();
            sidebar.style.transition = "none";
            overlay.style.display    = "block";
            const progreso = Math.max(0, Math.min(deltaX, anchoPanel));
            sidebar.style.transform  = `translateX(${progreso - anchoPanel}px)`;
            overlay.style.opacity    = String((progreso / anchoPanel) * 0.5);
        } else if (modo === "cerrar") {
            const overlay = document.querySelector(".sidebar-overlay");
            sidebar.style.transition = "none";
            const progreso = Math.min(0, deltaX);
            sidebar.style.transform  = `translateX(${progreso}px)`;
            if (overlay) overlay.style.opacity = String(0.5 * (1 - Math.abs(progreso) / anchoPanel));
        }
    }, { passive: true });

    document.addEventListener("touchend", (e) => {
        if (!arrastrando || inicioX === null) { arrastrando = false; return; }
        const sidebar = document.getElementById("ci-sidebar");
        if (!sidebar) { arrastrando = false; return; }

        const deltaX  = (e.changedTouches[0]?.clientX ?? inicioX) - inicioX;
        const overlay = document.querySelector(".sidebar-overlay");

        sidebar.style.transition = "";
        sidebar.style.transform  = "";
        if (overlay) { overlay.style.opacity = ""; overlay.style.display = ""; }

        if (modo === "abrir" && deltaX > UMBRAL_SWIPE) toggleSidebarMovil();
        else if (modo === "cerrar" && deltaX < -UMBRAL_SWIPE) cerrarSidebarMovil();

        inicioX = null; inicioY = null; arrastrando = false; modo = null;
    });
})();

// ── Cargar datos ──────────────────────────────────────────
async function cargar() {
    try {
        const _u = (() => { try { return JSON.parse(localStorage.getItem("nexus_user")) || JSON.parse(sessionStorage.getItem("nexus_user")); } catch { return null; } })();
        todosItems = await (await fetch(`/items/${TIPO}`)).json();
        _fuseCategoria = null; // forzar reconstrucción del índice con los datos frescos
        if (_u && _u.rol !== "admin") {
            dashIds = new Set((await (await fetch(`/mi-dashboard/${_u.id}`)).json()).map(i => i.id));
        }
        document.getElementById("ci-titulo").textContent = (CFG.label || TIPO).toUpperCase();
        renderCategoriasHeader();
        renderizarSidebar();

        // ── Links a las demás categorías en el header (excluye la actual) ──
function renderCategoriasHeader() {
    const cont = document.getElementById("ci-cats-links");
    if (!cont) return;
    const TODOS = ["juegos","peliculas","series","animes","mangas","comics","libros"];
    cont.innerHTML = TODOS
        .filter(t => t !== TIPO)
        .map(t => `<a href="/${t}">${CONFIG[t]?.label ?? t}</a>`)
        .join("");
}

        const pagGuardada = sessionStorage.getItem(`nexus_ci_pagina_${TIPO}`);
        if (pagGuardada) paginaActual = parseInt(pagGuardada) || 1;

        renderizarGrid();

        const idGuardado = sessionStorage.getItem(`nexus_ci_item_${TIPO}`);
        if (idGuardado) {
            sessionStorage.removeItem(`nexus_ci_pagina_${TIPO}`);
            sessionStorage.removeItem(`nexus_ci_item_${TIPO}`);
            setTimeout(() => {
                const card = document.getElementById(`ci-card-${idGuardado}`);
                if (card) {
                    card.scrollIntoView({ behavior: "smooth", block: "center" });
                    card.style.outline = `2px solid var(--cat-color)`;
                    card.style.outlineOffset = "3px";
                    setTimeout(() => { card.style.outline = ""; card.style.outlineOffset = ""; }, 2000);
                }
            }, 150);
        }
    } catch(e) { console.error(e); }
}

// ── Eventos ───────────────────────────────────────────────
document.getElementById("ci-buscar").addEventListener("input", e => {
    filtros.buscar = e.target.value.toLowerCase();
    paginaActual = 1; actualizarClearBtn(); renderizarGrid();
});
document.getElementById("ci-orden").addEventListener("change", e => {
    filtros.orden = e.target.value;
    filtros.año   = null; // al cambiar de orden, empezar por el primer año
    paginaActual = 1; renderizarGrid();
});

window.addEventListener("pageshow", (e) => {
    if (e.persisted) cargar(); // solo recargar al volver del historial (bfcache)
});
cargar();