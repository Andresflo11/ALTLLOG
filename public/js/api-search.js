// ╔══════════════════════════════════════════════════════════╗
// ║  api-search.js — BÚSQUEDA AUTOMÁTICA POR APIS EXTERNAS  ║
// ╠══════════════════════════════════════════════════════════╣
// ║  Inyecta autocompletado en los formularios de NEXUS.    ║
// ║  Al escribir el título, sugiere resultados reales y     ║
// ║  rellena automáticamente todos los campos.              ║
// ║                                                          ║
// ║  APIs usadas (todas gratuitas, sin key o key pública):  ║
// ║  · Juegos    → RAWG.io (requiere API key gratuita)      ║
// ║  · Animes    → Jikan (MyAnimeList, sin key)             ║
// ║  · Mangas    → Jikan (MyAnimeList, sin key)             ║
// ║  · Películas → TMDB (requiere API key gratuita)         ║
// ║  · Series    → TMDB (requiere API key gratuita)         ║
// ║  · Libros    → Open Library (sin key)                   ║
// ║  · Cómics    → Open Library (sin key)                   ║
// ╠══════════════════════════════════════════════════════════╣
// ║  CONFIGURACIÓN DE KEYS:                                  ║
// ║  Edita el objeto API_KEYS de abajo con tus propias keys  ║
// ╚══════════════════════════════════════════════════════════╝

// ── Configura tus API keys aquí ──────────────────────────────
const API_KEYS = {
    rawg: "",
    tmdb: ""
};

// ── Estado interno ────────────────────────────────────────────
let _apiSearchTimer   = null;
let _apiDropdowns     = {};      // { formId: dropdownElement }
let _apiAbortCtrl     = {};      // AbortControllers por formId

// ── Estilos del dropdown ──────────────────────────────────────
const API_DROPDOWN_CSS = `
#api-search-style { display: none }
.api-dropdown {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    right: 0;
    background: #141720;
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 10px;
    z-index: 99999;
    max-height: 360px;
    overflow-y: auto;
    box-shadow: 0 8px 32px rgba(0,0,0,0.6);
    scrollbar-width: thin;
    scrollbar-color: rgba(255,255,255,0.1) transparent;
}
.api-dropdown::-webkit-scrollbar { width: 4px }
.api-dropdown::-webkit-scrollbar-track { background: transparent }
.api-dropdown::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 2px }
.api-result-item {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.6rem 0.85rem;
    cursor: pointer;
    transition: background 0.12s;
    border-bottom: 1px solid rgba(255,255,255,0.05);
}
.api-result-item:last-child { border-bottom: none }
.api-result-item:hover, .api-result-item.selected { background: rgba(255,255,255,0.06) }
.api-result-poster {
    width: 36px;
    height: 52px;
    border-radius: 5px;
    object-fit: cover;
    background: #1b2030;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
}
.api-result-poster img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 5px;
}
.api-result-poster-placeholder {
    font-size: 1.1rem;
    opacity: 0.4;
}
.api-result-info {
    flex: 1;
    min-width: 0;
}
.api-result-titulo {
    font-family: 'DM Sans', sans-serif;
    font-size: 0.82rem;
    font-weight: 500;
    color: #f0f2f7;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.api-result-meta {
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.65rem;
    color: #6b7280;
    margin-top: 2px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.api-result-badge {
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.58rem;
    padding: 2px 7px;
    border-radius: 99px;
    border: 1px solid;
    flex-shrink: 0;
    white-space: nowrap;
}
.api-search-loading {
    padding: 0.85rem 1rem;
    text-align: center;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.7rem;
    color: #6b7280;
}
.api-search-empty {
    padding: 0.85rem 1rem;
    text-align: center;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.7rem;
    color: #6b7280;
}
.api-search-btn {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    background: transparent;
    border: none;
    cursor: pointer;
    color: #6b7280;
    padding: 4px;
    display: flex;
    align-items: center;
    transition: color 0.15s;
    z-index: 10;
}
.api-search-btn:hover { color: #f0f2f7 }
.api-search-btn.loading { animation: api-spin 0.8s linear infinite }
@keyframes api-spin { to { transform: translateY(-50%) rotate(360deg) } }
.api-titulo-wrap {
    position: relative;
}
`;

// Inyectar estilos una sola vez
(function injectStyles() {
    if (document.getElementById("api-search-style")) return;
    const style = document.createElement("style");
    style.id = "api-search-style";
    style.textContent = API_DROPDOWN_CSS;
    document.head.appendChild(style);
})();

// ═══════════════════════════════════════════════════════════════
// ── ADAPTADORES POR TIPO ────────────────────────────────────────
// Cada adaptador tiene: buscar(query) → [{...dataNormalizada}]
// ═══════════════════════════════════════════════════════════════

const API_ADAPTERS = {

        // ── JUEGOS → RAWG ──────────────────────────────────────────
    juegos: {
        color: "#7c5cfc",
        emoji: "🎮",
        async buscar(query, signal) {
            const url = `/api/rawg?search=${encodeURIComponent(query)}`;
            const r   = await fetch(url, { signal });
            const d   = await r.json();
            return (d.results || []).map(g => ({ ..._normalizarJuegoRawgShape(g), _rawgId: g.id }));
        }
    },

     // ── ANIMES → MyAnimeList API oficial ────────────────────────
    animes: {
        color: "#2e51a2",
        emoji: "⛩",
        async buscar(query, signal) {
            const url = `/api/mal/anime?q=${encodeURIComponent(query)}`;
            const r   = await fetch(url, { signal });
            const d   = await r.json();
            return (d.data || []).map(item => {
                const a = item.node ?? {};
                return {
                    titulo:      a.title,
                    titulos_alt: [
                        a.alternative_titles?.en,
                        a.alternative_titles?.ja
                    ].filter(Boolean).filter(t => t !== a.title),
                    imagen:      a.main_picture?.large || a.main_picture?.medium || null,
                    anio:        a.start_date ? parseInt(a.start_date.split("-")[0]) : null,
                    creador:     a.studios?.[0]?.name || null,
                    generos:     (a.genres || []).map(x => _mapGenreAnime(x.name)),
                    estadoSerie: _mapStatusAnime(a.status),
                    temporadas:  _buildTemporadasAnime(a),
                    duracion:    a.num_episodes ? `${a.num_episodes} eps` : null,
                    meta:        `${a.media_type?.toUpperCase() || "TV"} · ${a.num_episodes ? a.num_episodes + " eps" : "—"} · ⭐ ${a.mean?.toFixed(1) || "—"}`,
                    badge:       a.media_type ? a.media_type.toUpperCase() : null,
                    rawData:     a
                };
            });
        }
    },

    // ── PELÍCULAS → TMDB ───────────────────────────────────────
    peliculas: {
    color: "#ed1c24",
    emoji: "🎬",
    async buscar(query, signal) {
        const url = `/api/tmdb/movie?search=${encodeURIComponent(query)}`;
            const r   = await fetch(url, { signal });
            const d   = await r.json();
            const res = await Promise.all(
                (d.results || []).slice(0, 8).map(m => _tmdbMovieDetails(m, signal))
            );
            return res.filter(Boolean);
        }
    },

    // ── SERIES → TMDB ──────────────────────────────────────────
    series: {
    color: "#00c030",
    emoji: "📺",
    async buscar(query, signal) {
        const url = `/api/tmdb/tv?search=${encodeURIComponent(query)}`;
          const r   = await fetch(url, { signal });
            const d   = await r.json();
            const res = await Promise.all(
                (d.results || []).slice(0, 8).map(s => _tmdbTVDetails(s, signal))
            );
            return res.filter(Boolean);
        }
    },

     // ── MANGAS → MyAnimeList API oficial ────────────────────────
    mangas: {
        color: "#e91e63",
        emoji: "📕",
        async buscar(query, signal) {
            const url = `/api/mal/manga?q=${encodeURIComponent(query)}`;
            const r   = await fetch(url, { signal });
            const d   = await r.json();
            return (d.data || []).map(item => {
                const m     = item.node ?? {};
                const autor = m.authors?.[0]?.node;
                const nombreAutor = autor
                    ? `${autor.first_name || ""} ${autor.last_name || ""}`.trim() || null
                    : null;
                return {
                    titulo:      m.title,
                    titulos_alt: [
                        m.alternative_titles?.en,
                        m.alternative_titles?.ja
                    ].filter(Boolean).filter(t => t !== m.title),
                    imagen:      m.main_picture?.large || m.main_picture?.medium || null,
                    anio:        m.start_date ? parseInt(m.start_date.split("-")[0]) : null,
                    creador:     nombreAutor,
                    generos:     (m.genres || []).map(x => _mapGenreManga(x.name)),
                    estadoSerie: _mapStatusManga(m.status),
                    tomos:       _buildTomosManga(m),
                    duracion:    m.num_volumes ? `${m.num_volumes} vols.` : (m.num_chapters ? `${m.num_chapters} caps.` : null),
                    meta:        `${m.media_type?.toUpperCase() || "Manga"} · ${m.num_volumes ? m.num_volumes + " vols" : "—"} · ⭐ ${m.mean?.toFixed(1) || "—"}`,
                    badge:       m.media_type ? m.media_type.toUpperCase() : null,
                    rawData:     m
                };
            });
        }
    },

    // ── LIBROS → OPEN LIBRARY ──────────────────────────────────
    libros: {
        color: "#c8a85e",
        emoji: "📚",
        async buscar(query, signal) {
            const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=8&fields=key,title,author_name,first_publish_year,cover_i,subject,number_of_pages_median,edition_count,language`;
            const r   = await fetch(url, { signal });
            const d   = await r.json();
            return (d.docs || []).slice(0, 8).map(b => ({
                titulo:      b.title,
                imagen:      b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-L.jpg` : null,
                anio:        b.first_publish_year || null,
                creador:     b.author_name?.[0] || null,
                generos:     _mapGenresLibro(b.subject || []),
                paginasTotales: b.number_of_pages_median || null,
                duracion:    b.number_of_pages_median ? `${b.number_of_pages_median} págs.` : null,
                meta:        `${b.first_publish_year || "—"} · ${b.author_name?.[0] || "Autor desconocido"}`,
                badge:       b.first_publish_year || null,
                rawData:     b
            }));
        }
    },

    // ── CÓMICS → OPEN LIBRARY ──────────────────────────────────
    comics: {
        color: "#ff6b35",
        emoji: "💥",
        async buscar(query, signal) {
            const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&subject=comics&limit=8&fields=key,title,author_name,first_publish_year,cover_i,subject,number_of_pages_median`;
            const r   = await fetch(url, { signal });
            const d   = await r.json();
            return (d.docs || []).slice(0, 8).map(c => ({
                titulo:   c.title,
                imagen:   c.cover_i ? `https://covers.openlibrary.org/b/id/${c.cover_i}-L.jpg` : null,
                anio:     c.first_publish_year || null,
                creador:  c.author_name?.[0] || null,
                generos:  _mapGenresComic(c.subject || []),
                duracion: null,
                meta:     `${c.first_publish_year || "—"} · ${c.author_name?.[0] || "Autor desconocido"}`,
                badge:    c.first_publish_year || null,
                rawData:  c
            }));
        }
    }
};

// ═══════════════════════════════════════════════════════════════
// ── HELPERS DE TRANSFORMACIÓN ───────────────────────────────────
// ═══════════════════════════════════════════════════════════════

// Convierte un juego en formato RAWG/IGDB al shape normalizado que usan
// los formularios — se reutiliza tanto en la búsqueda automática (RAWG)
// como en la búsqueda manual de IGDB.
function _normalizarJuegoRawgShape(g) {
    return {
        titulo:      g.name,
        titulos_alt: g.alternative_names?.length ? g.alternative_names : null,
        imagen:      g.background_image || null,
        anio:        g.released ? parseInt(g.released.split("-")[0]) : null,
        creador:     g.developers?.[0]?.name || null,
        generos:     (g.genres || []).map(x => _mapGenreJuego(x.name)),
        plataformas: (g.platforms || []).map(p => _mapPlatformRawg(p.platform.name)),
        duracion:    null,
        meta:        `${g.released?.split("-")[0] || "—"} · ⭐ ${g.rating?.toFixed(1) || "—"}`,
        badge:       g.released?.split("-")[0] || null,
        rawData:     g
    };
}

// RAWG sin key → usa DuckDuckGo RAWG endpoint (fallback básico)
async function _rawgFallback(query, signal) {
    // Sin key, RAWG no funciona. Devolvemos aviso vacío.
    return [];
}

// TMDB sin key → fallback vacío
async function _tmdbFallback(type, query, signal) {
    return [];
}

// Detecta si un texto contiene caracteres japoneses (kanji/hiragana/katakana)
function _tieneEscrituraJaponesa(texto) {
    return /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(texto);
}

// Filtra los títulos alternativos de TMDB a español + otro idioma común (francés).
// El título principal ya viene en inglés/original (sin priorizar español),
// así que aquí solo se buscan alternativas en otros idiomas.
function _filtrarTitulosAltPeliculas(titles, tituloPrincipal) {
    if (!titles?.length) return [];
    const grupos = [
        ["MX", "AR"], // Español
        ["ES"], // Español
        ["FR"]              // Francés
    ];
    const resultado = [];
    grupos.forEach(paises => {
        const match = titles.find(t => paises.includes(t.iso_3166_1) && t.title && t.title !== tituloPrincipal);
        if (match && !resultado.includes(match.title)) resultado.push(match.title);
    });
    return resultado;
}

// TMDB detalle película
async function _tmdbMovieDetails(m, signal) {
    try {
        const genreMap = await _tmdbGenreMap("movie");
        return {
            titulo:   m.title || m.original_title,
            imagen:   m.poster_path ? `https://image.tmdb.org/t/p/w342${m.poster_path}` : null,
            anio:     m.release_date ? parseInt(m.release_date.split("-")[0]) : null,
            creador:  null,
            generos:  (m.genre_ids || []).map(id => genreMap[id]).filter(Boolean),
            duracion: null,
            meta:     `${m.release_date?.split("-")[0] || "—"} · ⭐ ${m.vote_average?.toFixed(1) || "—"}`,
            badge:    m.release_date?.split("-")[0] || null,
            _tmdbId:  m.id,
            rawData:  m
        };
    } catch { return null; }
}

// TMDB detalle serie
async function _tmdbTVDetails(s, signal) {
    try {
        const genreMap = await _tmdbGenreMap("tv");
        return {
            titulo:     s.name || s.original_name,
            imagen:     s.poster_path ? `https://image.tmdb.org/t/p/w342${s.poster_path}` : null,
            anio:       s.first_air_date ? parseInt(s.first_air_date.split("-")[0]) : null,
            creador:    null,
            generos:    (s.genre_ids || []).map(id => genreMap[id]).filter(Boolean),
            estadoSerie: null,
            temporadas: null,
            duracion:   null,
            meta:       `${s.first_air_date?.split("-")[0] || "—"} · ⭐ ${s.vote_average?.toFixed(1) || "—"}`,
            badge:      s.first_air_date?.split("-")[0] || null,
            _tmdbId:    s.id,
            rawData:    s
        };
    } catch { return null; }
}
// Cache de géneros TMDB para no repetir llamada
const _tmdbGenreCache = {};
async function _tmdbGenreMap(type) {
    if (_tmdbGenreCache[type]) return _tmdbGenreCache[type];
    try {
        const r = await fetch(`/api/tmdb/genres/${type}`);
        const d = await r.json();
        const map = {};
        (d.genres || []).forEach(g => { map[g.id] = g.name; });
        _tmdbGenreCache[type] = map;
        return map;
    } catch { return {}; }
}

// Mapeo de géneros RAWG/IGDB → géneros del proyecto (cubre el vocabulario de ambas APIs)
function _mapGenreJuego(name) {
    const map = {
        // RAWG
        "Action":                 "Acción",
        "Indie":                  "Indie",
        "Adventure":              "Aventura",
        "RPG":                    "RPG",
        "Strategy":               "Estrategia",
        "Shooter":                "Shooter",
        "Casual":                 "Casual",
        "Simulation":             "Simulación",
        "Puzzle":                 "Puzzle",
        "Arcade":                 "Arcade",
        "Platformer":             "Plataformas",
        "Racing":                 "Carreras",
        "Massively Multiplayer":  "MMORPG",
        "Sports":                 "Deportes",
        "Fighting":               "Lucha",
        "Family":                 "Casual",
        "Board Games":            "Mesa",
        "Educational":            "Educativo",
        "Card":                   "Cartas",
        // IGDB
        "Point-and-click":                 "Point and Click",
        "Music":                           "Rítmico",
        "Platform":                        "Plataformas",
        "Real Time Strategy (RTS)":        "Estrategia",
        "Role-playing (RPG)":              "RPG",
        "Simulator":                       "Simulación",
        "Sport":                           "Deportes",
        "Turn-based strategy (TBS)":       "Estrategia",
        "Tactical":                        "Táctico",
        "Hack and slash/Beat 'em up":      "Hack and Slash",
        "Quiz/Trivia":                     "Educativo",
        "Pinball":                         "Arcade",
        "Visual Novel":                    "Visual Novel",
        "Card & Board Game":               "Cartas",
        "MOBA":                            "Estrategia",
        "Battle Royale":                   "Battle Royale"
    };
    return map[name] || name;
}

// Mapeo de plataformas RAWG → nombres del proyecto
function _mapPlatformRawg(name) {
    const map = {
        "PC":                  "PC",
        "Nintendo":            "Nintendo",
        "Xbox":                "Xbox",
        "PlayStation":         "PlayStation",
        "PlayStation 5":       "PlayStation 5",
        "PlayStation 4":       "PlayStation 4",
        "PlayStation 3":       "Otro",
        "Xbox Series X":       "Xbox Series X/S",
        "Xbox One":            "Xbox One",
        "Nintendo Switch":     "Nintendo Switch",
        "Nintendo Switch 2":   "Nintendo Switch 2",
        "iOS":                 "iOS",
        "Android":             "Android",
        "Steam Deck":          "Steam Deck"
    };
    return map[name] || "Otro";
}

// Mapeo de géneros Jikan/MAL (anime) → géneros del proyecto
function _mapGenreAnime(name) {
    const map = {
        "Action":           "Acción",
        "Adventure":        "Aventura",
        "Comedy":           "Comedia",
        "Drama":            "Drama",
        "Fantasy":          "Fantasía",
        "Sci-Fi":           "Ciencia Ficción",
        "Science Fiction":  "Ciencia Ficción",
        "Romance":          "Romance",
        "Terror":           "Terror",
        "Horror":           "Horror",
        "Mystery":          "Misterio",
        "Slice of Life":    "Slice of Life",
        "Sports":           "Deportes",
        "Mecha":            "Mecha",
        "Isekai":           "Isekai",
        "Shounen":          "Shounen",
        "Shoujo":           "Shoujo",
        "Seinen":           "Seinen",
        "Josei":            "Josei",
        "Ecchi":            "Ecchi",
        "Magic":            "Magia",
        "Suspense":         "Suspenso",
        "Suspenso":         "Suspenso",
        "Supernatural":     "Sobrenatural",
        "Sobrenatural":     "Sobrenatural",
        "Mahou Shoujo":     "Mahou Shoujo",
        "Historical":       "Histórico",
        "School":           "School",
        "Harem":            "Harem",
        "Psychological":    "Psicológico",
        "Military":         "Militar",
        "Music":            "Música",
        "Martial Arts":     "Artes Marciales",
        "Vampire":          "Vampiros",
        "Super Power":      "Superpoderes",
        "Video Game":       "Videojuegos",
        "Organized Crime":  "Crimen Organizado",
        "Survival":         "Supervivencia",
        "Time Travel":      "Viajes en el Tiempo",
        "Space":            "Espacio",
        "Gore":             "Gore",
        "Parody":           "Parodia",
        "Gourmet":          "Gourmet",
        "Idols (Female)":   "Ídolos",
        "Idols (Male)":     "Ídolos",
        "Boys Love":        "Boys Love",
        "Girls Love":       "Girls Love",
        "Combat Sports":    "Deportes de Combate",
        "Mythology":        "Mitología",
        "Reincarnation":    "Reencarnación",
        "Detective":        "Detectives",
        "Workplace":        "Trabajo"
    };
    return map[name] || name;
}

function _mapGenreManga(name) {
    return _mapGenreAnime(name);
}

// Estado de serie MAL API → estado del proyecto
function _mapStatusAnime(status) {
    if (!status) return null;
    if (status === "currently_airing") return "En emisión";
    if (status === "finished_airing")  return "Finalizada";
    if (status === "not_yet_aired")    return "Temporada confirmada";
    return "En emisión";
}

function _mapStatusManga(status) {
    if (!status) return null;
    if (status === "currently_publishing") return "Publicación";
    if (status === "finished")             return "Finalizada";
    if (status === "not_yet_published")    return "Temporada confirmada";
    if (status === "on_hiatus")            return "Temporada sin confirmar";
    return "Publicación";
}

// Construir estructura de temporadas desde anime MAL API
function _buildTemporadasAnime(a) {
    if (!a.num_episodes) return null;
    return [{
        tipo:      "Temporada",
        nombre:    a.alternative_titles?.en || a.title,
        episodios: a.num_episodes
    }];
}

// Construir estructura básica de tomos desde manga MAL API
function _buildTomosManga(m) {
    if (!m.num_volumes) return null;
    const tomos = [];
    for (let i = 1; i <= Math.min(m.num_volumes, 50); i++) {
        tomos.push({
            nombre:     `Vol. ${i}`,
            capitulos:  m.num_chapters ? Math.ceil(m.num_chapters / m.num_volumes) : null
        });
    }
    return tomos;
}

// Géneros libros Open Library
function _mapGenresLibro(subjects) {
    const map = {
        "fantasy":          "Fantasía",
        "science fiction":  "Ciencia Ficción",
        "terror":           "Terror",
        "horror":           "Horror",
        "thriller":         "Thriller",
        "suspense":         "Suspenso",
        "mystery":          "Misterio",
        "detective":        "Policial",
        "crime":            "Crimen",
        "romance":          "Romance",
        "history":          "Historia",
        "biography":        "Biografía",
        "essays":           "Ensayo",
        "self-help":        "Autoayuda",
        "poetry":           "Poesía",
        "children":         "Infantil",
        "young adult":      "Young Adult",
        "classic":          "Clásico",
        "dystopia":         "Distopía",
        "humor":            "Comedia",
        "fiction":          "Ficcion",
        "novel":            "Novela",
        "western":          "Western",
        "philosophy":       "Filosofía",
        "religion":         "Religión",
        "spirituality":     "Espiritualidad",
        "travel":           "Viajes",
        "cooking":          "Cocina",
        "art":              "Arte",
        "science":          "Ciencia",
        "technology":       "Tecnología",
        "business":         "Negocios",
        "politics":         "Política",
        "memoir":           "Memorias",
        "graphic novel":    "Cómic / Novela Gráfica",
        "lgbt":             "LGBT+",
        "war":              "Guerra"
    };
    const result = [];
    for (const s of subjects) {
        const low = s.toLowerCase();
        for (const [k, v] of Object.entries(map)) {
            if (low.includes(k) && !result.includes(v)) {
                result.push(v);
                if (result.length >= 4) return result;
            }
        }
    }
    return result;
}

function _mapGenresComic(subjects) {
    const map = {
        "superhero":       "Superhéroes",
        "action":          "Acción",
        "adventure":       "Aventura",
        "science fiction": "Ciencia Ficción",
        "fantasy":         "Fantasía",
        "terror":          "Terror",
        "horror":          "Horror",
        "drama":           "Drama",
        "humor":           "Humor",
        "thriller":        "Thriller",
        "historical":      "Histórico",
        "indie":           "Indie",
        "crime":           "Crimen",
        "detective":       "Policial",
        "cyberpunk":       "Cyberpunk",
        "post-apocalyptic": "Post-Apocalíptico",
        "war":             "Bélica",
        "dystopia":        "Distopía",
        "satire":          "Sátira",
        "anthology":       "Antología",
        "slice of life":   "Slice of Life",
        "children":        "Infantil",
        "adult":           "Adulto",
        "western":         "Western",
        "noir":            "Noir",
        "autobiograph":    "Autobiográfico"
    };
    const result = [];
    for (const s of subjects) {
        const low = s.toLowerCase();
        for (const [k, v] of Object.entries(map)) {
            if (low.includes(k) && !result.includes(v)) {
                result.push(v);
                if (result.length >= 4) return result;
            }
        }
    }
    return result;
}

// ═══════════════════════════════════════════════════════════════
// ── MOTOR DE AUTOCOMPLETADO ──────────────────────────────────────
// ═══════════════════════════════════════════════════════════════

/**
 * Inyecta el autocompletado de API en un campo de título.
 *
 * @param {HTMLInputElement} inputEl  - El input de título
 * @param {string}           tipo     - Tipo de categoría (juegos, animes, etc.)
 * @param {string}           formId   - ID único del formulario
 * @param {Function}         fillFn   - Función(data) que rellena los campos del form
 */
function apiSearchAttach(inputEl, tipo, formId, fillFn) {
    if (!inputEl || !API_ADAPTERS[tipo]) return;

    const adapter = API_ADAPTERS[tipo];

    // Envolver el input en un wrapper relativo
    const parent = inputEl.parentElement;
    if (!parent.classList.contains("api-titulo-wrap")) {
        const wrap = document.createElement("div");
        wrap.className = "api-titulo-wrap";
        wrap.style.position = "relative";
        parent.insertBefore(wrap, inputEl);
        wrap.appendChild(inputEl);
    }

    const wrap = inputEl.parentElement;

    // Crear botón de búsqueda con ícono
    const btn = document.createElement("button");
    btn.type      = "button";
    btn.className = "api-search-btn";
    btn.title     = "Buscar en base de datos";
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${adapter.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>`;
    wrap.appendChild(btn);

    // Crear dropdown
    const dropdown = document.createElement("div");
    dropdown.className = "api-dropdown";
    dropdown.style.display = "none";
    wrap.appendChild(dropdown);
    _apiDropdowns[formId] = dropdown;

    // Ajustar padding del input para el botón
    inputEl.style.paddingRight = "32px";

    let selectedIdx = -1;

    function cerrarDropdown() {
        dropdown.style.display = "none";
        selectedIdx = -1;
    }

    async function buscar(query) {
        if (query.length < 2) { cerrarDropdown(); return; }

        // Cancelar búsqueda anterior
        if (_apiAbortCtrl[formId]) { _apiAbortCtrl[formId].abort(); }
        _apiAbortCtrl[formId] = new AbortController();

        // Mostrar loading
        dropdown.style.display = "block";
        dropdown.innerHTML = `<div class="api-search-loading">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${adapter.color}" stroke-width="2.5" stroke-linecap="round" style="animation:api-spin 0.8s linear infinite;display:inline-block;vertical-align:middle;margin-right:6px"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
            Buscando...
        </div>`;
        btn.classList.add("loading");

        try {
            const resultados = await adapter.buscar(query, _apiAbortCtrl[formId].signal);
            btn.classList.remove("loading");

            if (!resultados || resultados.length === 0) {
                dropdown.innerHTML = `<div class="api-search-empty">Sin resultados para "<strong>${esc(query)}</strong>"</div>`;
                return;
            }

            dropdown.innerHTML = "";
            selectedIdx = -1;
            const items = [];

            resultados.forEach((r, i) => {
                const item = document.createElement("div");
                item.className = "api-result-item";
                item.setAttribute("data-idx", i);

                const posterHTML = r.imagen
                    ? `<div class="api-result-poster"><img src="${esc(r.imagen)}" loading="lazy" onerror="this.style.display='none'"></div>`
                    : `<div class="api-result-poster"><span class="api-result-poster-placeholder">${adapter.emoji}</span></div>`;

                const badgeHTML = r.badge
                    ? `<span class="api-result-badge" style="color:${adapter.color};border-color:${adapter.color}40">${esc(r.badge)}</span>`
                    : "";

                item.innerHTML = `
                    ${posterHTML}
                    <div class="api-result-info">
                        <div class="api-result-titulo">${esc(r.titulo)}</div>
                        <div class="api-result-meta">${esc(r.meta || "")}</div>
                    </div>
                    ${badgeHTML}
                `;

                item.addEventListener("click", async () => {
                    inputEl.value = r.titulo;
                    cerrarDropdown();

                    // Para juegos: obtener póster vertical de Steam desde el backend
                    if (tipo === "juegos" && r._rawgId) {
                        try {
                            const dr = await fetch(`/api/rawg/detail/${r._rawgId}`);
                            const dd = await dr.json();
                            // El backend ya verificó que la imagen existe
                            if (dd._steam_poster) {
                                r.imagen = dd._steam_poster;
                            }
                            // Actualizar creador si el detalle lo tiene y el listado no
                            if (!r.creador && dd.developers?.[0]?.name) {
                                r.creador = dd.developers[0].name;
                            }
                        } catch (_) { /* mantener imagen landscape si falla */ }
                    }

                                        // Para series: obtener estudio/productora, temporadas y títulos alternativos
                    if (tipo === "series" && r._tmdbId) {
                        try {
                            const dr = await fetch(`/api/tmdb/tv/detail/${r._tmdbId}`);
                            const dd = await dr.json();
                            if (dd.production_companies?.[0]?.name) r.creador = dd.production_companies[0].name;

                            const temporadas = (dd.seasons || [])
                                .filter(s => s.season_number != null)
                                .map(s => ({
                                    tipo:      s.season_number === 0 ? "especial" : "normal",
                                    nombre:    s.name || null,
                                    episodios: s.episode_count || null,
                                    imagen:    s.poster_path ? `https://image.tmdb.org/t/p/w500${s.poster_path}` : null,
                                    anio:      s.air_date ? new Date(s.air_date).getFullYear() : null
                                }));
                            if (temporadas.length) r.temporadas = temporadas;

                            const titulosAlt = _filtrarTitulosAltPeliculas(dd.alternative_titles?.titles, r.titulo);
                            if (titulosAlt.length) r.titulos_alt = titulosAlt;
                        } catch (_) { /* si falla, se deja sin creador/temporadas/títulos_alt */ }
                    }


                // Para series: obtener estudio/productora y la lista completa de temporadas con portada
                    if (tipo === "series" && r._tmdbId) {
                        try {
                            const dr = await fetch(`/api/tmdb/tv/detail/${r._tmdbId}`);
                            const dd = await dr.json();
                            if (dd.production_companies?.[0]?.name) r.creador = dd.production_companies[0].name;

                            const temporadas = (dd.seasons || [])
                                .filter(s => s.season_number != null)
                                .map(s => ({
                                    tipo:      s.season_number === 0 ? "especial" : "normal",
                                    nombre:    s.name || null,
                                    episodios: s.episode_count || null,
                                    imagen:    s.poster_path ? `https://image.tmdb.org/t/p/w500${s.poster_path}` : null,
                                    anio:      s.air_date ? new Date(s.air_date).getFullYear() : null
                                }));
                            if (temporadas.length) r.temporadas = temporadas;
                        } catch (_) { /* si falla, se deja sin creador/temporadas */ }
                    }

                    fillFn(r);
                });
                item.addEventListener("mouseenter", () => {
                    selectedIdx = i;
                    items.forEach((el, j) => el.classList.toggle("selected", j === i));
                });

                dropdown.appendChild(item);
                items.push(item);
            });

        } catch (err) {
            btn.classList.remove("loading");
            if (err.name !== "AbortError") {
                dropdown.innerHTML = `<div class="api-search-empty">Error al buscar. Intenta de nuevo.</div>`;
            }
        }
    }

    // Eventos del input
    inputEl.addEventListener("input", () => {
        clearTimeout(_apiSearchTimer);
        const q = inputEl.value.trim();
        if (q.length < 2) { cerrarDropdown(); return; }
        _apiSearchTimer = setTimeout(() => buscar(q), 400);
    });

    // Teclado: flechas y Enter
    inputEl.addEventListener("keydown", (e) => {
        const items = dropdown.querySelectorAll(".api-result-item");
        if (dropdown.style.display === "none" || !items.length) return;

        if (e.key === "ArrowDown") {
            e.preventDefault();
            selectedIdx = Math.min(selectedIdx + 1, items.length - 1);
            items.forEach((el, j) => el.classList.toggle("selected", j === selectedIdx));
            items[selectedIdx]?.scrollIntoView({ block: "nearest" });
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            selectedIdx = Math.max(selectedIdx - 1, 0);
            items.forEach((el, j) => el.classList.toggle("selected", j === selectedIdx));
            items[selectedIdx]?.scrollIntoView({ block: "nearest" });
        } else if (e.key === "Enter" && selectedIdx >= 0) {
            e.preventDefault();
            items[selectedIdx]?.click();
        } else if (e.key === "Escape") {
            cerrarDropdown();
        }
    });

    // Botón de búsqueda manual
    btn.addEventListener("click", () => {
        const q = inputEl.value.trim();
        if (q.length >= 2) buscar(q);
    });

    // Cerrar al hacer click afuera
    document.addEventListener("click", (e) => {
        if (!wrap.contains(e.target)) cerrarDropdown();
    }, true);
}

// ═══════════════════════════════════════════════════════════════
// ── FUNCIONES DE RELLENO POR TIPO ────────────────────────────────
// Cada función recibe los datos normalizados y los mete
// en los campos del formulario correcto.
// ═══════════════════════════════════════════════════════════════

/**
 * Rellena campos comunes a todos los formularios.
 * Soporta tanto cat-forms (categoria.html) como form-modal (index.html).
 *
 * @param {Object} data     - Datos normalizados del adaptador
 * @param {string} formId   - "inline" | "fmm" | "new"
 * @param {string} tipo     - Tipo de categoría
 */
function _fillCamposComunes(data, formId, tipo, soloVacios = false) {
    const form = formId === "fmm"
        ? document.getElementById("form-modal-campos")
        : document.getElementById("formulario");

    if (!form) return;

    // Helper: busca input por name dentro del form, incluyendo dentro de .num-wrap
    function getInput(name) {
        return form.querySelector(`[name="${name}"]`);
    }
    // Cuando soloVacios=true, no pisar un campo que ya tenga algo escrito
    // (se usa para la búsqueda manual "suplemento" de IGDB, que solo debe
    // rellenar huecos, nunca reemplazar lo que ya trajo RAWG)
    const vacioOk = (input) => !soloVacios || !input.value.trim();

    // Imagen
    const imgInput = getInput("imagen");
    if (imgInput && data.imagen && vacioOk(imgInput)) imgInput.value = data.imagen;

    // Año
    const anioInput = getInput("anio");
    if (anioInput && data.anio && vacioOk(anioInput)) anioInput.value = data.anio;

    // Creador
    const creadorInput = getInput("creador");
    if (creadorInput && data.creador && vacioOk(creadorInput)) creadorInput.value = data.creador;

    // Estudio (por ahora, solo películas)
    const estudioInput = getInput("estudio");
    if (estudioInput && data.estudio && vacioOk(estudioInput)) estudioInput.value = data.estudio;

    // Duración
    const durInput = getInput("duracion");
    if (durInput && data.duracion && vacioOk(durInput)) durInput.value = data.duracion;

    // Estado de serie
    if (data.estadoSerie) {
        const selEst = getInput("estadoSerie");
        if (selEst) {
            for (const opt of selEst.options) {
                if (opt.value === data.estadoSerie) { selEst.value = data.estadoSerie; break; }
            }
        }
    }

    // Páginas totales (libros)
    if (data.paginasTotales) {
        const pagInput = getInput("paginasTotales");
        if (pagInput) pagInput.value = data.paginasTotales;
    }

    // Capítulos totales (cómics/mangas vía Open Library pueden no tenerlo)
    if (data.capitulosTotales) {
        const capInput = getInput("capitulosTotales");
        if (capInput) capInput.value = data.capitulosTotales;
    }

    // Géneros: seleccionar chips que coincidan
    if (data.generos?.length) {
        setTimeout(() => {
            // Buscar el contenedor de chips — puede estar en el form-modal o en el form inline
            const chipsContainer = document.getElementById("generos-chips");
            if (!chipsContainer) return;
            const color = CONFIG[tipo]?.color || "#3ff0e0";

            // Primero deseleccionar todos
            chipsContainer.querySelectorAll(".genero-chip").forEach(chip => {
                chip.classList.remove("seleccionado");
                chip.style.background  = "transparent";
                chip.style.color       = "var(--muted)";
                chip.style.borderColor = "var(--border2)";
                chip.removeAttribute("data-seleccionado");
            });

            // Luego seleccionar los que coincidan
            chipsContainer.querySelectorAll(".genero-chip").forEach(chip => {
                const genero = chip.getAttribute("data-genero") || "";
                const selec  = data.generos.some(g => {
                    const gL = g.toLowerCase().trim();
                    const cL = genero.toLowerCase().trim();
                    return gL === cL || gL.includes(cL) || cL.includes(gL);
                });
                if (!selec) return;
                chip.classList.add("seleccionado");
                chip.style.background  = color + "20";
                chip.style.borderColor = color;
                chip.style.color       = color;
                chip.style.fontWeight  = "600";
                chip.style.boxShadow   = `0 0 0 1px ${color}40`;
                chip.setAttribute("data-seleccionado", "true");
            });
        }, 350);
    }

        // Plataformas — para form-modal (fmm)
    if (formId === "fmm" && data.plataformas?.length) {
        setTimeout(() => {
            const cfg = CONFIG[tipo];
            if (!cfg?.usaPlataforma) return;
            const chips = document.getElementById("plat-chips-fmm");
            if (!chips) return;
            data.plataformas.forEach(p => {
                if (!p || p === "Otro") return;
                // Comparación directa por valor (no CSS.escape) para evitar
                // falsos negativos con nombres que tienen espacios o símbolos
                const yaExiste = [...chips.querySelectorAll("[data-plat]")].some(el => el.dataset.plat === p);
                if (yaExiste) return;
                chips.insertAdjacentHTML("beforeend", fmmRenderChip(p));
            });
        }, 80);
    }

     // Plataformas — para cat-form inline
    if (formId === "inline" && data.plataformas?.length) {
        setTimeout(() => {
            const platInput = form.querySelector('[name="plataforma"]');
            if (platInput) platInput.value = data.plataformas[0] || "";
        }, 60);
    }

    // Títulos alternativos (animes/mangas: inglés y español)
    if (data.titulos_alt?.length) {
        setTimeout(() => {
            const suffix = formId === "fmm" ? "new" : formId === "inline" ? "inline" : "edit";
            const cont   = document.getElementById(`titulos-alt-container-${suffix}`);
            if (!cont) return;
            // Solo añadir si el contenedor está vacío
            if (cont.children.length > 0) return;
            data.titulos_alt.forEach(t => {
                if (!t) return;
                if (typeof tituloAltContador === "undefined") window.tituloAltContador = 0;
                const i = tituloAltContador++;
                const div = document.createElement("div");
                div.id = `titulo-alt-row-${i}`;
                div.style.cssText = "display:flex;gap:0.5rem;align-items:center";
                div.innerHTML = `
                    <input type="text" id="titulo-alt-val-${i}" value="${esc(t)}"
                        placeholder="Título alternativo" style="flex:1">
                    <button type="button" onclick="document.getElementById('titulo-alt-row-${i}').remove()"
                        style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);
                        border-radius:6px;padding:0.3rem 0.6rem;cursor:pointer;flex-shrink:0">✕</button>`;
                cont.appendChild(div);
            });
        }, 100);
    }
}

/** Rellena temporadas (series/animes) */
function _fillTemporadas(temporadas, prefix) {
    if (!temporadas?.length) return;
    // form-modal usa el sufijo "new", cat-form inline usa "inline"
    const suffix = prefix === "fmm" ? "new" : prefix;
    const cont = document.getElementById(`temporadas-container-${suffix}`);
    if (!cont) return;
    cont.innerHTML = "";
    temporadaContador = 0;

        temporadas.forEach(t => {
        if (typeof agregarFilaTemporada === "function") {
            agregarFilaTemporada(suffix);
            const idx = temporadaContador - 1;
            // Los IDs que genera agregarFilaTemporada son: temp-tipo-{idx} y temp-caps-{idx}
            const tipoSel     = document.getElementById(`temp-tipo-${idx}`);
            const capsInput   = document.getElementById(`temp-caps-${idx}`);
            const nombreInput = document.getElementById(`temp-nombre-${idx}`);
            const imgInput    = document.getElementById(`temp-imagen-${idx}`);
            const anioInput   = document.getElementById(`temp-anio-${idx}`);
            if (tipoSel) {
                // Mapear el tipo del adaptador al valor del select
                const tipoMap = {
                    "Temporada": "normal",
                    "normal":    "normal",
                    "ova":       "ova",
                    "OVA":       "ova",
                    "especial":  "especial",
                    "Especial":  "especial",
                    "pelicula":  "pelicula",
                    "Película":  "pelicula",
                    "ona":       "ona",
                    "ONA":       "ona"
                };
                tipoSel.value = tipoMap[t.tipo] || "normal";
            }
            if (capsInput) capsInput.value = t.episodios || t.capitulos || "";
            if (nombreInput && t.nombre) nombreInput.value = t.nombre;
            if (imgInput && t.imagen)    imgInput.value    = t.imagen;
            if (anioInput && t.anio)     anioInput.value   = t.anio;
        }
    });
}

/** Rellena tomos (mangas/comics) */
function _fillTomos(tomos, prefix) {
    if (!tomos?.length) return;
    const suffix = prefix === "fmm" ? "new" : prefix;
    const cont = document.getElementById(`tomos-container-${suffix}`);
    if (!cont) return;
    cont.innerHTML = "";
    tomoContador = 0;

    // Convertir formato Jikan (capituloInicio/capituloFin) o formato simple (nombre/capitulos)
    // Solo añadir hasta 20 tomos para no colapsar el form
    const limit = Math.min(tomos.length, 20);
    for (let i = 0; i < limit; i++) {
        const t = tomos[i];
        if (typeof agregarFilaTomo === "function") {
            agregarFilaTomo(suffix);
            const idx = tomoContador - 1;
            // Los IDs que genera agregarFilaTomo son: tomo-inicio-{idx} y tomo-fin-{idx}
            const inicioInput = document.getElementById(`tomo-inicio-${idx}`);
            const finInput    = document.getElementById(`tomo-fin-${idx}`);

            if (t.capituloInicio != null && inicioInput) inicioInput.value = t.capituloInicio;
            if (t.capituloFin    != null && finInput)    finInput.value    = t.capituloFin;

            // Si viene del adaptador Jikan (solo tiene nombre y capitulos por tomo)
            if (t.capitulos && inicioInput && finInput && t.capituloInicio == null) {
                const inicio = i === 0 ? 1 : (i * t.capitulos + 1);
                inicioInput.value = inicio;
                finInput.value    = inicio + t.capitulos - 1;
            }
        }
    }
}

/** Rellena plataformas (juegos/animes/peliculas/series) */
function _fillPlataformas(plataformas, formId) {
    if (!plataformas?.length) return;
    const suffix = formId === "fmm" ? "fmm" : formId;

    plataformas.forEach(p => {
        if (p === "Otro" || !p) return;
        const sel = document.getElementById(`plat-sel-${suffix}`);
        if (!sel) return;
        // Seleccionar en el select y hacer click en "Añadir"
        sel.value = p;
        if (formId === "fmm" && typeof fmmAgregarPlataforma === "function") {
            fmmAgregarPlataforma();
        } else if (typeof agregarPlataforma === "function") {
            // Para cat-forms pasamos el ID del item (null en create)
            // Simulamos click del botón de plataforma
            const btn = sel.parentElement?.querySelector("button");
            if (btn) btn.click();
        }
    });
}

// ═══════════════════════════════════════════════════════════════
// ── INTEGRACIÓN CON LOS FORMULARIOS ──────────────────────────────
// ═══════════════════════════════════════════════════════════════

/**
 * Inyecta el autocompletado en el form-modal (index.html y categoria.html).
 * Se llama después de buildFormModalCampos().
 */
function apiSearchInyectarEnFormModal(tipo) {
    const form    = document.getElementById("form-modal-campos");
    if (!form) return;

    const inputEl = form.querySelector('[name="titulo"]');
    if (!inputEl) return;

    const formId  = "fmm";

    apiSearchAttach(inputEl, tipo, formId, (data) => {
        _fillCamposComunes(data, formId, tipo);

        // Temporadas (series/animes)
        if (data.temporadas) {
            setTimeout(() => _fillTemporadas(data.temporadas, formId), 50);
        }
        // Tomos (mangas/comics)
        if (data.tomos) {
            setTimeout(() => _fillTomos(data.tomos, formId), 50);
        }

        _mostrarToast(`✓ Datos de "${data.titulo}" cargados automáticamente`, CONFIG[tipo]?.color);
    });

    if (tipo === "juegos") _inyectarBotonIgdbManual(inputEl, "fmm");
}

/**
 * Inyecta el autocompletado en cat-forms (categoria.html).
 * Se llama después de crearFormulario().
 */
function apiSearchInyectarEnCatForm(tipo) {
    const form    = document.getElementById("formulario");
    if (!form) return;

    const inputEl = form.querySelector('[name="titulo"]');
    if (!inputEl) return;

    const formId  = "inline";

    apiSearchAttach(inputEl, tipo, formId, (data) => {
        _fillCamposComunes(data, formId, tipo);

        if (data.temporadas) {
            setTimeout(() => _fillTemporadas(data.temporadas, formId), 50);
        }
        if (data.tomos) {
            setTimeout(() => _fillTomos(data.tomos, formId), 50);
        }

        _mostrarToast(`✓ Datos de "${data.titulo}" cargados automáticamente`, CONFIG[tipo]?.color);
    });

    if (tipo === "juegos") _inyectarBotonIgdbManual(inputEl, "inline");
}

// ── Toast de confirmación ─────────────────────────────────────
function _mostrarToast(msg, color = "#3ff0e0") {
    const prev = document.getElementById("api-toast");
    if (prev) prev.remove();

    const toast = document.createElement("div");
    toast.id    = "api-toast";
    toast.style.cssText = `
        position: fixed;
        bottom: 1.5rem;
        left: 50%;
        transform: translateX(-50%) translateY(10px);
        background: #141720;
        border: 1px solid ${color}40;
        color: ${color};
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.75rem;
        padding: 0.6rem 1.1rem;
        border-radius: 8px;
        z-index: 999999;
        box-shadow: 0 4px 20px rgba(0,0,0,0.5);
        opacity: 0;
        transition: opacity 0.2s, transform 0.2s;
        pointer-events: none;
        white-space: nowrap;
    `;
    toast.textContent = msg;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
        toast.style.opacity   = "1";
        toast.style.transform = "translateX(-50%) translateY(0)";
    });

    setTimeout(() => {
        toast.style.opacity   = "0";
        toast.style.transform = "translateX(-50%) translateY(10px)";
        setTimeout(() => toast.remove(), 250);
    }, 3000);
}

// ═══════════════════════════════════════════════════════════════
// ── MONKEY-PATCH: HOOKING AUTOMÁTICO ────────────────────────────
// Sobrescribimos buildFormModalCampos y crearFormulario para
// que el autocomplete se inyecte automáticamente al construir
// el form, sin tocar los archivos originales.
// ═══════════════════════════════════════════════════════════════

(function hookForms() {
    // Hook buildFormModalCampos (form-modal.js)
    const _origBuild = window.buildFormModalCampos;
    if (typeof _origBuild === "function") {
        window.buildFormModalCampos = function(t) {
            _origBuild.call(this, t);
            // Esperar al siguiente tick para que el DOM esté construido
            setTimeout(() => apiSearchInyectarEnFormModal(t), 0);
        };
    } else {
        // Si aún no está cargado, esperamos
        document.addEventListener("DOMContentLoaded", () => {
            const _orig = window.buildFormModalCampos;
            if (typeof _orig === "function") {
                window.buildFormModalCampos = function(t) {
                    _orig.call(this, t);
                    setTimeout(() => apiSearchInyectarEnFormModal(t), 0);
                };
            }
        });
    }

    // Hook crearFormulario (cat-forms.js)
    const _origCrear = window.crearFormulario;
    if (typeof _origCrear === "function") {
        window.crearFormulario = function() {
            _origCrear.call(this);
            const t = window.tipo || new URLSearchParams(window.location.search).get("tipo");
            if (t) setTimeout(() => apiSearchInyectarEnCatForm(t), 0);
        };
    } else {
        document.addEventListener("DOMContentLoaded", () => {
            const _orig = window.crearFormulario;
            if (typeof _orig === "function") {
                window.crearFormulario = function() {
                    _orig.call(this);
                    const t = window.tipo || new URLSearchParams(window.location.search).get("tipo");
                    if (t) setTimeout(() => apiSearchInyectarEnCatForm(t), 0);
                };
            }
        });
    }
})();

// ═══════════════════════════════════════════════════════════════
// ── BÚSQUEDA PARA FORMULARIO DE EDICIÓN ────────────────────────
// Rellena solo los campos vacíos, sin sobreescribir los que
// ya tienen datos.
// ═══════════════════════════════════════════════════════════════

async function apiEditBuscar(id) {
    const btn     = document.getElementById(`btn-api-edit-${id}`);
    const titInput = document.getElementById(`input-titulo-${id}`);
    if (!titInput) return;

    const query = titInput.value.trim();
    if (query.length < 2) {
        _mostrarToast("Escribe un título para buscar", "#ef4444");
        return;
    }

    // Detectar tipo desde config global (cat-forms context)
    const tipoActual = (typeof config !== "undefined" && config) ? (
        Object.entries(CONFIG).find(([, v]) => v === config)?.[0]
    ) : null;

    if (!tipoActual || !API_ADAPTERS[tipoActual]) {
        _mostrarToast("Búsqueda no disponible para este tipo", "#ef4444");
        return;
    }

    // Estado de carga en el botón
    if (btn) {
        btn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="2.5" stroke-linecap="round"
            style="animation:api-spin 0.8s linear infinite">
            <path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> Buscando...`;
        btn.disabled = true;
    }

    try {
        const ctrl     = new AbortController();
        const resultados = await API_ADAPTERS[tipoActual].buscar(query, ctrl.signal);

        if (!btn) return;
        btn.disabled = false;

        if (!resultados?.length) {
            _mostrarToast("Sin resultados para ese título", "#ef4444");
            btn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                <circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg> Buscar en APIs`;
            return;
        }

        // Mostrar mini-dropdown de selección
        _apiEditMostrarDropdown(id, tipoActual, resultados, btn);

    } catch (err) {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                <circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg> Buscar en APIs`;
        }
        if (err.name !== "AbortError") _mostrarToast("Error al buscar", "#ef4444");
    }
}

function _apiEditMostrarDropdown(id, tipoActual, resultados, anchorBtn) {
    // Eliminar dropdown previo si existe
    document.getElementById("api-edit-dropdown")?.remove();

    const color   = CONFIG[tipoActual]?.color ?? "#888";
    const adapter = API_ADAPTERS[tipoActual];

    const dropdown = document.createElement("div");
    dropdown.id    = "api-edit-dropdown";
    dropdown.style.cssText = `
        position: absolute;
        top: calc(100% + 4px);
        left: 0;
        right: 0;
        background: #141720;
        border: 1px solid rgba(255,255,255,0.12);
        border-radius: 10px;
        z-index: 99999;
        max-height: 320px;
        overflow-y: auto;
        box-shadow: 0 8px 32px rgba(0,0,0,0.6);
        scrollbar-width: thin;
    `;

    resultados.slice(0, 8).forEach(r => {
        const item = document.createElement("div");
        item.style.cssText = `
            display:flex;align-items:center;gap:0.75rem;
            padding:0.6rem 0.85rem;cursor:pointer;
            border-bottom:1px solid rgba(255,255,255,0.05);
            transition:background 0.12s;
        `;
        item.onmouseover = () => item.style.background = "rgba(255,255,255,0.06)";
        item.onmouseout  = () => item.style.background = "transparent";

        const posterHTML = r.imagen
            ? `<div style="width:32px;height:46px;border-radius:4px;overflow:hidden;flex-shrink:0">
                <img src="${esc(r.imagen)}" style="width:100%;height:100%;object-fit:cover"
                    onerror="this.style.display='none'">
               </div>`
            : `<div style="width:32px;height:46px;border-radius:4px;background:#1b2030;
                flex-shrink:0;display:flex;align-items:center;justify-content:center;
                font-size:1rem;opacity:0.4">${adapter.emoji}</div>`;

        item.innerHTML = `
            ${posterHTML}
            <div style="flex:1;min-width:0">
                <div style="font-family:'DM Sans',sans-serif;font-size:0.82rem;font-weight:500;
                    color:#f0f2f7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                    ${esc(r.titulo)}
                </div>"
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;
                    color:#6b7280;margin-top:2px">${esc(r.meta || "")}</div>
            </div>
            ${r.badge ? `<span style="font-family:'JetBrains Mono',monospace;font-size:0.58rem;
                padding:2px 7px;border-radius:99px;border:1px solid ${color}40;
                color:${color};flex-shrink:0">${esc(r.badge)}</span>` : ""}
        `;

                item.addEventListener("click", async () => {
            dropdown.remove();

            // Para juegos: buscar póster vertical de Steam
            if (tipoActual === "juegos" && r._rawgId) {
                try {
                    const dr = await fetch(`/api/rawg/detail/${r._rawgId}`);
                    const dd = await dr.json();
                    if (dd._steam_poster) r.imagen = dd._steam_poster;
                    if (!r.creador && dd.developers?.[0]?.name) r.creador = dd.developers[0].name;
                } catch (_) {}
            }

                        // Para películas: obtener estudio, director, duración y títulos alternativos
            if (tipoActual === "peliculas" && r._tmdbId) {
                try {
                    const dr = await fetch(`/api/tmdb/movie/detail/${r._tmdbId}`);
                    const dd = await dr.json();
                    if (!r.estudio && dd.production_companies?.[0]?.name) r.estudio = dd.production_companies[0].name;
                    const director = dd.credits?.crew?.find(c => c.job === "Director");
                    if (!r.creador && director?.name) r.creador = director.name;
                    if (!r.duracion && dd.runtime) r.duracion = `${dd.runtime} min`;

                    const titulosAlt = _filtrarTitulosAltPeliculas(dd.alternative_titles?.titles, r.titulo);
                    if (titulosAlt.length) r.titulos_alt = titulosAlt;
                } catch (_) { /* si falla, se dejan esos campos vacíos */ }
            }

            // Para series: obtener estudio/productora y títulos alternativos
            // (las temporadas NO se tocan aquí — en edición ya existen y se
            // gestionan fila por fila con el botón 📺 de cada temporada)
            if (tipoActual === "series" && r._tmdbId) {
                try {
                    const dr = await fetch(`/api/tmdb/tv/detail/${r._tmdbId}`);
                    const dd = await dr.json();
                    if (!r.creador && dd.production_companies?.[0]?.name) r.creador = dd.production_companies[0].name;

                    const titulosAlt = _filtrarTitulosAltPeliculas(dd.alternative_titles?.titles, r.titulo);
                    if (titulosAlt.length) r.titulos_alt = titulosAlt;
                } catch (_) { /* si falla, se dejan esos campos vacíos */ }
            }

            _apiEditRellenarCampos(id, tipoActual, r);
        });

        dropdown.appendChild(item);
    });

    // Insertar el dropdown relativo al contenedor del título
    const wrap = anchorBtn?.closest("div[style*='position:relative']") ?? anchorBtn?.parentElement;
    if (wrap) {
        wrap.style.position = "relative";
        wrap.appendChild(dropdown);
    }

    // Cerrar al hacer click fuera
    const cerrar = (e) => {
        if (!dropdown.contains(e.target) && e.target !== anchorBtn) {
            dropdown.remove();
            document.removeEventListener("click", cerrar, true);
        }
    };
    setTimeout(() => document.addEventListener("click", cerrar, true), 0);

    // Restaurar texto del botón
    if (anchorBtn) {
        anchorBtn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg> Buscar en APIs`;
    }
}

function _apiEditRellenarCampos(id, tipoActual, data) {
    // El título SÍ se actualiza siempre (no solo si está vacío) — al elegir
    // un resultado concreto del buscador, el usuario está confirmando que
    // ese es el título correcto, corrigiendo mayúsculas/variaciones menores
    // respecto a lo que haya escrito a mano.
    if (data.titulo) {
        const tituloInput = document.getElementById(`input-titulo-${id}`);
        if (tituloInput) tituloInput.value = data.titulo;
    }

    // El resto de campos solo se rellenan si están vacíos — nunca se sobreescriben

    const fillIfEmpty = (elId, valor) => {
        if (!valor) return;
        const el = document.getElementById(elId);
        if (el && !el.value.trim()) el.value = valor;
    };

    const fillSelectIfDefault = (elId, valor, defaultVals = ["0", ""]) => {
        if (!valor) return;
        const el = document.getElementById(elId);
        if (el && defaultVals.includes(el.value)) {
            for (const opt of el.options) {
                if (opt.value === valor) { el.value = valor; break; }
            }
        }
    };

    // Imagen principal — solo si está vacía
    fillIfEmpty(`input-imagen-${id}`, data.imagen);

    // Año
    fillIfEmpty(`input-anio-${id}`, data.anio);

    // Creador
    fillIfEmpty(`input-creador-${id}`, data.creador);

    // Duración
    fillIfEmpty(`input-duracion-${id}`, data.duracion);

    // Estudio (por ahora, solo películas)
    fillIfEmpty(`input-estudio-${id}`, data.estudio);

    // Estado de la obra
    if (data.estadoSerie) fillSelectIfDefault(`estadoSerie-${id}`, data.estadoSerie);

    // Páginas totales
    fillIfEmpty(`paginasTotales-${id}`, data.paginasTotales);

    // Capítulos totales
    fillIfEmpty(`capitulosTotales-${id}`, data.capitulosTotales);

    // Géneros — solo añadir los que faltan, no quitar los existentes
    if (data.generos?.length) {
        setTimeout(() => {
            const color = CONFIG[tipoActual]?.color ?? "#888";
            const chips = document.getElementById("generos-chips");
            if (!chips) return;
            chips.querySelectorAll(".genero-chip").forEach(chip => {
                if (chip.classList.contains("seleccionado")) return; // ya está, no tocar
                const genero = chip.getAttribute("data-genero") ?? "";
                const match  = data.generos.some(g => {
                    const gL = g.toLowerCase().trim();
                    const cL = genero.toLowerCase().trim();
                    return gL === cL || gL.includes(cL) || cL.includes(gL);
                });
                if (!match) return;
                chip.classList.add("seleccionado");
                chip.style.background  = color + "20";
                chip.style.borderColor = color;
                chip.style.color       = color;
                chip.style.fontWeight  = "600";
                chip.style.boxShadow   = `0 0 0 1px ${color}40`;
                chip.setAttribute("data-seleccionado", "true");
            });
        }, 50);
    }

        // Plataformas — solo añadir las que faltan como chips
    if (data.plataformas?.length && CONFIG[tipoActual]?.usaPlataforma) {
        setTimeout(() => {
            const chips = document.getElementById(`plat-chips-${id}`);
            if (!chips) return;
            data.plataformas.forEach(p => {
                if (!p || p === "Otro") return;
                // Comparación directa por texto visible (no CSS.escape) para evitar
                // falsos negativos con nombres que tienen espacios o símbolos
                const yaExiste = [...chips.children].some(el => el.textContent.trim().startsWith(p));
                if (yaExiste) return;
                chips.insertAdjacentHTML("beforeend", renderPlataformaChip(p, id));
            });
        }, 50);
    }

        // Títulos alternativos — solo añadir si el contenedor está vacío
    if (data.titulos_alt?.length) {
        setTimeout(() => {
            const cont = document.getElementById("titulos-alt-container-edit");
            if (!cont || cont.children.length > 0) return;
            data.titulos_alt.forEach(t => {
                if (!t) return;
                const i = tituloAltContador++;
                const div = document.createElement("div");
                div.id = `titulo-alt-row-${i}`;
                div.style.cssText = "display:flex;gap:0.5rem;align-items:center";
                div.innerHTML = `
                    <input type="text" id="titulo-alt-val-${i}" value="${esc(t)}"
                        placeholder="Título alternativo" style="flex:1">
                    <button type="button" onclick="document.getElementById('titulo-alt-row-${i}').remove()"
                        style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);
                        border-radius:6px;padding:0.3rem 0.6rem;cursor:pointer;flex-shrink:0">✕</button>`;
                cont.appendChild(div);
            });
        }, 100);
    }

    // Temporadas — solo si el contenedor está vacío
    if (data.temporadas?.length) {
        const cont = document.getElementById("temporadas-container");
        if (cont && !cont.children.length) {
            setTimeout(() => _fillTemporadas(data.temporadas, "edit"), 50);
        }
    }

    // Tomos — solo si el contenedor está vacío
    if (data.tomos?.length) {
        const cont = document.getElementById("tomos-container");
        if (cont && !cont.children.length) {
            setTimeout(() => _fillTomos(data.tomos, "edit"), 50);
        }
    }

    // Títulos alternativos — solo añadir si el contenedor está vacío
    if (data.titulos_alt?.length) {
        setTimeout(() => {
            const cont = document.getElementById("titulos-alt-container-edit");
            if (!cont || cont.children.length > 0) return;
            data.titulos_alt.forEach(t => {
                if (!t) return;
                const i = tituloAltContador++;
                const div = document.createElement("div");
                div.id = `titulo-alt-row-${i}`;
                div.style.cssText = "display:flex;gap:0.5rem;align-items:center";
                div.innerHTML = `
                    <input type="text" id="titulo-alt-val-${i}" value="${esc(t)}"
                        placeholder="Título alternativo" style="flex:1">
                    <button type="button" onclick="document.getElementById('titulo-alt-row-${i}').remove()"
                        style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);
                        border-radius:6px;padding:0.3rem 0.6rem;cursor:pointer;flex-shrink:0">✕</button>`;
                cont.appendChild(div);
            });
        }, 100);
    }

    _mostrarToast(`Datos de "${data.titulo}" aplicados a campos vacíos`, CONFIG[tipoActual]?.color);
}

// ═══════════════════════════════════════════════════════════════
// ── BÚSQUEDA POR TEMPORADA / TOMO ───────────────────────────────
// ═══════════════════════════════════════════════════════════════

async function apiBuscarTemporada(idx, tipoActual, modo) {
    const nombreInput = document.getElementById(`temp-nombre-${idx}`);
    const btn         = document.getElementById(`btn-api-temp-${idx}`);
    const dropdown    = document.getElementById(`api-temp-dropdown-${idx}`);
    if (!nombreInput || !dropdown) return;

    // Usa el título principal del formulario como base de búsqueda — si además
    // escribiste algo en el campo de esta fila (ej: "2", "movie"), se combina
    // como refinamiento para encontrar esa temporada/película específica.
    const tituloPrincipal = _obtenerTituloFormActual();
    const textoFila       = nombreInput.value.trim();
    const query = textoFila && textoFila !== tituloPrincipal
        ? `${tituloPrincipal} ${textoFila}`
        : tituloPrincipal;

    if (!query || query.length < 2) {
        _mostrarToast("Escribe primero el título principal arriba", "#ef4444");
        return;
    }

    const color   = CONFIG[tipoActual]?.color ?? "#888";
    const adapter = API_ADAPTERS[tipoActual];
    if (!adapter) return;

    // Estado cargando
    if (btn) { btn.innerHTML = `...`; btn.disabled = true; }
    dropdown.style.display = "none";

    try {
        const ctrl       = new AbortController();
        const resultados = await adapter.buscar(query, ctrl.signal);
        if (btn) { btn.disabled = false; btn.innerHTML = `Buscar`; }

        if (!resultados?.length) {
            _mostrarToast("Sin resultados", "#ef4444");
            return;
        }

        // Construir dropdown
        dropdown.innerHTML = "";
        resultados.slice(0, 8).forEach(r => {
            const item = document.createElement("div");
            item.style.cssText = `display:flex;align-items:center;gap:0.75rem;
                padding:0.55rem 0.85rem;cursor:pointer;
                border-bottom:1px solid rgba(255,255,255,0.05);transition:background 0.12s`;
            item.onmouseover = () => item.style.background = "rgba(255,255,255,0.06)";
            item.onmouseout  = () => item.style.background = "transparent";

            const poster = r.imagen
                ? `<img src="${esc(r.imagen)}" style="width:28px;height:40px;object-fit:cover;
                    border-radius:4px;flex-shrink:0" onerror="this.style.display='none'">`
                : `<span style="font-size:1rem;flex-shrink:0;opacity:0.4">${adapter.emoji}</span>`;

            item.innerHTML = `
                ${poster}
                <div style="flex:1;min-width:0">
                    <div style="font-size:0.8rem;font-weight:500;color:#f0f2f7;
                        white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.titulo)}</div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.62rem;
                        color:#6b7280;margin-top:2px">${esc(r.meta || "")}</div>
                </div>
                ${r.badge ? `<span style="font-family:'JetBrains Mono',monospace;font-size:0.58rem;
                    padding:2px 7px;border-radius:99px;border:1px solid ${color}40;
                    color:${color};flex-shrink:0">${esc(r.badge)}</span>` : ""}`;

                item.addEventListener("click", async () => {
                dropdown.style.display = "none";

                // Rellenar campos de la fila — el nombre SÍ se sobrescribe siempre,
                // ya que elegir un resultado de la lista confirma que ese es el
                // título correcto (a diferencia de imagen/episodios, que solo se
                // rellenan si están vacíos)
                if (nombreInput) nombreInput.value = r.titulo;

                // Episodios — si el resultado tiene temporadas, usar la primera
                const caps = r.temporadas?.[0]?.episodios ?? null;
                const capsInput = document.getElementById(`temp-caps-${idx}`);
                if (capsInput && !capsInput.value && caps) capsInput.value = caps;

                // Imagen
                let imagen = r.imagen || null;
                if (tipoActual === "juegos" && r._rawgId) {
                    try {
                        const dr = await fetch(`/api/rawg/detail/${r._rawgId}`);
                        const dd = await dr.json();
                        if (dd._steam_poster) imagen = dd._steam_poster;
                    } catch (_) {}
                }
                const imgInput = document.getElementById(`temp-imagen-${idx}`);
                if (imgInput && !imgInput.value.trim() && imagen) imgInput.value = imagen;

                _mostrarToast(`Datos de "${r.titulo}" aplicados`, color);
            });

            dropdown.appendChild(item);
        });

        dropdown.style.display = "block";

        // Cerrar al hacer click fuera
        const cerrar = (e) => {
            if (!dropdown.contains(e.target) && e.target?.id !== `btn-api-temp-${idx}`) {
                dropdown.style.display = "none";
                document.removeEventListener("click", cerrar, true);
            }
        };
        setTimeout(() => document.addEventListener("click", cerrar, true), 0);

    } catch (err) {
        if (btn) { btn.disabled = false; btn.innerHTML = `Buscar`; }
        if (err.name !== "AbortError") _mostrarToast("Error al buscar", "#ef4444");
    }
}

async function apiBuscarTomo(idx, tipoActual, modo) {
    const nombreInput = document.getElementById(`tomo-nombre-${idx}`);
    const btn         = document.getElementById(`btn-api-tomo-${idx}`);
    const dropdown    = document.getElementById(`api-tomo-dropdown-${idx}`);
    if (!nombreInput || !dropdown) return;

    const query = nombreInput.value.trim();
    if (query.length < 2) {
        _mostrarToast("Escribe el nombre para buscar", "#ef4444");
        return;
    }

    const color   = CONFIG[tipoActual]?.color ?? "#888";
    const adapter = API_ADAPTERS[tipoActual];
    if (!adapter) return;

    if (btn) { btn.innerHTML = `...`; btn.disabled = true; }
    dropdown.style.display = "none";

    try {
        const ctrl       = new AbortController();
        const resultados = await adapter.buscar(query, ctrl.signal);
        if (btn) { btn.disabled = false; btn.innerHTML = `Buscar`; }

        if (!resultados?.length) {
            _mostrarToast("Sin resultados", "#ef4444");
            return;
        }

        dropdown.innerHTML = "";
        resultados.slice(0, 8).forEach(r => {
            const item = document.createElement("div");
            item.style.cssText = `display:flex;align-items:center;gap:0.75rem;
                padding:0.55rem 0.85rem;cursor:pointer;
                border-bottom:1px solid rgba(255,255,255,0.05);transition:background 0.12s`;
            item.onmouseover = () => item.style.background = "rgba(255,255,255,0.06)";
            item.onmouseout  = () => item.style.background = "transparent";

            const poster = r.imagen
                ? `<img src="${esc(r.imagen)}" style="width:28px;height:40px;object-fit:cover;
                    border-radius:4px;flex-shrink:0" onerror="this.style.display='none'">`
                : `<span style="font-size:1rem;flex-shrink:0;opacity:0.4">${adapter.emoji}</span>`;

            item.innerHTML = `
                ${poster}
                <div style="flex:1;min-width:0">
                    <div style="font-size:0.8rem;font-weight:500;color:#f0f2f7;
                        white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.titulo)}</div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.62rem;
                        color:#6b7280;margin-top:2px">${esc(r.meta || "")}</div>
                </div>
                ${r.badge ? `<span style="font-family:'JetBrains Mono',monospace;font-size:0.58rem;
                    padding:2px 7px;border-radius:99px;border:1px solid ${color}40;
                    color:${color};flex-shrink:0">${esc(r.badge)}</span>` : ""}`;

            item.addEventListener("click", () => {
                dropdown.style.display = "none";

                // Nombre
                if (nombreInput && !nombreInput.value.trim()) nombreInput.value = r.titulo;

                // Imagen
                const imgInput = document.getElementById(`tomo-imagen-${idx}`);
                if (imgInput && !imgInput.value.trim() && r.imagen) imgInput.value = r.imagen;

                _mostrarToast(`Datos de "${r.titulo}" aplicados`, color);
            });

            dropdown.appendChild(item);
        });

        dropdown.style.display = "block";

        const cerrar = (e) => {
            if (!dropdown.contains(e.target) && e.target?.id !== `btn-api-tomo-${idx}`) {
                dropdown.style.display = "none";
                document.removeEventListener("click", cerrar, true);
            }
        };
        setTimeout(() => document.addEventListener("click", cerrar, true), 0);

    } catch (err) {
        if (btn) { btn.disabled = false; btn.innerHTML = `Buscar`; }
        if (err.name !== "AbortError") _mostrarToast("Error al buscar", "#ef4444");
    }
}

// ═══════════════════════════════════════════════════════════════
// ── PORTADAS DE TOMOS POR VOLUMEN (MangaDex) ─────────────────────
// ═══════════════════════════════════════════════════════════════

let _mdxCoversCache = null; // { sourceTitulo, mangaId, portadas } — se reutiliza entre tomos de la misma sesión

// Busca el título del formulario que esté REALMENTE VISIBLE en pantalla —
// tanto formularios de añadir (name="titulo") como de edición
// (input-titulo-{id}, sin atributo name) pueden coexistir ocultos en el DOM
// al mismo tiempo, así que filtramos por visibilidad real antes de leer.
function _esVisible(el) {
    return !!el && el.offsetParent !== null;
}

function _obtenerTituloFormActual() {
    const candidatosDirectos = [...document.querySelectorAll('[name="titulo"]')].filter(_esVisible);
    if (candidatosDirectos.length) return candidatosDirectos[0].value?.trim() || "";

    const candidatosEdit = [...document.querySelectorAll('input[id^="input-titulo-"]')].filter(_esVisible);
    if (candidatosEdit.length) return candidatosEdit[0].value?.trim() || "";

    return "";
}

async function mdxBuscarPortadaTomo(idx) {
    const dropdown = document.getElementById(`api-tomo-dropdown-${idx}`);
    const btn      = document.getElementById(`btn-mdx-tomo-${idx}`);
    if (!dropdown) return;

    const tituloForm = _obtenerTituloFormActual();
    if (!tituloForm || tituloForm.length < 2) {
        _mostrarToast("Escribe primero el título del manga arriba", "#ef4444");
        return;
    }

    if (btn) btn.disabled = true;

    try {
        if (!_mdxCoversCache || _mdxCoversCache.sourceTitulo !== tituloForm) {
            const r = await fetch(`/api/mangadex/search?q=${encodeURIComponent(tituloForm)}`);
            const d = await r.json();
            if (!d?.length) { _mostrarToast("No se encontró el manga en MangaDex", "#ef4444"); return; }

            let elegido = d[0];
            if (d.length > 1) {
                elegido = await _mdxElegirManga(d, dropdown, idx);
                if (!elegido) return; // canceló
            }

            const rc = await fetch(`/api/mangadex/covers/${elegido.id}`);
            const portadas = await rc.json();
            if (!portadas?.length) { _mostrarToast("Ese manga no tiene portadas por volumen en MangaDex", "#ef4444"); return; }

            _mdxCoversCache = { sourceTitulo: tituloForm, mangaId: elegido.id, portadas };
        }

        _mdxMostrarPortadas(idx, dropdown);
    } catch {
        _mostrarToast("Error al buscar portadas", "#ef4444");
    } finally {
        if (btn) btn.disabled = false;
    }
}

function _mdxElegirManga(resultados, dropdown, idx) {
    return new Promise(resolve => {
        dropdown.innerHTML = resultados.map((m, i) => `
            <div style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0.75rem;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.05)"
                onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
                data-mdx-idx="${i}">
                ${m.imagen ? `<img src="${esc(m.imagen)}" style="width:28px;height:40px;object-fit:cover;border-radius:4px;flex-shrink:0">` : ""}
                <span style="font-size:0.8rem">${esc(m.titulo)}</span>
            </div>`).join("");
        dropdown.style.display = "block";
        dropdown.querySelectorAll("[data-mdx-idx]").forEach(el => {
            el.addEventListener("click", () => {
                dropdown.style.display = "none";
                resolve(resultados[parseInt(el.dataset.mdxIdx)]);
            });
        });
        const cerrar = (e) => {
            if (!dropdown.contains(e.target) && e.target?.id !== `btn-mdx-tomo-${idx}`) {
                dropdown.style.display = "none";
                document.removeEventListener("click", cerrar, true);
                resolve(null);
            }
        };
        setTimeout(() => document.addEventListener("click", cerrar, true), 0);
    });
}

function _mdxMostrarPortadas(idx, dropdown) {
    const { portadas } = _mdxCoversCache;
    const volverHTML = `
        <div style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0.75rem;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.1);color:#9ca3af"
            onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
            data-mdx-volver="1">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
            <span style="font-size:0.78rem">Volver a elegir manga</span>
        </div>`;
    dropdown.innerHTML = volverHTML + portadas.map((p, ci) => `
        <div style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0.75rem;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.05)"
            onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
            data-mdx-cover-idx="${ci}">
            <img src="${esc(p.imagen)}" style="width:32px;height:46px;object-fit:cover;border-radius:4px;flex-shrink:0">
            <span style="font-size:0.8rem">Volumen ${p.volumen}</span>
        </div>`).join("");
    dropdown.style.display = "block";
    dropdown.querySelector("[data-mdx-volver]")?.addEventListener("click", () => {
        _mdxCoversCache = null;
        mdxBuscarPortadaTomo(idx);
    });
    dropdown.querySelectorAll("[data-mdx-cover-idx]").forEach(el => {
        el.addEventListener("click", async () => {
            const portada = portadas[parseInt(el.dataset.mdxCoverIdx)];
            if (!portada) return;
            const vol      = portada.volumen;
            const imgInput = document.getElementById(`tomo-imagen-${idx}`);
            if (imgInput) imgInput.value = portada.imagen;
            dropdown.style.display = "none";
            _mostrarToast(`Portada del volumen ${vol} aplicada`, "#e91e63");

            // Rellenar capítulo inicio/fin y año — solo si esas casillas están vacías
            try {
                const r    = await fetch(`/api/mangadex/tomo-info/${mangaId}?volumen=${encodeURIComponent(vol)}`);
                const info = await r.json();
                const inicioInput = document.getElementById(`tomo-inicio-${idx}`);
                const finInput    = document.getElementById(`tomo-fin-${idx}`);
                const anioInput   = document.getElementById(`tomo-anio-${idx}`);
                if (inicioInput && !inicioInput.value && info.capInicio != null) inicioInput.value = info.capInicio;
                if (finInput    && !finInput.value    && info.capFin    != null) finInput.value    = info.capFin;
                if (anioInput   && !anioInput.value   && info.anio      != null) anioInput.value   = info.anio;
            } catch (_) { /* si falla, no pasa nada — la portada ya se aplicó igual */ }
        });
    });

    const cerrar = (e) => {
        if (!dropdown.contains(e.target) && e.target?.id !== `btn-mdx-tomo-${idx}`) {
            dropdown.style.display = "none";
            document.removeEventListener("click", cerrar, true);
        }
    };
    setTimeout(() => document.addEventListener("click", cerrar, true), 0);
}

// ═══════════════════════════════════════════════════════════════
// ── BÚSQUEDA DE DLCs / EXPANSIONES ────────────────────────────────
// ═══════════════════════════════════════════════════════════════

function _dlcBtnLabel() {
    return `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg> Buscar DLCs`;
}

async function apiBuscarDlcs(idx) {
    const dropdown = document.getElementById(`api-dlc-dropdown-${idx}`);
    const btn      = document.getElementById(`btn-api-dlc-${idx}`);
    if (!dropdown) return;

    const tituloJuego = _obtenerTituloFormActual();
    if (!tituloJuego || tituloJuego.length < 2) {
        _mostrarToast("Escribe primero el título del juego arriba", "#ef4444");
        return;
    }

    if (btn) { btn.disabled = true; btn.innerHTML = `...`; }
    dropdown.style.display = "none";

    try {
        const r = await fetch(`/api/rawg/dlcs?titulo=${encodeURIComponent(tituloJuego)}`);
        const d = await r.json();
        if (btn) { btn.disabled = false; btn.innerHTML = `Buscar`; }

        if (!d.results?.length) {
            _mostrarToast("No se encontraron DLCs/expansiones para ese juego", "#ef4444");
            return;
        }

                dropdown.innerHTML = d.results.map((item, i) => `
            <div style="display:flex;align-items:center;gap:0.6rem;padding:0.55rem 0.85rem;cursor:pointer;
                border-bottom:1px solid rgba(255,255,255,0.05)"
                onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
                data-dlc-idx="${i}">
                ${item.imagen
                    ? `<img src="${esc(item.imagen)}" style="width:28px;height:28px;object-fit:cover;border-radius:4px;flex-shrink:0">`
                    : `<span style="width:28px;height:28px;border-radius:4px;background:#1b2030;display:flex;align-items:center;justify-content:center;font-size:0.85rem;flex-shrink:0">🎮</span>`}
                <div style="flex:1;min-width:0">
                    <div style="font-size:0.8rem;color:#f0f2f7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(item.nombre)}</div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.6rem;color:#6b7280">${item.tipo}${item.anio ? " · " + item.anio : ""}</div>
                </div>
            </div>`).join("");
        dropdown.style.display = "block";

                dropdown.querySelectorAll("[data-dlc-idx]").forEach(el => {
            el.addEventListener("click", () => {
                const item        = d.results[parseInt(el.dataset.dlcIdx)];
                const nombreInput = document.getElementById(`dlc-nombre-${idx}`);
                const tipoSelect  = document.getElementById(`dlc-tipo-${idx}`);
                const imagenInput = document.getElementById(`dlc-imagen-${idx}`);
                const anioInput   = document.getElementById(`dlc-anio-${idx}`);
                // Solo rellenar campos vacíos — nunca sobrescribir lo que ya había
                if (nombreInput && !nombreInput.value.trim()) nombreInput.value = item.nombre;
                if (imagenInput && !imagenInput.value.trim() && item.imagen) imagenInput.value = item.imagen;
                if (anioInput && !anioInput.value && item.anio) anioInput.value = item.anio;
                if (tipoSelect && tipoSelect.selectedIndex === 0) {
                    for (const opt of tipoSelect.options) {
                        if (opt.value === item.tipo) { tipoSelect.value = item.tipo; break; }
                    }
                }
                dropdown.style.display = "none";
                _mostrarToast(`"${item.nombre}" aplicado a campos vacíos`, "#7c5cfc");
            });
        });

        const cerrar = (e) => {
            if (!dropdown.contains(e.target) && e.target?.id !== `btn-api-dlc-${idx}`) {
                dropdown.style.display = "none";
                document.removeEventListener("click", cerrar, true);
            }
        };
        setTimeout(() => document.addEventListener("click", cerrar, true), 0);
    } catch {
        if (btn) { btn.disabled = false; btn.innerHTML = `Buscar`; }
        _mostrarToast("Error al buscar DLCs", "#ef4444");
    }
}

// ═══════════════════════════════════════════════════════════════
// ── PORTADAS DE TEMPORADA POR SERIE (TMDB) ────────────────────────
// ═══════════════════════════════════════════════════════════════

let _seriesSeasonsCache = null; // { sourceTitulo, showId, seasons }

async function apiBuscarTemporadaSerie(idx) {
    const dropdown = document.getElementById(`api-temp-dropdown-${idx}`);
    const btn      = document.getElementById(`btn-tmdb-temp-${idx}`);
    if (!dropdown) return;

    const tituloForm = _obtenerTituloFormActual();
    if (!tituloForm || tituloForm.length < 2) {
        _mostrarToast("Escribe primero el título de la serie arriba", "#ef4444");
        return;
    }

    if (btn) btn.disabled = true;

    try {
        if (!_seriesSeasonsCache || _seriesSeasonsCache.sourceTitulo !== tituloForm) {
            const r = await fetch(`/api/tmdb/tv?search=${encodeURIComponent(tituloForm)}`);
            const d = await r.json();
            if (!d.results?.length) { _mostrarToast("No se encontró la serie en TMDB", "#ef4444"); return; }

            let elegida = d.results[0];
            if (d.results.length > 1) {
                elegida = await _tmdbElegirSerie(d.results, dropdown);
                if (!elegida) return; // canceló
            }

            const rd = await fetch(`/api/tmdb/tv/detail/${elegida.id}`);
            const dd = await rd.json();
            const seasons = (dd.seasons || []).filter(s => s.season_number != null);
            if (!seasons.length) { _mostrarToast("Esa serie no tiene temporadas registradas en TMDB", "#ef4444"); return; }

            _seriesSeasonsCache = { sourceTitulo: tituloForm, showId: elegida.id, seasons };
        }

        _tmdbMostrarTemporadas(idx, dropdown);
    } catch {
        _mostrarToast("Error al buscar temporadas", "#ef4444");
    } finally {
        if (btn) btn.disabled = false;
    }
}

function _tmdbElegirSerie(resultados, dropdown) {
    return new Promise(resolve => {
        dropdown.innerHTML = resultados.slice(0, 6).map((s, i) => `
            <div style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0.75rem;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.05)"
                onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
                data-tmdb-serie-idx="${i}">
                ${s.poster_path ? `<img src="https://image.tmdb.org/t/p/w92${s.poster_path}" style="width:28px;height:40px;object-fit:cover;border-radius:4px;flex-shrink:0">` : ""}
                <span style="font-size:0.8rem">${s.name || s.original_name}${s.first_air_date ? ` (${s.first_air_date.split("-")[0]})` : ""}</span>
            </div>`).join("");
        dropdown.style.display = "block";
        dropdown.querySelectorAll("[data-tmdb-serie-idx]").forEach(el => {
            el.addEventListener("click", () => {
                dropdown.style.display = "none";
                resolve(resultados[parseInt(el.dataset.tmdbSerieIdx)]);
            });
        });
        const cerrar = (e) => {
            if (!dropdown.contains(e.target)) {
                dropdown.style.display = "none";
                document.removeEventListener("click", cerrar, true);
                resolve(null);
            }
        };
        setTimeout(() => document.addEventListener("click", cerrar, true), 0);
    });
}

function _tmdbMostrarTemporadas(idx, dropdown) {
    const { seasons } = _seriesSeasonsCache;
    const volverHTML = `
        <div style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0.75rem;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.1);color:#9ca3af"
            onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
            data-tmdb-volver="1">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
            <span style="font-size:0.78rem">Volver a elegir serie</span>
        </div>`;
    dropdown.innerHTML = volverHTML + seasons.map((s, si) => `
        <div style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0.75rem;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.05)"
            onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
            data-tmdb-season-idx="${si}">
            ${s.poster_path ? `<img src="https://image.tmdb.org/t/p/w92${s.poster_path}" style="width:28px;height:40px;object-fit:cover;border-radius:4px;flex-shrink:0">` : `<span style="width:28px;height:40px;border-radius:4px;background:#1b2030;display:flex;align-items:center;justify-content:center;font-size:0.85rem;flex-shrink:0">📺</span>`}
            <span style="font-size:0.8rem">${s.name || `Temporada ${s.season_number}`}${s.episode_count ? ` · ${s.episode_count} eps` : ""}</span>
        </div>`).join("");
    dropdown.style.display = "block";
    dropdown.querySelector("[data-tmdb-volver]")?.addEventListener("click", () => {
        _seriesSeasonsCache = null;
        apiBuscarTemporadaSerie(idx);
    });
            dropdown.querySelectorAll("[data-tmdb-season-idx]").forEach(el => {
        el.addEventListener("click", () => {
            const s = seasons[parseInt(el.dataset.tmdbSeasonIdx)];
            if (!s) return;
            const imgInput     = document.getElementById(`temp-imagen-${idx}`);
            const capsInput    = document.getElementById(`temp-caps-${idx}`);
            const anioInput    = document.getElementById(`temp-anio-${idx}`);
            if (imgInput && s.poster_path) imgInput.value = `https://image.tmdb.org/t/p/w500${s.poster_path}`;
            if (capsInput && !capsInput.value && s.episode_count) capsInput.value = s.episode_count;
            if (anioInput && !anioInput.value && s.air_date) anioInput.value = new Date(s.air_date).getFullYear();
            dropdown.style.display = "none";
            _mostrarToast(`Portada de "${s.name || 'temporada'}" aplicada`, "#00c030");
        });
    });

    const cerrar = (e) => {
        if (!dropdown.contains(e.target) && e.target?.id !== `btn-tmdb-temp-${idx}`) {
            dropdown.style.display = "none";
            document.removeEventListener("click", cerrar, true);
        }
    };
    setTimeout(() => document.addEventListener("click", cerrar, true), 0);
}

// ═══════════════════════════════════════════════════════════════
// ── BÚSQUEDA MANUAL EN IGDB (solo juegos) ──────────────────────
// Botón aparte del buscador automático (RAWG) — se activa a mano y
// solo rellena campos vacíos, útil sobre todo para títulos alternativos
// (RAWG no los tiene en absoluto; IGDB sí).
// ═══════════════════════════════════════════════════════════════

function _inyectarBotonIgdbManual(inputEl, modo, itemId) {
    const wrap = inputEl.closest(".api-titulo-wrap") || inputEl.parentElement;
    if (!wrap) return;
    wrap.style.position = "relative";

    const btnId = itemId ? `btn-igdb-manual-${itemId}` : `btn-igdb-manual-${modo}`;
    document.getElementById(btnId)?.remove(); // evitar duplicados si se regenera el form

    inputEl.style.paddingRight = "56px";

    const btn = document.createElement("button");
    btn.type  = "button";
    btn.id    = btnId;
    btn.title = "Buscar en IGDB (títulos alternativos y datos extra)";
    btn.style.cssText = "position:absolute;right:32px;top:50%;transform:translateY(-50%);background:transparent;border:none;cursor:pointer;color:#9146FF;padding:4px;display:flex;align-items:center;z-index:10";
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-7 10 7-10 7-10-7z"/><path d="M2 9v6l10 7 10-7V9"/></svg>`;
    btn.onclick = () => apiBuscarIgdbManual(btnId, modo, itemId);
    wrap.appendChild(btn);
}

async function apiBuscarIgdbManual(anchorBtnId, modo, itemId) {
    const btn = document.getElementById(anchorBtnId);
    const tituloJuego = _obtenerTituloFormActual();
    if (!tituloJuego || tituloJuego.length < 2) {
        _mostrarToast("Escribe primero el título del juego arriba", "#ef4444");
        return;
    }

    if (btn) btn.disabled = true;

    const dropdownId = `dropdown-${anchorBtnId}`;
    let dropdown = document.getElementById(dropdownId);
    if (!dropdown) {
        dropdown = document.createElement("div");
        dropdown.id = dropdownId;
        dropdown.style.cssText = "display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;background:#141720;border:1px solid rgba(255,255,255,0.12);border-radius:10px;z-index:99999;max-height:260px;overflow-y:auto;box-shadow:0 8px 32px rgba(0,0,0,0.6)";
        // Anclar al contenedor COMPLETO del título (no al grupo de botones,
        // que es angosto y en edición queda pegado al borde derecho del modal)
        const anchorWrap = (modo === "edit" && itemId)
            ? document.getElementById(`input-titulo-outer-${itemId}`)
            : btn?.closest(".api-titulo-wrap");
        (anchorWrap || btn?.parentElement)?.appendChild(dropdown);
    }
    dropdown.style.display = "none";

    try {
        const r = await fetch(`/api/igdb/juego?search=${encodeURIComponent(tituloJuego)}`);
        const d = await r.json();
        if (btn) btn.disabled = false;

        if (!d.results?.length) {
            _mostrarToast("Sin resultados en IGDB", "#ef4444");
            return;
        }

        dropdown.innerHTML = d.results.map((g, i) => `
            <div style="display:flex;align-items:center;gap:0.6rem;padding:0.55rem 0.85rem;cursor:pointer;
                border-bottom:1px solid rgba(255,255,255,0.05)"
                onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
                data-igdb-idx="${i}">
                ${g.background_image
                    ? `<img src="${esc(g.background_image)}" style="width:28px;height:40px;object-fit:cover;border-radius:4px;flex-shrink:0">`
                    : `<span style="width:28px;height:40px;border-radius:4px;background:#1b2030;display:flex;align-items:center;justify-content:center;font-size:0.9rem;flex-shrink:0">🎮</span>`}
                <div style="flex:1;min-width:0">
                    <div style="font-size:0.8rem;color:#f0f2f7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(g.name)}</div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.6rem;color:#6b7280">${g.released?.split("-")[0] || "—"}${g.alternative_names?.length ? ` · ${g.alternative_names.length} alt.` : ""}</div>
                </div>
            </div>`).join("");
        dropdown.style.display = "block";

        dropdown.querySelectorAll("[data-igdb-idx]").forEach(el => {
            el.addEventListener("click", () => {
                const g    = d.results[parseInt(el.dataset.igdbIdx)];
                const data = _normalizarJuegoRawgShape(g);
                dropdown.style.display = "none";

                if (modo === "edit" && itemId) {
                    _apiEditRellenarCampos(itemId, "juegos", data);
                } else {
                    _fillCamposComunes(data, modo, "juegos", true); // true = solo rellenar vacíos
                }
                _mostrarToast(`Datos de IGDB para "${g.name}" aplicados a campos vacíos`, "#9146FF");
            });
        });

        const cerrar = (e) => {
            if (!dropdown.contains(e.target) && e.target?.id !== anchorBtnId) {
                dropdown.style.display = "none";
                document.removeEventListener("click", cerrar, true);
            }
        };
        setTimeout(() => document.addEventListener("click", cerrar, true), 0);
    } catch {
        if (btn) btn.disabled = false;
        _mostrarToast("Error al buscar en IGDB", "#ef4444");
    }
}

// ═══════════════════════════════════════════════════════════════
// ── PORTADAS DE ISSUE POR SERIE (Comic Vine) ───────────────────
// ═══════════════════════════════════════════════════════════════

let _cvIssuesCache = null; // { sourceTitulo, volumeId, issues }

async function cvBuscarPortadaTomo(idx) {
    const dropdown = document.getElementById(`api-tomo-dropdown-${idx}`);
    const btn      = document.getElementById(`btn-cv-tomo-${idx}`);
    if (!dropdown) return;

    const tituloForm = _obtenerTituloFormActual();
    if (!tituloForm || tituloForm.length < 2) {
        _mostrarToast("Escribe primero el título del cómic arriba", "#ef4444");
        return;
    }

    if (btn) btn.disabled = true;

    try {
        if (!_cvIssuesCache || _cvIssuesCache.sourceTitulo !== tituloForm) {
            const r = await fetch(`/api/comicvine/search?q=${encodeURIComponent(tituloForm)}`);
            const d = await r.json();
            if (!d?.length) { _mostrarToast("No se encontró la serie en Comic Vine", "#ef4444"); return; }

            let elegido = d[0];
            if (d.length > 1) {
                elegido = await _cvElegirVolumen(d, dropdown, idx);
                if (!elegido) return; // canceló
            }

            // Títulos alternativos — se rellenan solo si el contenedor está vacío
            if (elegido.titulosAlt?.length) {
                const cont = document.getElementById("titulos-alt-container-edit")
                          || document.querySelector('[id^="titulos-alt-container-"]');
                if (cont && !cont.children.length) {
                    elegido.titulosAlt.slice(0, 3).forEach(t => {
                        if (typeof tituloAltContador === "undefined") window.tituloAltContador = 0;
                        const ti = tituloAltContador++;
                        const div = document.createElement("div");
                        div.id = `titulo-alt-row-${ti}`;
                        div.style.cssText = "display:flex;gap:0.5rem;align-items:center";
                        div.innerHTML = `
                            <input type="text" id="titulo-alt-val-${ti}" value="${esc(t)}"
                                placeholder="Título alternativo" style="flex:1">
                            <button type="button" onclick="document.getElementById('titulo-alt-row-${ti}').remove()"
                                style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);
                                border-radius:6px;padding:0.3rem 0.6rem;cursor:pointer;flex-shrink:0">✕</button>`;
                        cont.appendChild(div);
                    });
                }
            }

            const ri = await fetch(`/api/comicvine/issues/${elegido.id}`);
            const issues = await ri.json();
            if (!issues?.length) { _mostrarToast("Esa serie no tiene issues con portada en Comic Vine", "#ef4444"); return; }

            _cvIssuesCache = { sourceTitulo: tituloForm, volumeId: elegido.id, issues };
        }

        _cvMostrarIssues(idx, dropdown);
    } catch {
        _mostrarToast("Error al buscar en Comic Vine", "#ef4444");
    } finally {
        if (btn) btn.disabled = false;
    }
}

function _cvElegirVolumen(resultados, dropdown, idx) {
    return new Promise(resolve => {
        dropdown.innerHTML = resultados.map((v, i) => `
            <div style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0.75rem;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.05)"
                onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
                data-cv-idx="${i}">
                ${v.imagen ? `<img src="${esc(v.imagen)}" style="width:28px;height:40px;object-fit:cover;border-radius:4px;flex-shrink:0">` : ""}
                <div style="flex:1;min-width:0">
                    <div style="font-size:0.8rem">${esc(v.titulo)}</div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.6rem;color:#6b7280">${v.publisher || "—"}${v.anio ? " · " + v.anio : ""}${v.totalIssues ? " · " + v.totalIssues + " issues" : ""}</div>
                </div>
            </div>`).join("");
        dropdown.style.display = "block";
        dropdown.querySelectorAll("[data-cv-idx]").forEach(el => {
            el.addEventListener("click", () => {
                dropdown.style.display = "none";
                resolve(resultados[parseInt(el.dataset.cvIdx)]);
            });
        });
        const cerrar = (e) => {
            if (!dropdown.contains(e.target) && e.target?.id !== `btn-cv-tomo-${idx}`) {
                dropdown.style.display = "none";
                document.removeEventListener("click", cerrar, true);
                resolve(null);
            }
        };
        setTimeout(() => document.addEventListener("click", cerrar, true), 0);
    });
}

function _cvMostrarIssues(idx, dropdown) {
    const { issues } = _cvIssuesCache;
    const volverHTML = `
        <div style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0.75rem;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.1);color:#9ca3af"
            onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
            data-cv-volver="1">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
            <span style="font-size:0.78rem">Volver a elegir serie</span>
        </div>`;
    dropdown.innerHTML = volverHTML + issues.map((iss, ii) => `
        <div style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0.75rem;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.05)"
            onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
            data-cv-issue-idx="${ii}">
            <img src="${esc(iss.imagen)}" style="width:32px;height:46px;object-fit:cover;border-radius:4px;flex-shrink:0">
            <span style="font-size:0.8rem">Issue #${esc(iss.numero)}${iss.nombre ? " — " + esc(iss.nombre) : ""}</span>
        </div>`).join("");
    dropdown.style.display = "block";
    dropdown.querySelector("[data-cv-volver]")?.addEventListener("click", () => {
        _cvIssuesCache = null;
        cvBuscarPortadaTomo(idx);
    });
    dropdown.querySelectorAll("[data-cv-issue-idx]").forEach(el => {
        el.addEventListener("click", () => {
            const iss = issues[parseInt(el.dataset.cvIssueIdx)];
            if (!iss) return;
            const num = parseInt(iss.numero);

            const imgInput    = document.getElementById(`tomo-imagen-${idx}`);
            const inicioInput = document.getElementById(`tomo-inicio-${idx}`);
            const finInput    = document.getElementById(`tomo-fin-${idx}`);
            const anioInput   = document.getElementById(`tomo-anio-${idx}`);
            const nombreInput = document.getElementById(`tomo-nombre-${idx}`);
            if (imgInput) imgInput.value = iss.imagen;
            if (inicioInput && !inicioInput.value && !isNaN(num)) inicioInput.value = num;
            if (finInput    && !finInput.value    && !isNaN(num)) finInput.value    = num;
            if (anioInput   && !anioInput.value   && iss.anio)    anioInput.value   = iss.anio;
            if (nombreInput && !nombreInput.value.trim() && iss.nombre) nombreInput.value = iss.nombre;

            dropdown.style.display = "none";
            _mostrarToast(`Portada del issue #${iss.numero} aplicada`, "#ff6b35");
        });
    });

    const cerrar = (e) => {
        if (!dropdown.contains(e.target) && e.target?.id !== `btn-cv-tomo-${idx}`) {
            dropdown.style.display = "none";
            document.removeEventListener("click", cerrar, true);
        }
    };
    setTimeout(() => document.addEventListener("click", cerrar, true), 0);
}

// ═══════════════════════════════════════════════════════════════
// ── BÚSQUEDA DE DLCs EN IGDB (botón dedicado, por categoría) ─────
// Reconoce DLC, Expansión, Expansión independiente y Actualización
// directamente por la categoría real de IGDB — más preciso que la
// relación genérica dlcs/expansions, y trae carátula.
// ═══════════════════════════════════════════════════════════════

async function apiBuscarDlcsIgdb(idx) {
    const dropdown = document.getElementById(`api-dlc-dropdown-${idx}`);
    const btn      = document.getElementById(`btn-igdb-dlc-${idx}`);
    if (!dropdown) return;

    const tituloJuego = _obtenerTituloFormActual();
    if (!tituloJuego || tituloJuego.length < 2) {
        _mostrarToast("Escribe primero el título del juego arriba", "#ef4444");
        return;
    }

    if (btn) btn.disabled = true;
    dropdown.style.display = "none";

    try {
        const r = await fetch(`/api/igdb/dlcs?titulo=${encodeURIComponent(tituloJuego)}`);
        const d = await r.json();
        if (btn) btn.disabled = false;

        if (!d.results?.length) {
            _mostrarToast("No se encontraron DLCs/expansiones en IGDB", "#ef4444");
            return;
        }

        dropdown.innerHTML = d.results.map((item, i) => `
            <div style="display:flex;align-items:center;gap:0.6rem;padding:0.55rem 0.85rem;cursor:pointer;
                border-bottom:1px solid rgba(255,255,255,0.05)"
                onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='transparent'"
                data-igdb-dlc-idx="${i}">
                ${item.imagen
                    ? `<img src="${esc(item.imagen)}" style="width:28px;height:40px;object-fit:cover;border-radius:4px;flex-shrink:0">`
                    : `<span style="width:28px;height:40px;border-radius:4px;background:#1b2030;display:flex;align-items:center;justify-content:center;font-size:0.85rem;flex-shrink:0">🎮</span>`}
                <div style="flex:1;min-width:0">
                    <div style="font-size:0.8rem;color:#f0f2f7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(item.nombre)}</div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.6rem;color:#6b7280">${item.tipo}${item.anio ? " · " + item.anio : ""}</div>
                </div>
            </div>`).join("");
        dropdown.style.display = "block";

        dropdown.querySelectorAll("[data-igdb-dlc-idx]").forEach(el => {
            el.addEventListener("click", () => {
                const item        = d.results[parseInt(el.dataset.igdbDlcIdx)];
                const nombreInput = document.getElementById(`dlc-nombre-${idx}`);
                const tipoSelect  = document.getElementById(`dlc-tipo-${idx}`);
                const imagenInput = document.getElementById(`dlc-imagen-${idx}`);
                const anioInput   = document.getElementById(`dlc-anio-${idx}`);
                if (nombreInput && !nombreInput.value.trim()) nombreInput.value = item.nombre;
                if (imagenInput && !imagenInput.value.trim() && item.imagen) imagenInput.value = item.imagen;
                if (anioInput && !anioInput.value && item.anio) anioInput.value = item.anio;
                if (tipoSelect && tipoSelect.selectedIndex === 0) {
                    for (const opt of tipoSelect.options) {
                        if (opt.value === item.tipo) { tipoSelect.value = item.tipo; break; }
                    }
                }
                dropdown.style.display = "none";
                _mostrarToast(`"${item.nombre}" aplicado a campos vacíos`, "#9146FF");
            });
        });

        const cerrar = (e) => {
            if (!dropdown.contains(e.target) && e.target?.id !== `btn-igdb-dlc-${idx}`) {
                dropdown.style.display = "none";
                document.removeEventListener("click", cerrar, true);
            }
        };
        setTimeout(() => document.addEventListener("click", cerrar, true), 0);
    } catch {
        if (btn) btn.disabled = false;
        _mostrarToast("Error al buscar en IGDB", "#ef4444");
    }
}