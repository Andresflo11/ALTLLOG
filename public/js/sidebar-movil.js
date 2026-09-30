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
window.addEventListener("resize", () => {
    if (window.innerWidth > 860) cerrarSidebarMovil();
});