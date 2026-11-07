// ╔══════════════════════════════════════════════════════════╗
// ║  index-dashboard.js — PÁGINA DE INICIO                  ║
// ╚══════════════════════════════════════════════════════════╝

const TIPOS = ["juegos", "peliculas", "series", "animes", "mangas", "comics", "libros"];
let todosLosItems = [];

const _getNexusUser = () => { try { return JSON.parse(localStorage.getItem("nexus_user")) || JSON.parse(sessionStorage.getItem("nexus_user")); } catch { return null; } };

function actualizarItemSilencioso(item) {
    const _u = _getNexusUser();
    if (_u && _u.rol !== "admin") {
        fetch(`/progreso/${_u.id}/${item.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ estado: item.estado, valoracion: item.valoracion, capituloActual: item.capituloActual, paginaActual: item.paginaActual, progresoManga: item.progresoManga, progreso: item.progreso, vecesCompletado: item.vecesCompletado })
        }).catch(err => console.error("Error al guardar progreso:", err));
    } else {
        fetch(`/items/${item.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item)
        }).catch(err => console.error("Error al actualizar:", err));
    }
}

async function cargarDashboard() {
    try {
        const user    = _getNexusUser();
        const esAdmin = !user || user.rol === "admin";

        const btnAnadir = document.getElementById("dash-btn-anadir");
        if (btnAnadir) btnAnadir.style.display = esAdmin ? "" : "none";

        let items;
        if (esAdmin) {
            const res = await fetch("/items");
            items = await res.json();
        } else {
            const res = await fetch(`/mi-dashboard/${user.id}`);
            items = await res.json();

            const progRes  = await fetch(`/progreso/${user.id}`);
            const progrMap = await progRes.json();

            items = items.map(item => {
                const p   = progrMap[item.id];
                const cfg = CONFIG[item.tipo] ?? {};
                return {
                    ...item,
                    estado:         p?.estado          ?? cfg.estados?.[0] ?? null,
                    valoracion:     p?.valoracion       ?? 0,
                    capituloActual: p?.capituloActual   ?? 0,
                    paginaActual:   p?.paginaActual     ?? 0,
                    vecesCompletado: p?.vecesCompletado  ?? 0,
                    progresoManga:  p?.progresoManga ? (typeof p.progresoManga === "string" ? JSON.parse(p.progresoManga) : p.progresoManga) : { capituloActual: 0 },
                    progreso:       p?.progreso       ? (typeof p.progreso === "string" ? JSON.parse(p.progreso) : p.progreso) : { temporada: 1, capitulo: 0 },
                };
            });
        }

        todosLosItems = items;
        renderStats(todosLosItems);
        ordenarDashboard();
        actualizarHeader(todosLosItems);
        actualizarContadoresSidebar(todosLosItems);
        marcarSidebarActivo();

        // Si venimos desde item.html con ?abrirItem=ID, abrir el modal de ese item automáticamente
        const abrirItemId = parseInt(new URLSearchParams(window.location.search).get("abrirItem"));
        if (!isNaN(abrirItemId)) {
            setTimeout(() => abrirModalDesdeIndex(abrirItemId), 150);
        }
    } catch (e) {
        console.error("Error al cargar dashboard:", e);
    }
}

function ordenarDashboard() {
    const sort = document.getElementById("sort-index")?.value ?? "reciente";
    let lista  = [...todosLosItems];

    if      (sort === "reciente")    lista.sort((a, b) => b.id - a.id);
    else if (sort === "antiguo")     lista.sort((a, b) => a.id - b.id);
    else if (sort === "rating-desc") lista.sort((a, b) => (b.valoracion ?? 0) - (a.valoracion ?? 0));
    else if (sort === "rating-asc")  lista.sort((a, b) => (a.valoracion ?? 0) - (b.valoracion ?? 0));
    else if (sort === "titulo")      lista.sort((a, b) => a.titulo.localeCompare(b.titulo));
    else if (sort === "categoria")   lista.sort((a, b) => TIPOS.indexOf(a.tipo) - TIPOS.indexOf(b.tipo));

    renderEnProgreso(lista, sort === "categoria");
    renderPausadosPendientes(lista, sort === "categoria");
}

function actualizarHeader(items) {
    document.getElementById("total-count").textContent      = items.length;
    document.getElementById("categorias-count").textContent = new Set(items.map(i => i.tipo)).size;
    const rated = items.filter(i => i.valoracion > 0);
    const avg   = rated.length ? (rated.reduce((s, i) => s + i.valoracion, 0) / rated.length).toFixed(1) : "—";
    document.getElementById("avg-rating").textContent = avg;
}

function actualizarContadoresSidebar(items) {
    TIPOS.forEach(tipo => {
        const el = document.getElementById(`cnt-${tipo}`);
        if (el) el.textContent = items.filter(i => i.tipo === tipo).length;
    });
}

function renderStats(items) {
    const grid = document.getElementById("stats-grid");
    grid.innerHTML = "";
    TIPOS.forEach((tipo, idx) => {
        const cfg   = CONFIG[tipo];
        const lista = items.filter(i => i.tipo === tipo);
        const comp  = lista.filter(i => cfg.estadosCompletados?.includes(i.estado)).length;
        const a = document.createElement("a");
        a.href      = `/categoria/${tipo}`;
        a.className = `stat-card d${Math.min(idx + 1, 6)}`;
        a.style.borderColor = `${cfg.color}30`;
        a.innerHTML = `
            <div class="stat-card-top" style="background:${cfg.color}25;transition:background 0.2s"></div>
            <div class="stat-card-icon">${tipoSVG(tipo, 32)}</div>
            <div class="stat-card-num" style="color:${cfg.color}">${lista.length}</div>
            <div class="stat-card-label">${cfg.label}</div>
            ${comp ? `<div style="font-size:0.68rem;color:var(--muted);margin-top:0.25rem;font-family:'JetBrains Mono',monospace">${comp} completados</div>` : ""}`;
        a.addEventListener("mouseenter", () => a.querySelector(".stat-card-top").style.background = `${cfg.color}60`);
        a.addEventListener("mouseleave", () => a.querySelector(".stat-card-top").style.background = `${cfg.color}25`);
        grid.appendChild(a);
    });
}

const ESTADOS_ACTIVOS = ["Jugando", "Viendo", "Leyendo", "Completado (jugando)"];
const ESTADOS_PAUSA   = ["Pausado", "Pendiente", "Anunciado"];

function renderConSeparadores(items) {
    let html = "", tipoActual = null, idx = 0;
    items.forEach(item => {
        if (item.tipo !== tipoActual) {
            tipoActual = item.tipo;
            const cfg  = CONFIG[item.tipo] ?? {};
            html += `<div style="grid-column:1/-1;display:flex;align-items:center;gap:0.75rem;margin-top:1.5rem;margin-bottom:0.25rem">
                ${tipoSVG(item.tipo, 18)}
                <span style="font-family:'Bebas Neue',cursive;font-size:1.1rem;letter-spacing:2px;color:${cfg.color}">${cfg.label.toUpperCase()}</span>
                <div style="flex:1;height:1px;background:${cfg.color}25"></div>
            </div>`;
        }
        html += cardHTML(item, idx++);
    });
    return html;
}

function renderEnProgreso(items, porCategoria = false) {
    const grid    = document.getElementById("recent-grid");
    const activos = items.filter(i => ESTADOS_ACTIVOS.includes(i.estado));
    document.getElementById("recent-count").textContent = `${activos.length} elementos`;
    if (!activos.length) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>Nada en progreso</h3><p>Empieza algo nuevo desde cualquier categoría.</p></div>`;
        return;
    }
    grid.innerHTML = porCategoria ? renderConSeparadores(activos) : activos.map((item, i) => cardHTML(item, i)).join("");
}

function renderPausadosPendientes(items, porCategoria = false) {
    const grid  = document.getElementById("top-grid");
    const pausa = items.filter(i => ESTADOS_PAUSA.includes(i.estado));
    if (!pausa.length) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;padding:2rem"><p style="font-size:0.875rem">No tienes elementos pausados ni pendientes.</p></div>`;
        return;
    }
    grid.innerHTML = porCategoria ? renderConSeparadores(pausa) : pausa.map((item, i) => cardHTML(item, i)).join("");
}

function cardHTML(item, idx) {
    const cfg    = CONFIG[item.tipo] ?? {};
    const color  = cfg.color ?? "#888";
    const emoji  = tipoPlaceholder(item.tipo);
      // Imagen según temporada/tomo actual
    const _imgsDash = Array.isArray(item.imagenes) ? item.imagenes : [];
    const _cfgDash  = CONFIG[item.tipo] ?? {};
    let _secIdxDash = 0;
    if (_cfgDash.usaEpisodios && item.progreso?.temporada) {
        _secIdxDash = item.progreso.temporada - 1;
    } else if (_cfgDash.usaTomos && item.tomos?.length && item.progresoManga?.capituloActual) {
        const _cap = item.progresoManga.capituloActual;
        const _ti  = item.tomos.findIndex(t => _cap >= t.capituloInicio && _cap <= t.capituloFin);
        _secIdxDash = _ti >= 0 ? _ti : 0;
    }
    const _imgDash = imgProxy(_imgsDash[_secIdxDash]) || item.imagen || null;
    const poster = _imgDash
        ? `<img src="${esc(_imgDash)}" alt="${esc(item.titulo)}" loading="lazy" onerror="this.style.display='none'">`
        : `<span class="card-poster-placeholder">${emoji}</span>`;
    const delay    = `d${Math.min(idx + 1, 6)}`;
    const valColor = valoracionColor(item.valoracion);
    const valLabel = valoracionLabel(item.valoracion);
    const rating   = item.valoracion > 0 ? `<div class="card-rating-badge" style="background:${valColor}25;color:${valColor}">${valLabel}</div>` : "";
    const _u = _getNexusUser();
    const esAdmin = !_u || _u.rol === "admin";

    return `
    <article class="card ${delay}" id="dash-card-${item.id}" onclick="abrirModalDesdeIndex(${item.id})">
      <div class="card-poster">
        ${poster}${rating}
        <div class="card-estado-bar" style="background:${color}50"></div>
      </div>
      <div class="card-info">
        <div class="card-title">${esc(item.titulo)}</div>
        <div class="card-meta">
          <div class="card-bloque">
            <div class="card-bloque-label">Estado</div>
            <span class="card-tag tag-estado">${esc(item.estado ?? "Sin estado")}</span>
          </div>
        </div>
        <div class="card-bottom"></div>
      </div>
    </article>`;
}

function marcarSidebarActivo() {
    document.querySelectorAll(".platform-btn").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("href") === "/" || btn.getAttribute("href") === "/index.html");
    });
}

async function quitarDeDashboardIndex(itemId, btn) {
    const _u = _getNexusUser();
    if (!_u) return;
    if (btn) { btn.disabled = true; btn.textContent = "..."; }
    try {
        const res = await fetch(`/mi-dashboard/${_u.id}/${itemId}`, { method: "DELETE" });
        if (res.ok) {
            todosLosItems = todosLosItems.filter(i => i.id !== itemId);
            const card = document.getElementById(`dash-card-${itemId}`);
            if (card) card.remove();
            actualizarHeader(todosLosItems);
            actualizarContadoresSidebar(todosLosItems);
            renderStats(todosLosItems);
        } else {
            if (btn) { btn.disabled = false; btn.textContent = "✕ Quitar"; }
        }
    } catch {
        if (btn) { btn.disabled = false; btn.textContent = "✕ Quitar"; }
    }
}

document.addEventListener("DOMContentLoaded", cargarDashboard);
