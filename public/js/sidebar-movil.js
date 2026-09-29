// ╔══════════════════════════════════════════════════════════╗
// ║  sidebar-movil.js — toggle del sidebar en móvil          ║
// ║  Usado en categoria.html y dashboard.html                ║
// ╚══════════════════════════════════════════════════════════╝
function toggleSidebarMovil() {
    const aside = document.querySelector(".layout > aside");
    if (!aside) return;
    const abierto = aside.classList.toggle("abierto");
    document.body.style.overflow = abierto ? "hidden" : "";
}

function cerrarSidebarMovil() {
    const aside = document.querySelector(".layout > aside");
    if (aside) aside.classList.remove("abierto");
    document.body.style.overflow = "";
}