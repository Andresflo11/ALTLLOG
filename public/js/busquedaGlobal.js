// ╔══════════════════════════════════════════════════════════╗
// ║  busquedaGlobal.js — BUSCADOR DEL HEADER                ║
// ╠══════════════════════════════════════════════════════════╣
// ║  El buscador que aparece en la barra superior.          ║
// ║  Busca en tiempo real mientras escribes.                ║
// ║                                                          ║
// ║  Cosas que puedes ajustar:                              ║
// ║  · Espera antes de buscar: debounceTimer (220ms)        ║
// ║  · Mínimo de letras para buscar: texto.length < 2       ║
// ║  · Máximo de resultados mostrados: items.slice(0, 8)    ║
// ╚══════════════════════════════════════════════════════════╝

(function () {
    // Obtener los elementos del DOM necesarios
    // DESPUÉS
const buscador   = document.getElementById("buscadorGlobal");
const contenedor = document.getElementById("resultadosBusqueda");
const filtroWrap    = document.getElementById("filtroBusqueda");
const filtroTexto   = document.getElementById("filtroBusqueda-texto");
const filtroDropdown = document.getElementById("filtroBusqueda-dropdown");
let   filtroValor   = "";

// Abrir/cerrar dropdown del filtro
filtroWrap?.addEventListener("click", (e) => {
    e.stopPropagation();
    const abierto = !filtroDropdown.classList.contains("oculto");
    filtroDropdown.classList.toggle("oculto");
    buscador.classList.toggle("expandido", !abierto);
    if (!abierto) posicionarDropdown();

    // En el index mover el dropdown al body para evitar problemas de z-index
    const esIndex = window.location.pathname === "/" || window.location.pathname.endsWith("index.html");
    if (esIndex && !abierto) {
        document.body.appendChild(filtroDropdown);
        filtroDropdown.style.position = "fixed";
        const rect = filtroWrap.getBoundingClientRect();
        filtroDropdown.style.top  = `${rect.bottom + 8}px`;
        filtroDropdown.style.left = `${rect.left}px`;
        filtroDropdown.style.right = "auto";
    }
});

// Reposicionar cuando el input termine su animación de expansión
buscador.addEventListener("transitionstart", () => {
    if (!filtroDropdown.classList.contains("oculto")) {
        // Actualizar posición continuamente durante la animación
        const intervalo = setInterval(() => {
            if (!filtroDropdown.classList.contains("oculto")) {
                posicionarDropdown();
            } else {
                clearInterval(intervalo);
            }
        }, 10);
        setTimeout(() => clearInterval(intervalo), 300); // parar tras 300ms (duración de la transición)
    }
});

function posicionarDropdown() {
    const esIndex = window.location.pathname === "/" || window.location.pathname.endsWith("index.html");
    if (esIndex) return; // en index lo posiciona el CSS
    const rect = filtroWrap.getBoundingClientRect();
    filtroDropdown.style.top  = `${rect.bottom + 8}px`;
    filtroDropdown.style.left = `${rect.left}px`;
}

// Seleccionar opción
filtroDropdown?.querySelectorAll(".search-filtro-opt").forEach(opt => {
    opt.addEventListener("click", (e) => {
        e.stopPropagation();
        filtroValor = opt.dataset.value;
        const svg   = opt.querySelector("svg")?.outerHTML ?? "";
const label = opt.querySelector("span")?.textContent?.trim() ?? opt.textContent.trim();
filtroTexto.innerHTML = label === "Todo"
    ? "Filtrar"
    : `${svg} ${label}`;

        // Marcar activo
        filtroDropdown.querySelectorAll(".search-filtro-opt").forEach(o => o.classList.remove("activo"));
        opt.classList.add("activo");

        filtroDropdown.classList.add("oculto");
        ejecutarBusqueda();
    });
});

document.addEventListener("click", (e) => {
    filtroDropdown?.classList.add("oculto");
    buscador.classList.remove("expandido");

    if (!buscador.contains(e.target) && !portal.contains(e.target)) {
        portal.style.display = "none";
    }
});

// Ocultar dropdowns al hacer scroll
window.addEventListener("scroll", () => {
    // Ocultar filtro dropdown
    if (!filtroDropdown.classList.contains("oculto")) {
        filtroDropdown.classList.add("oculto");
        buscador.classList.remove("expandido");
    }
    // Ocultar resultados de búsqueda
    if (portal.style.display !== "none") {
        portal.style.display = "none";
    }
}, { passive: true });

// Al hacer focus en el buscador, volver a mostrar resultados si hay texto
buscador.addEventListener("focus", () => {
    if (buscador.value.trim().length >= 2) {
        ejecutarBusqueda();
    }
});

filtroDropdown?.addEventListener("mousedown", (e) => {
    e.preventDefault();
});

filtroWrap?.addEventListener("mousedown", (e) => {
    e.preventDefault();
});

if (!buscador || !contenedor) return;

let debounceTimer;

// ── Índice de búsqueda difusa (tolera errores de tipeo) ───
let _fuseBusquedaGlobal   = null;
let _fuseBusquedaCargadoEn = 0;
const FUSE_TTL_MS = 60000; // recargar el índice cada 60s por si se añadieron items nuevos

async function _obtenerIndiceBusqueda() {
    const ahora = Date.now();
    if (_fuseBusquedaGlobal && (ahora - _fuseBusquedaCargadoEn) < FUSE_TTL_MS) return _fuseBusquedaGlobal;
    try {
        const res  = await fetch("/items");
        const data = await res.json();
        _fuseBusquedaGlobal = new Fuse(data, {
            keys: [
                { name: "titulo",      weight: 0.7 },
                { name: "titulos_alt", weight: 0.3 }
            ],
            threshold: 0.4,          // 0 = exacto, 1 = casi cualquier cosa — 0.4 tolera 1-2 letras mal
            ignoreLocation: true,    // no importa en qué parte del título esté el error
            minMatchCharLength: 2
        });
        _fuseBusquedaCargadoEn = ahora;
    } catch (e) {
        console.error("Error cargando índice de búsqueda:", e);
    }
    return _fuseBusquedaGlobal;
}

// Función central de búsqueda reutilizada por input y focus
async function ejecutarBusqueda() {
    const texto = buscador.value.trim();
    const tipo = filtroValor;
    if (texto.length < 2) { contenedor.innerHTML = ""; return; }
    try {
        const fuse = await _obtenerIndiceBusqueda();
        if (!fuse) return;
        let resultados = fuse.search(texto).map(r => r.item);
        if (tipo) resultados = resultados.filter(i => i.tipo === tipo);
        mostrarResultados(resultados);
    } catch (e) {
        console.error("Error en búsqueda global:", e);
    }
}

buscador.addEventListener("focus", ejecutarBusqueda);

buscador.addEventListener("input", function () {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(ejecutarBusqueda, 220);
});

        // Portal fijo independiente para los resultados
    const portal = document.createElement("div");
    portal.className = "search-results";
    portal.style.cssText = "position:fixed;z-index:99999;display:none";
    document.body.appendChild(portal);

    function posicionarPortal() {
        const rect = buscador.getBoundingClientRect();
        portal.style.top   = `${rect.bottom + 6}px`;
        portal.style.left  = `${rect.left}px`;
        portal.style.width = `${rect.width}px`;
    }

    function mostrarResultados(items) {
        portal.innerHTML = "";

        if (!items.length) {
            portal.innerHTML = `<div class="resultado-item" style="color:var(--muted);cursor:default">Sin resultados</div>`;
        } else {
            items.slice(0, 8).forEach(item => {
                const div = document.createElement("div");
                div.classList.add("resultado-item");

                const color    = CONFIG[item.tipo]?.color ?? "#888";
                const valColor = valoracionColor(item.valoracion);
                const valLabel = valoracionLabel(item.valoracion);

                const val = item.valoracion != null
                    ? `<span class="list-rating" style="background:${valColor}20;color:${valColor}">${valLabel}</span>`
                    : "";

                div.innerHTML = `
                    <span style="display:inline-flex;align-items:center">${tipoSVG(item.tipo, 14)}</span>
                    <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${item.titulo}</span>
                `;

                div.addEventListener("click", () => {
                    portal.style.display = "none";
                    buscador.value = "";
                    const esIndex = window.location.pathname === "/" || window.location.pathname.endsWith("index.html");
                    if (esIndex) {
                        window.location.href = `/pages/item.html?id=${item.id}`;
                        return;
                    }
                    const tipoActual = new URLSearchParams(window.location.search).get("tipo");
                    if (tipoActual === item.tipo) {
                        // Comprobar si la card está visible en la página actual
                        const cardEnDOM = document.getElementById(`card-${item.id}`);
                        if (cardEnDOM) {
                            // Está en la página actual — scroll directo
                            cardEnDOM.scrollIntoView({ behavior: "smooth", block: "center" });
                            cardEnDOM.style.outline = `2px solid ${CONFIG[item.tipo]?.color ?? "var(--accent)"}`;
                            cardEnDOM.style.outlineOffset = "3px";
                            setTimeout(() => { cardEnDOM.style.outline = ""; cardEnDOM.style.outlineOffset = ""; }, 2000);
                        } else {
                            // Está en otra página de la paginación — buscarla y navegar
                            if (typeof dataOriginal !== "undefined" && typeof catPaginaActual !== "undefined") {
                                const idx = dataOriginal.findIndex(i => i.id === item.id);
                                if (idx !== -1) {
                                    catPaginaActual = Math.floor(idx / CAT_POR_PAGINA) + 1;
                                    aplicarOrden();
                                    setTimeout(() => {
                                        const card = document.getElementById(`card-${item.id}`);
                                        if (card) {
                                            card.scrollIntoView({ behavior: "smooth", block: "center" });
                                            card.style.outline = `2px solid ${CONFIG[item.tipo]?.color ?? "var(--accent)"}`;
                                            card.style.outlineOffset = "3px";
                                            setTimeout(() => { card.style.outline = ""; card.style.outlineOffset = ""; }, 2000);
                                        }
                                    }, 150);
                                }
                            } else {
                                window.location.hash = `card-${item.id}`;
                            }
                        }
                    } else {
                        window.location.href = `/pages/categoria.html?tipo=${item.tipo}&buscarId=${item.id}`;
                    }
                });

                portal.appendChild(div);
            });
        }

        posicionarPortal();
        portal.style.display = "block";
    }
})();