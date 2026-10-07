// ╔══════════════════════════════════════════════════════════╗
// ║  sidebar-movil.js — toggle del sidebar en móvil          ║
// ║  Usado en categoria.html y dashboard.html                ║
// ╚══════════════════════════════════════════════════════════╝
function _crearOverlaySidebar() {
    let overlay = document.querySelector(".sidebar-overlay");
    if (!overlay) {
        const aside = document.querySelector(".layout > aside");
        overlay = document.createElement("div");
        overlay.className = "sidebar-overlay";
        overlay.onclick = cerrarSidebarMovil;
        // Insertarlo DENTRO de .layout (antes del aside) — así comparte
        // el mismo contexto de apilamiento que el aside y su z-index
        // se compara correctamente contra él, en vez de contra todo
        // .layout desde fuera.
        aside?.parentNode?.insertBefore(overlay, aside);
    }
    return overlay;
}

function toggleSidebarMovil() {
    const layout = document.querySelector(".layout");
    const aside  = layout?.querySelector("aside");
    if (!aside) return;
    const overlay = _crearOverlaySidebar();
    const abierto = aside.classList.toggle("abierto");
    overlay.classList.toggle("visible", abierto);
    layout.classList.toggle("menu-movil-abierto", abierto);
    document.body.style.overflow = abierto ? "hidden" : "";
}

function cerrarSidebarMovil() {
    const layout = document.querySelector(".layout");
    const aside  = layout?.querySelector("aside");
    if (aside) aside.classList.remove("abierto");
    layout?.classList.remove("menu-movil-abierto");
    document.querySelector(".sidebar-overlay")?.classList.remove("visible");
    document.body.style.overflow = "";
}

// Si el panel móvil queda abierto y la pantalla crece a tamaño
// escritorio, limpiar su estado — evita que las clases de móvil
// queden pegadas y descuadren el grid del layout.
let _resizeTimerSidebar;
window.addEventListener("resize", () => {
    document.body.classList.add("resize-en-curso");
    clearTimeout(_resizeTimerSidebar);
    _resizeTimerSidebar = setTimeout(() => document.body.classList.remove("resize-en-curso"), 200);

    if (window.innerWidth > 860) cerrarSidebarMovil();
});

// ── Gestos táctiles: deslizar para abrir/cerrar el panel en móvil ──
(function () {
    const BORDE_ACTIVACION = 90;  // px desde el borde izquierdo para empezar a abrir — lejos del gesto nativo "volver atrás"
    const UMBRAL_SWIPE     = 60;  // px mínimos de deslizamiento para completar la acción

    let inicioX = null, inicioY = null, arrastrando = false, modo = null;

    document.addEventListener("touchstart", (e) => {
        if (window.innerWidth > 860) return;
        // Con un modal abierto, el gesto lateral no debe abrir el menú
        if (document.querySelector(".modal-overlay:not(.oculto)")) return;
        const aside = document.querySelector(".layout > aside");
        if (!aside) return;

        const x = e.touches[0].clientX;
        const abierto = aside.classList.contains("abierto");

        if (!abierto && x <= BORDE_ACTIVACION) {
            modo = "abrir";
        } else if (abierto) {
            modo = "cerrar";
        } else {
            modo = null;
            return;
        }

        inicioX = x;
        inicioY = e.touches[0].clientY;
        arrastrando = true;
    }, { passive: true });

    document.addEventListener("touchmove", (e) => {
        if (!arrastrando || inicioX === null) return;
        const aside = document.querySelector(".layout > aside");
        if (!aside) return;

        const x = e.touches[0].clientX;
        const y = e.touches[0].clientY;
        const deltaX = x - inicioX;
        const deltaY = y - inicioY;

        // Si el movimiento es más vertical que horizontal, es scroll normal — ignorar
        if (Math.abs(deltaY) > Math.abs(deltaX)) { arrastrando = false; return; }

        const anchoPanel = aside.offsetWidth;

        if (modo === "abrir") {
            const overlay = _crearOverlaySidebar();
            aside.style.transition = "none";
            overlay.style.display  = "block";
            const progreso = Math.max(0, Math.min(deltaX, anchoPanel));
            aside.style.transform  = `translateX(${progreso - anchoPanel}px)`;
            overlay.style.opacity  = String((progreso / anchoPanel) * 0.5);
        } else if (modo === "cerrar") {
            const overlay = document.querySelector(".sidebar-overlay");
            aside.style.transition = "none";
            const progreso = Math.min(0, deltaX);
            aside.style.transform  = `translateX(${progreso}px)`;
            if (overlay) overlay.style.opacity = String(0.5 * (1 - Math.abs(progreso) / anchoPanel));
        }
    }, { passive: true });

    document.addEventListener("touchend", (e) => {
        if (!arrastrando || inicioX === null) { arrastrando = false; return; }
        const aside = document.querySelector(".layout > aside");
        if (!aside) { arrastrando = false; return; }

        const deltaX  = (e.changedTouches[0]?.clientX ?? inicioX) - inicioX;
        const overlay = document.querySelector(".sidebar-overlay");

        // Limpiar estilos inline del arrastre — dejar que las clases CSS controlen la posición final
        aside.style.transition = "";
        aside.style.transform  = "";
        if (overlay) { overlay.style.opacity = ""; overlay.style.display = ""; }

        if (modo === "abrir" && deltaX > UMBRAL_SWIPE) {
            toggleSidebarMovil();
        } else if (modo === "cerrar" && deltaX < -UMBRAL_SWIPE) {
            cerrarSidebarMovil();
        }

        inicioX = null; inicioY = null; arrastrando = false; modo = null;
    });
})();