// ╔══════════════════════════════════════════════════════════╗
// ║  sidebar-colapsar.js — colapsar/expandir sidebar         ║
// ║  (estilo YouTube) en categoria.html y dashboard.html.    ║
// ║  Solo aplica en escritorio — se recuerda con             ║
// ║  localStorage entre visitas.                             ║
// ╚══════════════════════════════════════════════════════════╝
function toggleSidebarColapsado() {
    const layout = document.querySelector(".layout");
    if (!layout) return;
    const colapsado = layout.classList.toggle("sidebar-colapsado");
    localStorage.setItem("nexus_sidebar_colapsado", colapsado ? "1" : "0");
}

// Un solo botón: en escritorio colapsa a íconos, en móvil abre el panel completo
function toggleSidebar() {
    if (window.innerWidth <= 860) toggleSidebarMovil();
    else toggleSidebarColapsado();
}

document.addEventListener("DOMContentLoaded", () => {
    if (localStorage.getItem("nexus_sidebar_colapsado") === "1") {
        document.querySelector(".layout")?.classList.add("sidebar-colapsado");
    }
});