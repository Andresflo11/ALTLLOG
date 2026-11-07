// ╔══════════════════════════════════════════════════════════╗
// ║  config.js — CONFIGURACIÓN DE CATEGORÍAS                ║
// ╠══════════════════════════════════════════════════════════╣
// ║  Aquí defines cómo se comporta cada categoría.          ║
// ║  Si quieres añadir una categoría nueva, copia un        ║
// ║  bloque y cambia los valores.                           ║
// ║                                                          ║
// ║  Cada categoría tiene estas propiedades:                 ║
// ║  · label            → nombre sin emoji (aparece en UI)  ║
// ║  · color            → color hex de la categoría         ║
// ║  · estados          → lista de estados posibles         ║
// ║  · estadosCompletados → cuáles cuentan como "terminado" ║
// ║  · usalogros        → true si tiene casilla de logros   ║
// ║  · usaPlataforma    → true si tiene campo plataforma    ║
// ║  · usaEpisodios     → true si tiene temporadas/eps      ║
// ║  · usaEstadoSerie   → true si tiene "En emisión" etc.   ║
// ║  · usaCapitulos     → true si tiene capítulos (cómics)  ║
// ║  · usaPaginas       → true si tiene páginas (libros)    ║
// ║  · usaTomos         → true si tiene sistema de tomos    ║
// ╚══════════════════════════════════════════════════════════╝

const CONFIG = {

            // ── Juegos ───────────────────────────────────────────────
    juegos: {
        label:  "  Juegos",
        color:  "#7c5cfc",
        estados: ["Jugando", "Completado", "Completado (jugando)", "Abandonado", "Pausado", "Cierre de servidor", "Pendiente", "Anunciado"],
        estadosCompletados: ["Completado", "Completado (jugando)"],
        usalogros:      true,
        opcionesLogros: ["Todos completados", "Algunos completados", "En proceso", "No se completan", "No tiene logros"],
        usaPlataforma:  true,
        usaDlcs:        true,
        estadosDlc:     ["Pendiente", "Jugando", "Completado", "Abandonado", "Pausado", "Anunciado"],
        tiposDlc:       ["DLC", "Expansión", "Edición", "Contenido de temporada", "Actualización"],
        imagen:         "vertical",
        usaEpisodios:   false,
        usaEstadoSerie: false,
        usaCapitulos:   false,
        usaPaginas:     false,
        usaTomos:       false,
        creadorLabel:   "Desarrollador",
        generosOpciones: ["Acción", "Aventura", "RPG", "Estrategia", "Simulación", "Deportes", "Carreras", "Lucha", "Terror", "Horror", "Plataformas", "Puzzle", "Indie", "MMORPG", "Battle Royale", "Shooter", "Visual Novel", "Metroidvania", "Roguelike", "Roguelite", "Survival", "Sandbox", "Mundo Abierto", "Sigilo", "Hack and Slash", "Soulslike", "Tower Defense", "Party", "Rítmico", "Deck-Building", "Cartas", "Mesa", "Gestión", "Construcción", "Ciencia Ficción", "Fantasía", "Post-Apocalíptico", "Cyberpunk", "Crafteo", "Multijugador", "Cooperativo", "Sandbox de Terror", "Educativo", "Casual", "Arcade", "Sigilo Táctico", "Táctico", "Precisión", "Vehículos", "Pesca", "Agricultura", "Point and Click"],
        plataformasOpciones: ["PC", "Nintendo", "Xbox", "PlayStation", "PlayStation 5", "PlayStation 4", "Xbox Series X/S", "Xbox One", "Nintendo Switch", "Nintendo Switch 2", "iOS", "Android", "Steam Deck", "Otro"]
    },

    // ── Animes ───────────────────────────────────────────────
    animes: {
        label:  "  Animes",
        color:  "#2e51a2",
        estados: ["Viendo", "Vista", "Abandonado", "Pendiente", "Pausado", "Esperando"],
        estadosCompletados: ["Vista"],
        usalogros:      false,
        usaPlataforma:  true,
        imagen:         "vertical",
        usaEpisodios:   true,
        usaEstadoSerie: true,
        usaCapitulos:   false,
        usaPaginas:     false,
        usaTomos:       false,
        creadorLabel:   "Estudio",
        generosOpciones: ["Acción", "Aventura", "Comedia", "Drama", "Fantasía", "Ciencia Ficción", "Romance", "Terror", "Horror", "Misterio", "Slice of Life", "Deportes", "Mecha", "Isekai", "Shounen", "Shoujo", "Seinen", "Josei", "Ecchi", "Mahou Shoujo", "Sobrenatural", "Suspenso", "School", "Harem", "Psicológico", "Militar", "Música", "Artes Marciales", "Vampiros", "Superpoderes", "Videojuegos", "Crimen Organizado", "Supervivencia", "Viajes en el Tiempo", "Espacio", "Gore", "Parodia", "Gourmet", "Ídolos", "Boys Love", "Girls Love", "Deportes de Combate", "Mitología", "Reencarnación", "Detectives", "Trabajo"],
        plataformasOpciones: ["Crunchyroll", "Netflix", "Prime Video", "Disney+", "HBO Max", "Apple TV+", "Funimation", "HIDIVE", "Otro"]
    },

    // ── Películas ────────────────────────────────────────────
    peliculas: {
        label:  "  Películas",
        color:  "#ed1c24",
        estados: ["Pendiente", "Vista", "Anunciado"],
        estadosCompletados: ["Vista"],
        usalogros:      false,
        usaPlataforma:  true,
        imagen:         "vertical",
        usaEpisodios:   false,
        usaEstadoSerie: false,
        usaCapitulos:   false,
        usaPaginas:     false,
        usaTomos:       false,
        creadorLabel:   "Director",
        usaEstudio:     true,
        generosOpciones: ["Acción", "Aventura", "Comedia", "Drama", "Terror", "Horror", "Thriller", "Suspense", "Ciencia Ficción", "Fantasía", "Animación", "Documental", "Romance", "Crimen", "Misterio", "Musical", "Música", "Bélica", "Western", "Familia", "Historia", "Biografía", "Deporte", "Superhéroes", "Cine Negro", "Distopía", "Slasher", "Found Footage", "Infantil", "Experimental", "Cortometraje", "Adulto"],
        plataformasOpciones: ["Netflix", "Prime Video", "Disney+", "HBO Max", "Apple TV+", "Movistar+", "Cine", "Blu-ray / DVD", "Otro"]
    },

    // ── Series ───────────────────────────────────────────────
    series: {
        label:  "  Series",
        color:  "#00c030",
        estados: ["Viendo", "Vista", "Abandonado", "Pendiente", "Pausado", "Esperando"],
        estadosCompletados: ["Vista"],
        usalogros:      false,
        usaPlataforma:  true,
        imagen:         "vertical",
        usaEpisodios:   true,
        usaEstadoSerie: true,
        usaCapitulos:   false,
        usaPaginas:     false,
        usaTomos:       false,
        creadorLabel:   "Estudio",
        generosOpciones: ["Acción", "Aventura", "Comedia", "Drama", "Terror", "Horror", "Thriller", "Ciencia Ficción", "Fantasía", "Animación", "Documental", "Romance", "Crimen", "Misterio", "Reality", "Procedural", "Familia", "Guerra", "Política", "Telenovela", "Infantil", "Superhéroes", "Policial", "Legal", "Médico", "Distopía", "Post-Apocalíptico", "Sátira", "Sitcom", "Antología", "Concurso", "True Crime", "Adolescente"],
        plataformasOpciones: ["Netflix", "Prime Video", "Disney+", "HBO Max", "Apple TV+", "Movistar+", "Crunchyroll", "Paramount+", "Peacock", "Otro"]
    },

    // ── Cómics ───────────────────────────────────────────────
    comics: {
        label:  "  Cómics",
        color:  "#ff6b35",
        estados: ["Leyendo", "Leído", "Abandonado", "Pendiente", "Pausado"],
        estadosCompletados: ["Leído"],
        usalogros:      false,
        usaPlataforma:  true,
        imagen:         "vertical",
        usaEpisodios:   false,
        usaEstadoSerie: true,
        usaCapitulos:   false,
        usaPaginas:     false,
        usaTomos:       true,
        tomoLabel:      "Vol.",        // etiqueta para tabs
        capituloLabel:  "Issues",       // etiqueta para subdivisiones
        creadorLabel:   "Autor",
        generosOpciones: ["Superhéroes", "Acción", "Aventura", "Ciencia Ficción", "Fantasía", "Terror", "Horror", "Drama", "Humor", "Thriller", "Histórico", "Manga-estilo", "Indie", "Crimen", "Policial", "Cyberpunk", "Post-Apocalíptico", "Bélica", "Distopía", "Sátira", "Antología", "Slice of Life", "Infantil", "Adulto", "Western", "Noir", "Autobiográfico"],
        plataformasOpciones: ["Físico", "Marvel Unlimited", "DC Universe Infinite", "Comixology", "Webtoon", "Otro"]
    },

    // ── Libros ───────────────────────────────────────────────
    libros: {
        label:  "  Libros",
        color:  "#c8a85e",
        estados: ["Leyendo", "Leído", "Abandonado", "Pendiente", "Pausado"],
        estadosCompletados: ["Leído"],
        usalogros:      false,
        usaPlataforma:  true,
        imagen:         "vertical",
        usaEpisodios:   false,
        usaEstadoSerie: false,
        usaCapitulos:   false,
        usaPaginas:     true,
        usaTomos:       false,
        creadorLabel:   "Autor",
        generosOpciones: ["Novela", "Fantasía", "Ciencia Ficción", "Terror", "Horror", "Thriller", "Misterio", "Romance", "Historia", "Biografía", "Ensayo", "Autoayuda", "Poesía", "Infantil", "Young Adult", "Clásico", "Distopía","Light Novel","Comedia","Ficcion","Aventura", "School", "Suspenso", "Policial", "Crimen", "Western", "Filosofía", "Religión", "Espiritualidad", "Viajes", "Cocina", "Arte", "Ciencia", "Tecnología", "Negocios", "Política", "Memorias", "Cómic / Novela Gráfica", "LGBT+", "Guerra"],
        plataformasOpciones: ["Físico", "Kindle", "Apple Books", "Google Play Books", "Audible", "Kobo", "Scribd", "Otro"]
    },

    // ── Mangas ───────────────────────────────────────────────
    mangas: {
        label:  "  Mangas",
        color:  "#e91e63",
        estados: ["Leyendo", "Leído", "Abandonado", "Pendiente", "Pausado"],
        estadosCompletados: ["Leído"],
        usalogros:      false,
        usaPlataforma:  true,
        imagen:         "vertical",
        usaEpisodios:   false,
        usaEstadoSerie: true,
        usaCapitulos:   false,
        usaPaginas:     false,
        usaTomos:       true,
        creadorLabel:   "Mangaka",
        generosOpciones: ["Acción", "Aventura", "Comedia", "Drama", "Fantasía", "Ciencia Ficción", "Romance", "Terror", "Horror", "Misterio", "Slice of Life", "Deportes", "Mecha", "Isekai", "Shounen", "Shoujo", "Seinen", "Josei", "Ecchi", "Mahou Shoujo", "Histórico", "Sobrenatural", "Suspenso", "Harem", "Psicológico", "Militar", "Música", "Artes Marciales", "Vampiros", "Superpoderes", "Videojuegos", "Crimen Organizado", "Supervivencia", "Viajes en el Tiempo", "Espacio", "Gore", "Parodia", "Gourmet", "Ídolos", "Boys Love", "Girls Love", "Deportes de Combate", "Mitología", "Reencarnación", "Detectives", "Trabajo"],
        plataformasOpciones: ["Físico", "Crunchyroll Manga", "MangaPlus", "Viz Media", "Kindle", "Comixology", "Otro"]
    }
};

// Los label son solo el nombre de la categoría (sin emoji ni espacios iniciales)
Object.values(CONFIG).forEach(c => { c.label = c.label.replace(/^[^\p{L}\p{N}]+/u, "").trim(); });

// ── Helpers globales ──────────────────────────────────────

// Texto de la valoración: 5 → "Me Encanta", 0 → "Evalúa"
function valoracionLabel(v) {
    return {
        7: "Me Encanta",
        6: "Me gustó",
        5: "Está bien",
        4: "Indiferente",
        3: "Está mal",
        2: "No me gustó",
        1: "Pésimo",
        0: "Evalúa"
    }[v] ?? "—";
}

// Clase CSS de logros según el valor
function claseLogros(valor) {
    if (valor === "Todos completados")   return "tag-logros-si";
    if (valor === "Algunos completados") return "tag-logros-algunos";
    if (valor === "En proceso")          return "tag-logros-proceso";
    if (valor === "Sin completar")       return "tag-logros-no";
    return "tag-logros-ninguno";
}

// Color de la valoración: 5 → verde brillante, 1 → rojo
function valoracionColor(v) {
    return {
        7: "#00c853",
        6: "#64dd17",
        5: "#a8d600",
        4: "#ffd600",
        3: "#ff9800",
        2: "#ff6d00",
        1: "#d50000",
        0: "#6b7280"
    }[v] ?? "#6b7280";
}

// Placeholder para items sin imagen: icono SVG del tipo (sin emojis)
function tipoPlaceholder(tipo, size = 44) {
    return tipoSVG(tipo, size).replace("<svg ", '<svg style="opacity:0.5" ');
}

// SVG del tipo con el color de su categoría
// Uso: tipoSVG("juegos")     → SVG de 16px
//      tipoSVG("juegos", 32) → SVG de 32px
function tipoSVG(tipo, size = 16) {
    const color = CONFIG[tipo]?.color ?? "#888";
    const svgs = {
        juegos:    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="3"/><path d="M6 12h4m-2-2v4"/><circle cx="16" cy="11" r="1" fill="${color}"/><circle cx="18" cy="13" r="1" fill="${color}"/></svg>`,
        peliculas: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="3"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 7h5M17 17h5"/></svg>`,
        series:    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/></svg>`,
        animes:    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" y1="6" x2="22" y2="6"/><line x1="4" y1="3" x2="20" y2="3"/><line x1="6" y1="6" x2="6" y2="20"/><line x1="18" y1="6" x2="18" y2="20"/><line x1="6" y1="9" x2="18" y2="9"/></svg>`,
        mangas:    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
        comics:    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 10h8M8 14h4"/></svg>`,
        libros:    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`
    };
    return svgs[tipo] ?? "";
}

// Escapar HTML para evitar XSS
function esc(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// Normaliza plataforma: acepta string legacy o array nuevo → siempre devuelve array
function normalizarPlataformas(val) {
    if (!val) return [];
    if (Array.isArray(val)) return val.filter(Boolean);
    if (typeof val === "string") return [val];
    return [];
}

// Convierte un título en slug URL-friendly: "The Legend of Zelda" → "the-legend-of-zelda"
function slugify(str) {
    return String(str ?? "")
        .toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
}

// Construye la URL amigable de un item: { id, tipo, titulo } → /juegos/123-titulo
function urlItem(item) {
    return `/${item.tipo}/${item.id}-${slugify(item.titulo)}`;
}

// Etiqueta corta de una temporada/OVA/especial/película/ONA — para tabs y cards.
// Si tiene "parte" (temporada dividida en cours), la añade como ".N"
function labelTemporadaCorta(t) {
    if (!t) return "";
    const base = t.tipo === "ova"      ? `OVA ${t.numero}`
               : t.tipo === "especial" ? `ESP ${t.numero}`
               : t.tipo === "pelicula" ? `PEL ${t.numero}`
               : t.tipo === "ona"      ? `ONA ${t.numero}`
               : `T${t.numero}`;
    return t.parte ? `${base}.${t.parte}` : base;
}

// Etiqueta larga — para títulos y encabezados
function labelTemporadaLarga(t) {
    if (!t) return "";
    const base = t.tipo === "ova"      ? `OVA ${t.numero}`
               : t.tipo === "especial" ? `Especial ${t.numero}`
               : t.tipo === "pelicula" ? `Película ${t.numero}`
               : t.tipo === "ona"      ? `ONA ${t.numero}`
               : `Temporada ${t.numero}`;
    return t.parte ? `${base} - Parte ${t.parte}` : base;
}

// Reescribe URLs de MangaDex al proxy propio (evita bloqueo por Referer)
function imgProxy(url) {
    if (!url) return url;
    const m = String(url).match(/^https:\/\/uploads\.mangadex\.org\/covers\/([\w-]+)\/([\w.\-]+)$/);
    return m ? `/img/mangadex/${m[1]}/${m[2]}` : url;
}