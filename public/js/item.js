// ╔══════════════════════════════════════════════════════════╗
// ║  item.js — layout 2 columnas (póster izq, info der)    ║
// ╚══════════════════════════════════════════════════════════╝

function esc(str) {
  return String(str ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function normalizarPlataformas(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.filter(Boolean);
  if (typeof val === "string" && val !== "null") return [val];
  return [];
}

const PLAT_COLORS = {
  "Netflix":"#e50914","Steam":"#1b2838","Prime Video":"#00a8e0",
  "Disney+":"#113ccf","HBO Max":"#5822b4","Apple TV+":"#555",
  "Crunchyroll":"#f47521","Spotify":"#1db954","YouTube":"#ff0000",
  "Epic Games":"#2d2d2d","PlayStation":"#003087","PlayStation 5":"#003087",
  "PlayStation 4":"#003087","Xbox":"#107c10","Xbox Series X/S":"#107c10",
  "Xbox One":"#107c10","Nintendo":"#e4000f","Nintendo Switch":"#e4000f", "Nintendo Switch 2":"#e4000f",
  "GOG":"#86328a","Funimation":"#410099","HIDIVE":"#00baff",
  "MangaPlus":"#e40026","Webtoon":"#00dc64","Kindle":"#ff9900",
  "Audible":"#f8991d","Kobo":"#00aee8"
};
function platColor(n) { return PLAT_COLORS[n] ?? "#6b7280"; }

const params    = new URLSearchParams(window.location.search); // sigue sirviendo para ?temporada, ?tomo, ?origen
const slugPath  = window.location.pathname.split("/").filter(Boolean); // [tipo, "123-titulo"]
const itemId    = parseInt(slugPath[1]); // parseInt lee los dígitos iniciales, ignora el resto del slug
let   item      = null;
let   cfg       = null;
let tabActual = 0;
let modoSaga  = "cronologico";

// ── Carga ─────────────────────────────────────────────────

async function cargarItem() {
  try {
    const res = await fetch(`/items/id/${itemId}`);
    if (!res.ok) throw new Error();
    item = await res.json();
    cfg  = CONFIG[item.tipo];
    if (!cfg) throw new Error();
    renderItem();
  } catch {
    document.getElementById("item-loading").innerHTML = `
      <div style="font-size:2.5rem">🔍</div>
      <div style="color:var(--muted)">Item no encontrado</div>
      <a href="/" style="color:var(--accent);font-size:0.82rem;margin-top:0.5rem">← Volver al inicio</a>`;
  }
}

// ── Render principal ──────────────────────────────────────

function renderItem() {
  const color = cfg.color ?? "#888";
  document.title = `ALTLLOG — ${item.titulo}`;

  // Fondo blur de fondo de página
  const bg = document.getElementById("item-bg");
  if (item.imagen) { bg.style.backgroundImage = `url('${esc(item.imagen)}')`; bg.style.opacity = "1"; }

  // Link de volver
  const itemParams = new URLSearchParams(window.location.search);
  const origenParam = itemParams.get("origen");
  if (origenParam) {
      // Origen explícito en la URL — siempre prioritario
      sessionStorage.setItem("nexus_item_origen", decodeURIComponent(origenParam));
  } else {
      // Fallback: usar referrer
      const referrer = document.referrer;
      let referrerPath = "";
      try { referrerPath = new URL(referrer, window.location.origin).pathname; } catch { referrerPath = ""; }
      const segsRef             = referrerPath.split("/").filter(Boolean);
      const esCategoriaIndexRef = segsRef.length === 1 && CONFIG[segsRef[0]];
      const esItemRef           = segsRef.length === 2 && CONFIG[segsRef[0]];
      if (referrer.includes("categoria.html") || referrer.includes("dashboard.html") || esCategoriaIndexRef) {
          sessionStorage.setItem("nexus_item_origen", referrer);
      } else if (!esItemRef) {
          sessionStorage.removeItem("nexus_item_origen");
      }
  }
  const origen = sessionStorage.getItem("nexus_item_origen");
  if (origen) {
      document.getElementById("back-btn").href = origen;
  }

  // Póster
  const poster = document.getElementById("item-poster");
  poster.style.borderColor = color;
  poster.innerHTML = item.imagen
    ? `<img src="${esc(item.imagen)}" alt="${esc(item.titulo)}">`
    : `<span>${cfg.label.split(" ")[0]}</span>`;

  renderColumnaIzquierda(color);
  renderColumnaDerecha(color);

  document.getElementById("item-loading").style.display = "none";
  document.getElementById("item-body").style.display    = "";
}

// ════════════════════════════════════════════════════════
//  COLUMNA IZQUIERDA: póster + tarjeta de info secundaria
// ════════════════════════════════════════════════════════

function renderColumnaIzquierda(color) {
  const col = document.getElementById("item-left-col");

  // Páginas debajo del póster (solo libros)
  if (cfg.usaPaginas && item.paginasTotales) {
    const paginasEl = document.createElement("div");
    paginasEl.className = "item-left-card";
    paginasEl.innerHTML = `
      <div class="item-left-card-row" style="text-align:center">
        <div class="item-left-card-label">Páginas</div>
        <span style="font-family:'Bebas Neue',cursive;font-size:1.8rem;letter-spacing:1px;color:${color};line-height:1">${item.paginasTotales}</span>
      </div>`;
    document.getElementById("item-poster").insertAdjacentElement("afterend", paginasEl);
  }

  const generos = Array.isArray(item.generos) ? [...new Set(item.generos)] : [];
  const plats   = normalizarPlataformas(item.plataforma);
  const links   = Array.isArray(item.links) ? item.links : [];

  const hayMeta = generos.length || plats.length || links.length;
  if (!hayMeta && !needsDashboard()) return;

  const card = document.createElement("div");
  card.className = "item-left-card";

  // Géneros
  if (generos.length) {
    const chips = generos.map(g =>
      `<span class="item-chip" style="border-color:${color}40;background:${color}0d;color:${color}">${esc(g)}</span>`
    ).join("");
    card.insertAdjacentHTML("beforeend", `
      <div class="item-left-card-row">
        <div class="item-left-card-label">Géneros</div>
        <div class="item-chips-wrap">${chips}</div>
      </div>`);
  }

  // Plataformas
  if (plats.length) {
    const chips = plats.map(p =>
      `<span class="item-chip" style="border-color:${color}35;background:${color}08;color:${color}bb">${esc(p)}</span>`
    ).join("");
    card.insertAdjacentHTML("beforeend", `
      <div class="item-left-card-row">
        <div class="item-left-card-label">Disponible en</div>
        <div class="item-chips-wrap">${chips}</div>
      </div>`);
  }

  // Links
  if (links.length) {
    const linksHTML = links.map(l => {
      const pc = platColor(l.plataforma);
      return `<a href="${esc(l.url)}" target="_blank" rel="noopener" class="item-link-btn"
        style="--link-border:${pc}40;--link-bg:${pc}0d;--link-border-hover:${pc}70;--link-bg-hover:${pc}22;--link-dot:${pc}">
        <span class="item-link-dot"></span>
        <span style="flex:1;color:var(--text);font-weight:500">${esc(l.nombre ?? l.plataforma)}</span>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="color:var(--muted);flex-shrink:0"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
      </a>`;
    }).join("");
    card.insertAdjacentHTML("beforeend", `
      <div class="item-left-card-row">
        <div class="item-left-card-label">Dónde verlo / Dónde comprarlo</div>
        ${linksHTML}
      </div>`);
  }

  // Botones relacionados con el dashboard — según sesión y rol
  const _u = (() => { try { return JSON.parse(localStorage.getItem("nexus_user")) || JSON.parse(sessionStorage.getItem("nexus_user")); } catch { return null; } })();
  if (_u && _u.rol === "admin") {
    // Admin → lleva a categoria.html y abre el modal expandido directamente
    const urlAdmin = `/pages/categoria.html?tipo=${item.tipo}&abrirId=${item.id}`;
    col.appendChild(_crearBtnVerDashboard(color, urlAdmin, "Editar en categoría"));
  } else if (_u) {
    const wrap = document.createElement("div");
    wrap.id = "item-btn-dashboard-wrap";
    wrap.innerHTML = `<button id="item-btn-dashboard" onclick="agregarAlDashboard()"
        style="width:100%;padding:0.6rem 1rem;background:transparent;border:1px solid ${color}35;border-radius:12px;color:${color};cursor:pointer;font-size:0.8rem;display:flex;align-items:center;justify-content:center;gap:0.5rem;transition:background 0.18s;font-family:'DM Sans',sans-serif"
        onmouseover="this.style.background='${color}10'" onmouseout="this.style.background='transparent'">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        Añadir a mi dashboard</button>`;
    col.appendChild(wrap);

    // Verificar si ya está agregado — si sí, mostrar el indicador + el botón de ir al dashboard
    fetch(`/mi-dashboard/${_u.id}`).then(r => r.json()).then(dashItems => {
      if (dashItems.some(d => d.id === item.id)) {
        wrap.innerHTML = `<div style="padding:0.65rem 1rem;background:#22c55e0d;border:1px solid #22c55e35;border-radius:12px;color:#22c55e;font-size:0.8rem;display:flex;align-items:center;gap:0.5rem">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round"><path d="M20 6L9 17l-5-5"/></svg>
            Ya en tu dashboard</div>`;
        wrap.insertAdjacentElement("afterend", _crearBtnVerDashboard(color, `/dashboard.html?abrirItem=${item.id}`, "Ver en mi Dashboard"));
      }
    }).catch(() => {});
  }

  col.appendChild(card);
}

function needsDashboard() {
  try { const u = JSON.parse(localStorage.getItem("nexus_user")) || JSON.parse(sessionStorage.getItem("nexus_user")); return !!u; } catch { return false; }
}

// Botón "Ver en mi Dashboard" / "Editar en categoría" — según rol lleva a un sitio u otro
function _crearBtnVerDashboard(color, url, texto) {
  const a = document.createElement("a");
  a.href = url;
  a.id   = "item-btn-ver-dashboard";
  a.style.cssText = `width:100%;padding:0.6rem 1rem;background:${color}12;border:1px solid ${color}40;border-radius:12px;color:${color};cursor:pointer;font-size:0.8rem;display:flex;align-items:center;justify-content:center;gap:0.5rem;transition:background 0.18s;font-family:'DM Sans',sans-serif;text-decoration:none;box-sizing:border-box;margin-top:0.5rem`;
  a.onmouseover = () => { a.style.background = `${color}22`; };
  a.onmouseout  = () => { a.style.background = `${color}12`; };
  a.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
    ${texto}`;
  return a;
}

// ════════════════════════════════════════════════════════
//  COLUMNA DERECHA: título + saga + progreso + extra
// ════════════════════════════════════════════════════════

function renderColumnaDerecha(color) {
  const col = document.getElementById("item-right-col");
  col.innerHTML = "";

  // ── Cabecera: tipo + título + creador + año ───────────
  // DESPUÉS:
  const header = document.createElement("div");
  header.className = "item-header-block";

    const bloques = [];
  if (item.anio)
    bloques.push(`<div>
      <div class="item-info-label">Año de publicación</div>
      <span class="item-info-value" id="item-anio-text" style="color:${color};letter-spacing:2px">${esc(String(item.anio))}</span>
    </div>`);
    if (item.creador)
    bloques.push(`<div>
      <div class="item-info-label">${esc(cfg.creadorLabel ?? "Creador")}</div>
      <span class="item-info-value">${esc(item.creador)}</span>
    </div>`);
  if (item.estudio)
    bloques.push(`<div>
      <div class="item-info-label">Estudio</div>
      <span class="item-info-value">${esc(item.estudio)}</span>
    </div>`);
  if (item.duracion)
    bloques.push(`<div>
      <div class="item-info-label">Duración</div>
      <span class="item-info-value">${esc(item.duracion)}</span>
    </div>`);
  if (item.estadoSerie && item.estadoSerie !== "null")
    bloques.push(`<div>
      <div class="item-info-label">Estado</div>
      <span class="item-info-value">${esc(item.estadoSerie)}</span>
    </div>`);

    header.style.position = "relative";
  header.innerHTML = `
    <button type="button" id="item-dlc-volver-btn" onclick="_volverDlcOriginal()"
      style="display:none;position:absolute;top:0;right:0;padding:0.3rem 0.75rem;border-radius:7px;border:1px solid ${color}40;
      background:${color}15;color:${color};font-family:'DM Sans',sans-serif;font-size:0.75rem;
      cursor:pointer;align-items:center;gap:0.35rem;z-index:1">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
      Volver
    </button>
    <div class="item-tipo-label" style="color:${color}">
      ${tipoSVG(item.tipo, 25)}
      <span>${cfg.label.slice(2).trim()}</span>
    </div>
    <h1 class="item-titulo" id="item-titulo-text">${esc(item.titulo)}</h1>
    <div id="item-info-bloques" style="display:flex;gap:1.5rem;margin-top:0.5rem;flex-wrap:wrap">${bloques.join("")}</div>
  `;
  col.appendChild(header);

  // ── Saga ──────────────────────────────────────────────

  if (cfg.usaDlcs && item.dlcs?.length && item.tipo === "juegos") col.appendChild(buildSeccionDlcs(color));

  

  // ── Progreso ──────────────────────────────────────────
  // Si venimos desde la línea de tiempo de la saga con &temporada= o &tomo=,
  // abrir directamente esa sección en vez del punto de progreso por defecto.
  const paramTemporada = parseInt(params.get("temporada"));
  const paramTomo      = parseInt(params.get("tomo"));
  if (cfg.usaEpisodios && !isNaN(paramTemporada)) tabActual = Math.max(0, paramTemporada - 1);

  if (cfg.usaEpisodios && item.temporadas?.length)  col.appendChild(buildSeccionEpisodios(color));
  if (cfg.usaTomos && item.tomos?.length)            col.appendChild(buildSeccionManga(color, !isNaN(paramTomo) ? Math.max(0, paramTomo - 1) : undefined));
  if (cfg.usaCapitulos && item.capitulosTotales)     col.appendChild(buildSeccionCapitulos(color));

    if (cfg.usaEpisodios && !isNaN(paramTemporada)) {
    _actualizarPosterItem(tabActual);
    _actualizarAnioSeccion(item.temporadas?.[tabActual]?.anio);
    _actualizarTituloSeccion(item.temporadas?.[tabActual]?.nombre);
  } else if (cfg.usaTomos && !isNaN(paramTomo)) {
    const idxTomo = Math.max(0, paramTomo - 1);
    _actualizarPosterItem(idxTomo);
    _actualizarAnioSeccion(item.tomos?.[idxTomo]?.anio);
    _actualizarTituloSeccion(item.tomos?.[idxTomo]?.nombre);
  }

  // ── Saga ──────────────────────────────────────────────
  if (item.saga) renderSeccionSaga(col, color);

  // ── DLCs (resto de categorías: después del progreso) ──
  if (cfg.usaDlcs && item.dlcs?.length && item.tipo !== "juegos") col.appendChild(buildSeccionDlcs(color));

  // ── Relacionados ──────────────────────────────────────
  if (item.relacionados?.length) col.appendChild(buildSeccionRelacionados(color));
}

// ── Saga — línea de tiempo (una fila por categoría) ────────

const _SAGA_TIPOS_ORDEN = ["juegos", "peliculas", "series", "animes", "mangas", "comics", "libros"];

async function renderSeccionSaga(col, color) {
  const sec = document.createElement("div");
  sec.className = "item-section"; sec.id = "sec-saga";
  sec.innerHTML = `
    <div class="item-saga-header">
      <div class="item-section-label" style="margin-bottom:0">
        Saga: <span style="color:${color};letter-spacing:0;font-size:0.72rem;font-weight:600">${esc(item.saga)}</span>
      </div>
       <div class="item-saga-toggle">
        <button id="saga-btn-cron" class="item-saga-btn activo"
          style="background:${color};color:#000;border-color:${color}"
          onclick="cambiarModoSaga('cronologico')">Cronológico</button>
        <button id="saga-btn-pub" class="item-saga-btn"
          onclick="cambiarModoSaga('publicacion')">Publicación</button>
      </div>
    </div>
    <div class="saga-tl-wrap" id="saga-tl-wrap">
      <div style="color:var(--muted);font-size:0.78rem;padding:0.25rem 0">Cargando línea de tiempo...</div>
    </div>`;
  col.appendChild(sec);

  try {
    const res  = await fetch(`/items`);
    const todo = await res.json();
    window._sagaCache = todo.filter(i => i.saga === item.saga);
    renderLineaTiempoSaga(window._sagaCache, color);
  } catch {
    const c = document.getElementById("saga-tl-wrap");
    if (c) c.innerHTML = `<div style="color:var(--muted);font-size:0.78rem">No se pudo cargar la saga</div>`;
  }
}

// Construye la lista de "segmentos" (una temporada, un tomo, o un item entero
// si no tiene ninguno) con su rango inicio-fin según el modo activo.
function construirSegmentosSaga(items, modo) {
  const campoIni = modo === "cronologico" ? "cronoInicio" : "pubInicio";
  const campoFin = modo === "cronologico" ? "cronoFin"    : "pubFin";
  const segmentos = [];

  items.forEach(it => {
    const cfg2 = CONFIG[it.tipo];
    if (!cfg2) return;

    if (cfg2.usaEpisodios && Array.isArray(it.temporadas) && it.temporadas.length) {
      const idxActual = it.id === item.id ? (item.progreso?.temporada ?? 1) - 1 : -1;
      it.temporadas.forEach((t, idx) => {
        const ini = t[campoIni], fin = t[campoFin];
        if (ini == null || fin == null) return;
        const label = t.tipo === "ova"      ? `OVA ${t.numero}`
                    : t.tipo === "especial" ? `Especial ${t.numero}`
                    : t.tipo === "pelicula" ? `Película ${t.numero}`
                    : t.tipo === "ona"      ? `ONA ${t.numero}`
                    : `Temp ${t.numero}`;
        segmentos.push({
          itemId: it.id, tipo: it.tipo, titulo: it.titulo,
          imagen: t.imagen || it.imagen || null,
          label, anio: t.anio ?? null,
          inicio: ini, fin: fin,
          esActual: it.id === item.id && idx === idxActual,
          seccionTipo: "temporada", seccionIdx: idx
        });
      });
    } else if (cfg2.usaTomos && Array.isArray(it.tomos) && it.tomos.length) {
      const capActualItem = it.progresoManga?.capituloActual ?? 0;
      const idxActualTomo = it.tomos.findIndex(t => capActualItem >= t.capituloInicio && capActualItem <= t.capituloFin);
      const tomoLabel = cfg2.tomoLabel ? "Vol." : "Tomo";
      it.tomos.forEach((t, idx) => {
        const ini = t[campoIni], fin = t[campoFin];
        if (ini == null || fin == null) return;
        segmentos.push({
          itemId: it.id, tipo: it.tipo, titulo: it.titulo,
          imagen: t.imagen || it.imagen || null,
          label: `${tomoLabel} ${t.numero}`, anio: t.anio ?? null,
          inicio: ini, fin: fin,
          esActual: it.id === item.id && idx === idxActualTomo,
          seccionTipo: "tomo", seccionIdx: idx
        });
      });
    } else {
      const ini = it[campoIni], fin = it[campoFin];
      if (ini == null || fin == null) return;
      segmentos.push({
        itemId: it.id, tipo: it.tipo, titulo: it.titulo,
        imagen: it.imagen || null,
        label: cfg2.label?.slice(2)?.trim() ?? it.tipo, anio: it.anio ?? null,
        inicio: ini, fin: fin,
        esActual: it.id === item.id,
        seccionTipo: null, seccionIdx: null
      });
    }
  });

  segmentos.sort((a, b) => a.inicio - b.inicio);
  segmentos.forEach((s, i) => { s._idx = i; });

  // Asignar carril dentro de cada categoría por separado — algoritmo greedy:
  // cada segmento va al primer carril libre (que ya no se solape con él).
  // Se usa "<" estricto (no "<=") para que dos entradas que EMPIEZAN en el
  // mismo punto también se consideren en conflicto — como la portada se
  // dibuja anclada al punto de inicio, compartir ese punto se ve como
  // superposición aunque técnicamente los rangos solo se "toquen".
  _SAGA_TIPOS_ORDEN.forEach(t => {
    const finesPorCarril = []; // fin del último segmento colocado en cada carril
    segmentos.filter(s => s.tipo === t).forEach(s => {
      let carril = finesPorCarril.findIndex(fin => fin < s.inicio);
      if (carril === -1) { carril = finesPorCarril.length; finesPorCarril.push(s.fin); }
      else finesPorCarril[carril] = s.fin;
      s._carril = carril;
    });
  });

  return segmentos;
}

function renderLineaTiempoSaga(items, color) {
  const wrap = document.getElementById("saga-tl-wrap");
  if (!wrap) return;

  const segmentos = construirSegmentosSaga(items, modoSaga);
  if (!segmentos.length) {
    wrap.innerHTML = `<div style="color:var(--muted);font-size:0.78rem;padding:0.25rem 0">
      Sin datos de línea de tiempo ${modoSaga === "cronologico" ? "cronológica" : "de publicación"} — añade rangos de inicio/fin al editar cada título.
    </div>`;
    return;
  }

  // Posiciones por RANKING de puntos distintos (no proporcional al valor numérico)
  // — así los huecos grandes entre puntos no separan visualmente las cards.
  const todosValores = [...new Set(segmentos.flatMap(s => [s.inicio, s.fin]))].sort((a, b) => a - b);
  const totalPos = Math.max(todosValores.length - 1, 1);
  const pct = v => (todosValores.indexOf(v) / totalPos) * 100;

  const tiposPresentes = _SAGA_TIPOS_ORDEN
    .filter(t => segmentos.some(s => s.tipo === t))
    .sort((a, b) => (a === item.tipo ? -1 : b === item.tipo ? 1 : 0));
  const LANE_H = 150; // alto vertical de cada nivel apilado

  const filasHTML = tiposPresentes.map(t => {
    const segsFila  = segmentos.filter(s => s.tipo === t);
    const cfg2      = CONFIG[t];
    const colorFila = cfg2?.color ?? color;

    // Repartir los carriles: pares → arriba de la línea, impares → abajo
    const maxCarril     = Math.max(...segsFila.map(s => s._carril));
    const levelsArriba  = Math.ceil((maxCarril + 1) / 2);
    const levelsAbajo   = Math.floor((maxCarril + 1) / 2);
    const lineY    = levelsArriba * LANE_H - 12;
    const rowHeight = LANE_H * (levelsArriba + levelsAbajo) + 18;

    const nodosHTML = segsFila.map(s => {
      const left    = pct(s.inicio);
      const width   = Math.max(pct(s.fin) - pct(s.inicio), 0.6);
      const arriba  = s._carril % 2 === 0;
      const nivel   = Math.floor(s._carril / 2);
      const posterTop = arriba
          ? lineY - 110 - nivel * LANE_H
          : lineY + 20 + nivel * LANE_H;
      const conectorTop    = arriba ? posterTop + 104 : lineY + 4;
      const conectorAltura = arriba ? Math.max(lineY - conectorTop, 4) : Math.max(posterTop - conectorTop, 4);
      const urlBase = urlItem({ id: s.itemId, tipo: s.tipo, titulo: s.titulo });
      const url = s.seccionTipo === "temporada" ? `${urlBase}?temporada=${s.seccionIdx + 1}`
                : s.seccionTipo === "tomo"       ? `${urlBase}?tomo=${s.seccionIdx + 1}`
                : urlBase;
      return `
      <div class="saga-tl-barra" style="left:${left}%;width:${width}%;top:${lineY - 2}px;background:${colorFila}"></div>
      <div class="saga-tl-connector" style="left:${left}%;top:${conectorTop}px;height:${conectorAltura}px"></div>
      <div class="saga-tl-item"
          data-seg-idx="${s._idx}" style="left:${left}%;top:${posterTop}px"
          onclick="window.location.href='${url}'">
          <div class="saga-tl-poster">
              ${s.imagen ? `<img src="${esc(s.imagen)}" alt="">` : `<span>${cfg2?.label.split(" ")[0] ?? "?"}</span>`}
              <div class="saga-tl-tag">${esc(s.label)}</div>
          </div>
      </div>`;
    }).join("");

    return `<div class="saga-tl-row" style="height:${rowHeight}px">
        <div class="saga-tl-row-label" style="color:${colorFila};border-color:${colorFila}40;background:${colorFila}14">
          ${tipoSVG(t, 12)}<span>${cfg2?.label.slice(2).trim() ?? t}</span>
        </div>
        <div class="saga-tl-row-line" style="top:${lineY}px;background:${colorFila}30"></div>
        ${nodosHTML}
      </div>`;
  }).join("");

  const anchoTrack = Math.max(todosValores.length * 88, 460);
  wrap.innerHTML = `<div class="saga-tl-track" id="saga-tl-track" style="min-width:${anchoTrack}px">
    ${filasHTML}
  </div>`;

  if (modoSaga === "publicacion") {
    setTimeout(() => {
      const track = document.getElementById("saga-tl-track");
      track?.querySelectorAll(".saga-tl-anio-grupo").forEach(el => el.remove());
      tiposPresentes.forEach(t => {
        const grupos = _agruparAniosLineaTiempo(segmentos.filter(s => s.tipo === t));
        _posicionarAniosLineaTiempo(grupos);
      });
    }, 20);
  }
}

// Agrupa segmentos consecutivos (dentro del mismo carril de la misma categoría)
// que comparten año, para pintar una sola etiqueta de año centrada sobre el grupo.
function _agruparAniosLineaTiempo(segmentosFila) {
  const grupos = [];
  const carriles = [...new Set(segmentosFila.map(s => s._carril))];
  carriles.forEach(carril => {
    let actual = null;
    segmentosFila.filter(s => s._carril === carril).forEach(s => {
      if (s.anio == null) { actual = null; return; }
      if (actual && actual.anio === s.anio) actual.segmentos.push(s);
      else { actual = { anio: s.anio, segmentos: [s] }; grupos.push(actual); }
    });
  });
  return grupos;
}

// Mide las posiciones reales en pantalla de los pósters extremos de cada
// grupo de año y centra la etiqueta entre ellos.
function _posicionarAniosLineaTiempo(grupos) {
  const track = document.getElementById("saga-tl-track");
  if (!track) return;
  const trackRect = track.getBoundingClientRect();

  grupos.forEach(g => {
    const primero = track.querySelector(`[data-seg-idx="${g.segmentos[0]._idx}"] .saga-tl-poster`);
    const ultimo  = track.querySelector(`[data-seg-idx="${g.segmentos[g.segmentos.length - 1]._idx}"] .saga-tl-poster`);
    if (!primero || !ultimo) return;
    const r1 = primero.getBoundingClientRect();
    const r2 = ultimo.getBoundingClientRect();
    const centerPx = ((r1.left + r1.width / 2) + (r2.left + r2.width / 2)) / 2 - trackRect.left;
    const topPx    = r1.bottom - trackRect.top + 12;

    const label = document.createElement("div");
    label.className = "saga-tl-anio-grupo";
    label.style.left = `${centerPx}px`;
    label.style.top  = `${topPx}px`;
    label.textContent = g.anio;
    track.appendChild(label);
  });
}

function cambiarModoSaga(modo) {
  modoSaga = modo;
  const color   = cfg.color ?? "#888";
  const btnPub  = document.getElementById("saga-btn-pub");
  const btnCron = document.getElementById("saga-btn-cron");
  [btnPub, btnCron].forEach(b => { if(b){ b.classList.remove("activo"); b.style.background=""; b.style.color=""; b.style.borderColor=""; } });
  const activo = modo === "publicacion" ? btnPub : btnCron;
  if (activo) { activo.classList.add("activo"); activo.style.background=color; activo.style.color="#000"; activo.style.borderColor=color; }

  if (window._sagaCache) renderLineaTiempoSaga(window._sagaCache, color);
  else fetch(`/items`).then(r=>r.json()).then(todo => {
    window._sagaCache = todo.filter(i => i.saga === item.saga);
    renderLineaTiempoSaga(window._sagaCache, color);
  });
}

// ── Episodios ─────────────────────────────────────────────

function buildSeccionEpisodios(color) {
  const sec = document.createElement("div");
  sec.className = "item-section"; sec.id = "sec-episodios";
  sec.innerHTML = buildEpisodiosInner(color, tabActual);
  return sec;
}

function buildEpisodiosInner(color, idx) {
  const temps = item.temporadas ?? [];
  const tabsHTML = temps.map((t, i) => {
    const label = t.tipo==="ova"?`OVA ${t.numero}`:t.tipo==="especial"?`ESP ${t.numero}`:t.tipo==="pelicula"?`PEL ${t.numero}`:t.tipo==="ona"?`ONA ${t.numero}`:`T${t.numero}`;
    const a = i===idx;
    return `<button class="item-tab ${a?"activo":""}" style="${a?`background:${color};border-color:${color};color:#000`:""}" onclick="cambiarTabTemp(${i})">${label} <span style="font-size:0.54rem;opacity:0.7"></span></button>`;
  }).join("");
  const temp = temps[idx] ?? temps[0];
  const dotsHTML = temp ? Array.from({length:temp.capitulos},(_,j)=>{
    const n=j+1;
    return `<div class="item-ep-dot" title="Ep ${n}">${n}</div>`;
  }).join("") : "";
  return `<div class="item-section-label">Temporadas</div>
    <div class="item-tabs">${tabsHTML}</div>
    ${temp?`<div style="font-family:'Bebas Neue',cursive;font-size:1.1rem;letter-spacing:1px;color:${color};margin-bottom:0.6rem">
      ${temp.tipo==="ova"?`OVA ${temp.numero}`:temp.tipo==="especial"?`Especial ${temp.numero}`:temp.tipo==="pelicula"?`Película ${temp.numero}`:temp.tipo==="ona"?`ONA ${temp.numero}`:`Temporada ${temp.numero}`}
      <span style="font-family:'JetBrains Mono',monospace;font-size:0.62rem;color:var(--muted);font-weight:400;margin-left:0.4rem"></span>
    </div><div class="item-eps-grid">${dotsHTML}</div>`:""}`;
}

function cambiarTabTemp(idx) {
    tabActual = idx;
    const sec = document.getElementById("sec-episodios");
    if (!sec) return;
    sec.innerHTML = buildEpisodiosInner(cfg.color??"#888", idx);
    sec.querySelectorAll(".item-ep-dot").forEach((el, i) => el.style.setProperty("--i", i));
    // Cambiar póster, año y título según temporada
    _actualizarPosterItem(idx);
    _actualizarAnioSeccion(item.temporadas?.[idx]?.anio);
    _actualizarTituloSeccion(item.temporadas?.[idx]?.nombre);
}

// ── Manga / Tomos ─────────────────────────────────────────

function buildSeccionManga(color, tomoTabActual) {
  const tomos = item.tomos ?? [];
  // En la página de detalle siempre empezar en el primer tomo
  if (tomoTabActual === undefined) {
    tomoTabActual = 0;
  }
  const sec = document.createElement("div");
  sec.className = "item-section"; sec.id = "sec-manga";
  sec.innerHTML = buildMangaInner(color, tomoTabActual);
  return sec;
}

function buildMangaInner(color, idx) {
  const tomos      = item.tomos ?? [];
  const tomoLabel  = cfg.tomoLabel     ?? "T";
  const tomoNombre = cfg.tomoLabel     ? "Volumen" : "Tomo";
  const capLabel   = cfg.capituloLabel ?? "Capitulos";
  const secLabel   = cfg.tomoLabel     ? "Volúmenes" : "Tomos";
  const ta = tomos[idx];
  const tabsHTML = tomos.map((t,i)=>{const a=i===idx;return `<button class="item-tab ${a?"activo":""}" style="${a?`background:${color};border-color:${color};color:#000`:""}" onclick="cambiarTabTomo(${i})">${tomoLabel}${t.numero} <span style="font-size:0.54rem;opacity:0.7"></span></button>`;}).join("");
  const dotsHTML = ta ? Array.from({length: ta.capituloFin-ta.capituloInicio+1},(_,i)=>{
    const n=ta.capituloInicio+i;
    return `<div class="item-ep-dot" title="${capLabel} ${n}">${n}</div>`;
  }).join("") : "";
  return `<div class="item-section-label">${secLabel}</div><div class="item-tabs">${tabsHTML}</div>${ta?`<div style="font-family:'Bebas Neue',cursive;font-size:1.1rem;letter-spacing:1px;color:${color};margin-bottom:0.6rem">${tomoNombre} ${ta.numero}<span style="font-family:'JetBrains Mono',monospace;font-size:0.62rem;color:var(--muted);font-weight:400;margin-left:0.4rem"><div>${capLabel}</div></span></div><div class="item-eps-grid">${dotsHTML}</div>`:""}`;
}

function cambiarTabTomo(idx) {
    const sec = document.getElementById("sec-manga");
    if (!sec) return;
    sec.innerHTML = buildMangaInner(cfg.color??"#888", idx);
    sec.querySelectorAll(".item-ep-dot").forEach((el, i) => el.style.setProperty("--i", i));
    // Cambiar póster, año y título según tomo
    _actualizarPosterItem(idx);
    _actualizarAnioSeccion(item.tomos?.[idx]?.anio);
    _actualizarTituloSeccion(item.tomos?.[idx]?.nombre);
}

// ── Capítulos ─────────────────────────────────────────────

function buildSeccionCapitulos(color) {
  const sec = document.createElement("div");
  sec.className = "item-section"; sec.id = "sec-capitulos";
  sec.innerHTML = buildCapsInner(color, null);
  return sec;
}

function buildCapsInner(color, grupoIdx) {
  const total = item.capitulosTotales ?? 0;
  const GRUPO = 10, grupos = Math.ceil(total/GRUPO);
  const gi = grupoIdx ?? 0;
  const desde = gi*GRUPO+1, hasta = Math.min((gi+1)*GRUPO, total);
  const tabsHTML = grupos>1 ? Array.from({length:grupos},(_,i)=>{const d=i*GRUPO+1,h=Math.min((i+1)*GRUPO,total),a=i===gi;return `<button class="item-tab ${a?"activo":""}" style="${a?`background:${color};border-color:${color};color:#000`:""}" onclick="cambiarGrupoCaps(${i})">${d}–${h}</button>`;}).join("") : "";
  const dotsHTML = Array.from({length:hasta-desde+1},(_,i)=>{
    const n=desde+i;
    return `<div class="item-ep-dot" title="Cap. ${n}">${n}</div>`;
  }).join("");
  return `<div class="item-section-label">Capítulos — ${total} en total</div>${tabsHTML?`<div class="item-tabs">${tabsHTML}</div>`:""}<div class="item-eps-grid" id="caps-dots">${dotsHTML}</div>`;
}

function cambiarGrupoCaps(idx) {
  const sec = document.getElementById("sec-capitulos");
  if (sec) sec.innerHTML = buildCapsInner(cfg.color??"#888", idx);
}

// ── Páginas (libros) — solo número total ──────────────────

function buildSeccionPaginas(color) {
  const total = item.paginasTotales ?? 0;
  const sec = document.createElement("div");
  sec.className = "item-section";
  sec.innerHTML = `
    <div class="item-section-label">Páginas</div>
    <div class="item-paginas-stat">
      <span style="font-family:'Bebas Neue',cursive;font-size:2.4rem;letter-spacing:1px;color:${color};line-height:1">${total}</span>
      <span style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;color:var(--muted)">páginas</span>
    </div>`;
  return sec;
}

// ── DLCs ─────────────────────────────────────────────────

function buildSeccionDlcs(color) {
  const visibles = item.dlcs.filter(d =>((d.estado??"").toLowerCase().trim()));
  const sec = document.createElement("div");
  sec.className = "item-section"; sec.id = "sec-dlcs";
  if (!visibles.length) { sec.style.display="none"; return sec; }
    const rows = visibles.map((d, i) =>
    `<div class="item-dlc-row${(d.imagen || d.anio) ? " item-dlc-row-clickable" : ""}" data-dlc-idx="${i}">
      <div class="item-dlc-poster">
        ${d.imagen ? `<img src="${esc(d.imagen)}" alt="">` : "🎮"}
      </div>
      <span class="item-dlc-tipo">${esc(d.tipo??"DLC")}</span>
      <span class="item-dlc-nombre">${esc(d.nombre)}</span>
    </div>`
  ).join("");
  sec.innerHTML = `<div class="item-section-label">DLCs / Ediciones</div>${rows}`;

  sec.querySelectorAll("[data-dlc-idx]").forEach(el => {
    const d = visibles[parseInt(el.dataset.dlcIdx)];
    if (d.imagen || d.anio) el.addEventListener("click", () => _mostrarDlcSeleccionado(d.imagen, d.nombre, d.anio));
  });

  return sec;
}

// ── Relacionados ──────────────────────────────────────────

function buildSeccionRelacionados(color) {
  const sec = document.createElement("div");
  sec.className = "item-section"; sec.id = "sec-relacionados";
  sec.innerHTML = `
    <div class="item-section-label">Relacionados</div>
    <div class="item-rel-grid" id="rel-wrap">
      <div style="color:var(--muted);font-size:0.78rem;grid-column:1/-1">Cargando...</div>
    </div>`;

  fetch(`/items/bulk/${item.relacionados.join(",")}`)
    .then(r => r.json())
    .then(rels => {
      const wrap = document.getElementById("rel-wrap"); if (!wrap) return;
      if (!rels.length) { wrap.innerHTML=`<div style="color:var(--muted);font-size:0.78rem;grid-column:1/-1">Sin items relacionados</div>`; return; }
      wrap.innerHTML = rels.map(r => {
        const c2 = CONFIG[r.tipo], col2 = c2?.color??"#888";
        return `<div class="item-rel-card" style="--rel-color:${col2}"
          onclick="window.location.href='${urlItem(r)}'">
          <div class="item-rel-poster">
            ${r.imagen?`<img src="${esc(r.imagen)}" alt="">`:`<div class="item-rel-poster-ph">${c2?.label.split(" ")[0]??"?"}</div>`}
            <div class="item-rel-bar"></div>
          </div>
          <div class="item-rel-info">
            <div class="item-rel-tipo">${c2?.label.slice(2).trim()??r.tipo}</div>
            <div class="item-rel-titulo">${esc(r.titulo)}</div>
          </div>
        </div>`;
      }).join("");
    })
    .catch(() => { const w=document.getElementById("rel-wrap"); if(w) w.innerHTML=`<div style="color:var(--muted);font-size:0.78rem;grid-column:1/-1">Error cargando</div>`; });

  return sec;
}

// ── Dashboard ─────────────────────────────────────────────

async function agregarAlDashboard() {
  const _u = (() => { try { return JSON.parse(localStorage.getItem("nexus_user")) || JSON.parse(sessionStorage.getItem("nexus_user")); } catch { return null; } })();
  if (!_u) return;
  const btn = document.getElementById("item-btn-dashboard"); if (btn) btn.disabled = true;
  try {
    const res = await fetch("/mi-dashboard", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({userId:_u.id,itemId:item.id}) });
    if (res.ok) {
      const wrap = document.getElementById("item-btn-dashboard-wrap");
      if (wrap) {
        wrap.innerHTML = `<div style="padding:0.65rem 1rem;background:#22c55e0d;border:1px solid #22c55e35;border-radius:12px;color:#22c55e;font-size:0.8rem;display:flex;align-items:center;gap:0.5rem"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round"><path d="M20 6L9 17l-5-5"/></svg>Ya en tu dashboard</div>`;
        // Mostrar el botón "Ver en mi Dashboard" al instante, sin recargar
        if (!document.getElementById("item-btn-ver-dashboard")) {
          const c = cfg.color ?? "#888";
          wrap.insertAdjacentElement("afterend", _crearBtnVerDashboard(c, `/dashboard.html?abrirItem=${item.id}`, "Ver en mi Dashboard"));
        }
      }
    }
  } catch { if (btn) btn.disabled = false; }
}

// ── Actualizar póster según sección (temporada/tomo) ──────
function _actualizarPosterItem(idx) {
    const imagenes = Array.isArray(item.imagenes) ? item.imagenes : [];
    const imagen   = imagenes[idx] || item.imagen || null;
    _swapPosterPrincipal(imagen);
}

// Actualiza el título según la temporada/tomo activo. Si esa sección no
// tiene nombre propio, vuelve al título general del item.
function _actualizarTituloSeccion(nombreSeccion) {
    const tituloEl = document.getElementById("item-titulo-text");
    if (tituloEl) tituloEl.textContent = nombreSeccion || item.titulo;
}

// Actualiza el bloque de año según la temporada/tomo activo. Si esa sección
// no tiene año propio, cae de vuelta al año general del item (o quita el
// bloque si tampoco lo hay).
function _actualizarAnioSeccion(anioSeccion) {
    const anioFinal = anioSeccion ?? item.anio ?? null;
    let anioEl = document.getElementById("item-anio-text");

    if (anioFinal) {
        if (anioEl) {
            anioEl.textContent = anioFinal;
        } else {
            const cont = document.getElementById("item-info-bloques");
            if (cont) {
                const div = document.createElement("div");
                div.id = "item-anio-bloque-dinamico";
                div.innerHTML = `<div class="item-info-label">Año de publicación</div><span class="item-info-value" id="item-anio-text" style="color:${cfg.color ?? "#888"};letter-spacing:2px">${esc(String(anioFinal))}</span>`;
                cont.prepend(div);
            }
        }
    } else if (anioEl) {
        document.getElementById("item-anio-bloque-dinamico")?.remove();
    }
}

// Swap genérico del póster principal a partir de una URL directa (usado
// también por los DLCs, que no viven en el array "imagenes" indexado)
function _swapPosterPrincipal(imagen) {
    if (!imagen) return;
    const posterEl = document.getElementById("item-poster");
    const bgEl     = document.getElementById("item-bg");
    const img      = posterEl?.querySelector("img");
    if (img && img.src === imagen) return;

    const preload = new Image();
    preload.onload = () => {
        if (img) {
            img.src = imagen;
        } else if (posterEl) {
            posterEl.innerHTML = `<img src="${imagen}" alt="${item.titulo}">`;
        }
        if (bgEl) bgEl.style.backgroundImage = `url('${imagen}')`;
    };
    preload.onerror = () => {};
    preload.src = imagen;
}

// ── Ver DLC seleccionado (póster + título + año) y volver ──
let _dlcPosterOriginal  = null;
let _dlcTituloOriginal  = null;
let _dlcAnioOriginal    = null;
let _dlcAnioHabiaBloque = false;

function _mostrarDlcSeleccionado(imagen, nombre, anio) {
    const posterEl = document.getElementById("item-poster");
    if (_dlcPosterOriginal === null) {
        _dlcPosterOriginal = posterEl?.querySelector("img")?.src || item.imagen || null;
    }
    if (_dlcTituloOriginal === null) {
        _dlcTituloOriginal = document.getElementById("item-titulo-text")?.textContent || item.titulo;
    }

    if (imagen) _swapPosterPrincipal(imagen);
    const tituloEl = document.getElementById("item-titulo-text");
    if (tituloEl) tituloEl.textContent = nombre;
    const btnVolver = document.getElementById("item-dlc-volver-btn");
    if (btnVolver) btnVolver.style.display = "inline-flex";

    if (anio) {
        let anioEl = document.getElementById("item-anio-text");
        if (_dlcAnioOriginal === null) {
            _dlcAnioOriginal    = anioEl ? anioEl.textContent : null;
            _dlcAnioHabiaBloque = !!anioEl;
        }
        if (anioEl) {
            anioEl.textContent = anio;
        } else {
            const cont = document.getElementById("item-info-bloques");
            if (cont) {
                const div = document.createElement("div");
                div.id = "item-anio-bloque-dlc";
                div.innerHTML = `<div class="item-info-label">Año de publicación</div><span class="item-info-value" id="item-anio-text" style="color:${cfg.color ?? "#888"};letter-spacing:2px">${esc(String(anio))}</span>`;
                cont.prepend(div);
            }
        }
    }
}

function _volverDlcOriginal() {
    if (_dlcPosterOriginal) _swapPosterPrincipal(_dlcPosterOriginal);
    const tituloEl = document.getElementById("item-titulo-text");
    if (tituloEl && _dlcTituloOriginal) tituloEl.textContent = _dlcTituloOriginal;
    const btnVolver = document.getElementById("item-dlc-volver-btn");
    if (btnVolver) btnVolver.style.display = "none";

    if (_dlcAnioHabiaBloque) {
        const anioEl = document.getElementById("item-anio-text");
        if (anioEl && _dlcAnioOriginal !== null) anioEl.textContent = _dlcAnioOriginal;
    } else {
        document.getElementById("item-anio-bloque-dlc")?.remove();
    }

    _dlcPosterOriginal  = null;
    _dlcTituloOriginal  = null;
    _dlcAnioOriginal    = null;
    _dlcAnioHabiaBloque = false;
}

document.addEventListener("DOMContentLoaded", cargarItem);