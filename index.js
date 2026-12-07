// ╔══════════════════════════════════════════════════════════╗
// ║  index.js — SERVIDOR PRINCIPAL DE NEXUS (Turso)         ║
// ╠══════════════════════════════════════════════════════════╣
// ║  Backend Node.js con base de datos Turso (SQLite nube)  ║
// ╚══════════════════════════════════════════════════════════╝
require('dotenv').config();
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const express          = require('express');
const cors             = require('cors');
const path             = require('path');
const bcrypt           = require('bcrypt');
const crypto           = require('crypto');
const { createClient } = require('@libsql/client');
const SALT_ROUNDS      = 10;

// Fecha de "hoy" (YYYY-MM-DD) en la zona horaria de la app, no en UTC
const ZONA_HORARIA = process.env.TZ_APP || 'America/Bogota';
function hoyLocal() {
    return new Date().toLocaleDateString('en-CA', { timeZone: ZONA_HORARIA });
}

const app  = express();
const PORT = process.env.PORT || 3000;

// Detrás del proxy del hosting (Render, Railway, etc.) para que req.ip sea la IP real.
// Si corres directo sin proxy, pon 0.
app.set('trust proxy', 1);

// CORS: la app se sirve desde el mismo origen, así que por defecto no se abre a otros.
// Si necesitas otro origen, ponlo en ALLOWED_ORIGIN (varios separados por coma).
const ORIGENES_PERMITIDOS = (process.env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
    origin: (origin, cb) => {
        if (!origin) return cb(null, true);                     // mismo origen / herramientas
        cb(null, ORIGENES_PERMITIDOS.includes(origin));
    }
}));

app.use((req, res, next) => {
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    next();
});
app.use(express.json({ limit: '1mb' }));

// ── Rate limit en memoria (sin dependencias) ──────────────
function limitar({ ventanaMs, max, mensaje, clave }) {
    const registros = new Map();
    setInterval(() => {
        const ahora = Date.now();
        for (const [k, v] of registros) if (v.reinicio < ahora) registros.delete(k);
    }, 60 * 1000).unref();

    return (req, res, next) => {
        const k     = clave ? clave(req) : req.ip;
        const ahora = Date.now();
        let r = registros.get(k);
        if (!r || r.reinicio < ahora) { r = { n: 0, reinicio: ahora + ventanaMs }; registros.set(k, r); }
        r.n++;
        if (r.n > max) {
            res.setHeader('Retry-After', Math.ceil((r.reinicio - ahora) / 1000));
            return res.status(429).json({ error: mensaje || 'Demasiadas peticiones, intenta más tarde' });
        }
        next();
    };
}

const limiteLogin = limitar({
    ventanaMs: 15 * 60 * 1000, max: 10,
    mensaje: 'Demasiados intentos. Espera 15 minutos.',
    clave: req => `${req.ip}|${String(req.body?.username || '').toLowerCase()}`
});
const limiteRegistro = limitar({
    ventanaMs: 60 * 60 * 1000, max: 5,
    mensaje: 'Demasiados registros desde esta conexión. Intenta más tarde.'
});
const limiteFormularios = limitar({
    ventanaMs: 60 * 60 * 1000, max: 5,
    mensaje: 'Has enviado demasiados mensajes. Intenta más tarde.'
});
const limiteApi = limitar({
    ventanaMs: 60 * 1000, max: 120,
    mensaje: 'Demasiadas búsquedas, espera un momento.',
    clave: req => String(req.user?.id ?? req.ip)
});
app.use(express.static(path.join(__dirname, 'public')));
app.use(adjuntarUsuario);
app.use('/api', requireAdmin, limiteApi); // todo /api/* (RAWG, TMDB, MAL...) solo para admin

// ── Base de datos ───────────────────────────────────
const db = createClient({
    url:       process.env.TURSO_DATABASE_URL || 'file:database.db',
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
});

async function dbRun(sql, args = []) { return db.execute({ sql, args }); }
async function dbGet(sql, args = []) {
    const r = await db.execute({ sql, args });
    return r.rows[0] ?? null;
}
async function dbAll(sql, args = []) {
    const r = await db.execute({ sql, args });
    return r.rows;
}

// ── Autenticación (token firmado HMAC, sin dependencias extra) ──
const AUTH_SECRET = process.env.AUTH_SECRET || (() => {
    console.warn('⚠ AUTH_SECRET no está en .env — se usa uno temporal (las sesiones se cierran al reiniciar)');
    return crypto.randomBytes(32).toString('hex');
})();
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 días

function firmarToken(userId) {
    const payload = Buffer.from(JSON.stringify({ id: userId, exp: Date.now() + TOKEN_TTL_MS })).toString('base64url');
    const firma   = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
    return `${payload}.${firma}`;
}

function leerToken(token) {
    if (!token || typeof token !== 'string') return null;
    const [payload, firma] = token.split('.');
    if (!payload || !firma) return null;
    const esperada = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
    const a = Buffer.from(firma), b = Buffer.from(esperada);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
        const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
        return data.exp > Date.now() ? data : null;
    } catch { return null; }
}

// Adjunta req.user si hay token válido. El rol se lee SIEMPRE de la BD.
async function adjuntarUsuario(req, res, next) {
    const auth = req.headers.authorization || '';
    if (auth.startsWith('Bearer ')) {
        const datos = leerToken(auth.slice(7));
        if (datos) {
            try {
                const u = await dbGet(`SELECT id, username, rol FROM usuarios WHERE id = ?`, [datos.id]);
                if (u) req.user = { id: Number(u.id), username: u.username, rol: u.rol };
            } catch (_) {}
        }
    }
    next();
}

function requireUser(req, res, next) {
    if (!req.user) return res.status(401).json({ error: 'Sesión requerida' });
    next();
}
function requireAdmin(req, res, next) {
    if (!req.user) return res.status(401).json({ error: 'Sesión requerida' });
    if (req.user.rol !== 'admin') return res.status(403).json({ error: 'Solo administradores' });
    next();
}
// El usuario solo puede tocar sus propios datos (/ruta/:userId/...)
function requireSelf(param = 'userId') {
    return (req, res, next) => {
        if (!req.user) return res.status(401).json({ error: 'Sesión requerida' });
        if (req.user.id !== Number(req.params[param])) return res.status(403).json({ error: 'No autorizado' });
        next();
    };
}

// ── Inicializar tablas ────────────────────────────────────
async function initDB() {
    await dbRun(`CREATE TABLE IF NOT EXISTS items (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        tipo             TEXT    NOT NULL,
        titulo           TEXT    NOT NULL,
        estado           TEXT,
        fecha            TEXT,
        imagen           TEXT,
        plataforma       TEXT,
        logros           TEXT,
        dlcs             TEXT,
        temporadas       TEXT,
        progreso         TEXT,
        estadoSerie      TEXT,
        capitulosTotales INTEGER,
        capituloActual   INTEGER,
        paginasTotales   INTEGER,
        paginaActual     INTEGER,
        tomos            TEXT,
        progresoManga    TEXT,
        valoracion       INTEGER DEFAULT 0,
        relacionados     TEXT,
        saga             TEXT,
        ordenPublicacion INTEGER,
        ordenCronologico INTEGER,
        generos          TEXT,
        creador          TEXT,
        anio             INTEGER,
        duracion         TEXT,
        links            TEXT,
        titulos_alt      TEXT
    )`);

    for (const sql of [
        `ALTER TABLE items ADD COLUMN relacionados     TEXT`,
        `ALTER TABLE items ADD COLUMN saga             TEXT`,
        `ALTER TABLE items ADD COLUMN ordenPublicacion INTEGER`,
        `ALTER TABLE items ADD COLUMN ordenCronologico INTEGER`,
        `ALTER TABLE items ADD COLUMN generos          TEXT`,
        `ALTER TABLE items ADD COLUMN creador          TEXT`,
        `ALTER TABLE items ADD COLUMN anio             INTEGER`,
        `ALTER TABLE items ADD COLUMN duracion         TEXT`,
        `ALTER TABLE items ADD COLUMN links            TEXT`,
        `ALTER TABLE items ADD COLUMN titulos_alt      TEXT`,
        `ALTER TABLE items ADD COLUMN imagenes         TEXT`,
        `ALTER TABLE items ADD COLUMN pubInicio        REAL`,
        `ALTER TABLE items ADD COLUMN pubFin           REAL`,
        `ALTER TABLE items ADD COLUMN cronoInicio      REAL`,
        `ALTER TABLE items ADD COLUMN cronoFin         REAL`,
        `ALTER TABLE items ADD COLUMN vecesCompletado  INTEGER DEFAULT 0`,
        `ALTER TABLE items ADD COLUMN estudio          TEXT`,
    ]) { try { await dbRun(sql); } catch (_) {} }

    // Migración opiniones en usuario_progreso
    try { await dbRun(`ALTER TABLE usuario_progreso ADD COLUMN opinion TEXT`); } catch (_) {}
    try { await dbRun(`ALTER TABLE usuario_progreso ADD COLUMN vecesCompletado INTEGER DEFAULT 0`); } catch (_) {}

    await dbRun(`CREATE TABLE IF NOT EXISTS usuarios (
        id       INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT    NOT NULL UNIQUE,
        password TEXT    NOT NULL,
        rol      TEXT    NOT NULL DEFAULT 'user'
    )`);

    const adminExiste = await dbGet(`SELECT id FROM usuarios WHERE rol = 'admin'`);
    if (!adminExiste) {
        const passGenerada = crypto.randomBytes(9).toString('base64url'); // contraseña aleatoria única
        const hash          = await bcrypt.hash(passGenerada, SALT_ROUNDS);
        await dbRun(`INSERT INTO usuarios (username, password, rol) VALUES ('admin', ?, 'admin')`, [hash]);
        console.log('\n════════════════════════════════════════════');
        console.log('  Usuario admin creado por primera vez');
        console.log(`  Usuario:    admin`);
        console.log(`  Contraseña: ${passGenerada}`);
        console.log('  Guárdala ahora — no se volverá a mostrar.');
        console.log('  Cámbiala luego desde "Mi cuenta" si quieres.');
        console.log('════════════════════════════════════════════\n');
    }

    await dbRun(`CREATE TABLE IF NOT EXISTS dashboard_usuario (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario_id     INTEGER NOT NULL,
        item_id        INTEGER NOT NULL,
        fecha_agregado TEXT,
        dlcs_usuario   TEXT,
        logros_usuario TEXT,
        UNIQUE(usuario_id, item_id),
        FOREIGN KEY(usuario_id) REFERENCES usuarios(id),
        FOREIGN KEY(item_id)    REFERENCES items(id)
    )`);

    for (const sql of [
        `ALTER TABLE dashboard_usuario ADD COLUMN fecha_agregado TEXT`,
        `ALTER TABLE dashboard_usuario ADD COLUMN dlcs_usuario   TEXT`,
        `ALTER TABLE dashboard_usuario ADD COLUMN logros_usuario TEXT`,
    ]) { try { await dbRun(sql); } catch (_) {} }

    await dbRun(`CREATE TABLE IF NOT EXISTS usuario_progreso (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario_id     INTEGER NOT NULL,
        item_id        INTEGER NOT NULL,
        estado         TEXT,
        valoracion     INTEGER DEFAULT 0,
        capituloActual INTEGER,
        paginaActual   INTEGER,
        progresoManga  TEXT,
        progreso       TEXT,
        UNIQUE(usuario_id, item_id),
        FOREIGN KEY(usuario_id) REFERENCES usuarios(id),
        FOREIGN KEY(item_id)    REFERENCES items(id)
    )`);

    // Migrar contraseñas planas a bcrypt si las hubiera
    const usuarios = await dbAll(`SELECT id, password FROM usuarios`);
    for (const u of usuarios) {
        if (u.password && !u.password.startsWith('$2b$')) {
            const hash = await bcrypt.hash(u.password, SALT_ROUNDS);
            await dbRun(`UPDATE usuarios SET password = ? WHERE id = ?`, [hash, u.id]);
        }
    }

    for (const sql of [
        `CREATE INDEX IF NOT EXISTS idx_items_tipo ON items(tipo)`,
        `CREATE INDEX IF NOT EXISTS idx_items_saga ON items(saga)`,
        `CREATE INDEX IF NOT EXISTS idx_dash_usuario ON dashboard_usuario(usuario_id)`,
        `CREATE INDEX IF NOT EXISTS idx_dash_item ON dashboard_usuario(item_id)`,
        `CREATE INDEX IF NOT EXISTS idx_prog_item ON usuario_progreso(item_id)`,
    ]) { try { await dbRun(sql); } catch (e) { console.warn('Índice:', e.message); } }

    console.log('✓ Base de datos lista');
}

// ── Helpers de parseo ─────────────────────────────────────
function parseJSON(str) {
    try { return str ? JSON.parse(str) : null; }
    catch { return null; }
}
function parsearFila(row) {
    if (!row) return null;
    return {
        ...row,
        tomos:         parseJSON(row.tomos),
        progresoManga: parseJSON(row.progresoManga),
        dlcs:          parseJSON(row.dlcs),
        temporadas:    parseJSON(row.temporadas),
        progreso:      parseJSON(row.progreso),
        relacionados:  parseJSON(row.relacionados),
        generos:       parseJSON(row.generos),
        links:         parseJSON(row.links),
        plataforma:    parseJSON(row.plataforma),
        titulos_alt:   parseJSON(row.titulos_alt),
        imagenes:      parseJSON(row.imagenes),
    };
}

// ── Rutas HTML ────────────────────────────────────────────
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});
app.get('/categoria', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'pages', 'categoria.html'));
});
app.get('/wrapped', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'pages', 'wrapped.html'));
});
app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

// ── Rutas amigables: /juegos, /juegos/123-titulo-del-item ──
const TIPOS_CATEGORIA = ["juegos","peliculas","series","animes","mangas","comics","libros"];

app.get('/:tipo', (req, res, next) => {
    if (!TIPOS_CATEGORIA.includes(req.params.tipo)) return next();
    res.sendFile(path.join(__dirname, 'public', 'pages', 'categoria-index.html'));
});

app.get('/:tipo/:slug', (req, res, next) => {
    if (!TIPOS_CATEGORIA.includes(req.params.tipo)) return next();
    res.sendFile(path.join(__dirname, 'public', 'pages', 'item.html'));
});

app.get('/categoria/:tipo', (req, res, next) => {
    if (!TIPOS_CATEGORIA.includes(req.params.tipo)) return next();
    res.sendFile(path.join(__dirname, 'public', 'pages', 'categoria.html'));
});

// ── API: GET lista ligera (buscador, home, relacionados) ──
app.get('/items/ligero', async (req, res) => {
    try {
        const rows = await dbAll(`SELECT id, tipo, titulo, titulos_alt, imagen, relacionados FROM items ORDER BY id DESC`);
        res.json(rows.map(r => ({
            ...r,
            titulos_alt:  parseJSON(r.titulos_alt),
            relacionados: parseJSON(r.relacionados)
        })));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── API: GET items por lista de IDs (relacionados) ────────
// ⚠️ Esta ruta va ANTES de /items/:tipo para que no la capture
app.get('/items/bulk/:ids', async (req, res) => {
    try {
        const ids = req.params.ids.split(',').map(Number).filter(Boolean);
        if (!ids.length) return res.json([]);
        const ph   = ids.map(() => '?').join(',');
        const rows = await dbAll(`SELECT * FROM items WHERE id IN (${ph})`, ids);
        res.json(rows.map(parsearFila));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── API: GET todos los items ──────────────────────────────
app.get('/items', async (req, res) => {
    try {
        const search = req.query.search?.trim();
        const saga   = req.query.saga?.trim();
        if (saga) {
            const filas = await dbAll(`SELECT * FROM items WHERE saga = ? ORDER BY id DESC`, [saga]);
            return res.json(filas.map(parsearFila));
        }
        const rows = search
            ? await dbAll(
                `SELECT * FROM items WHERE titulo LIKE ? OR titulos_alt LIKE ? ORDER BY id DESC`,
                [`%${search}%`, `%${search}%`]
              )
            : await dbAll(`SELECT * FROM items ORDER BY id DESC`);
        res.json(rows.map(parsearFila));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── API: GET item por ID ──────────────────────────────────
app.get('/items/id/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) return res.status(400).json({ error: 'ID inválido' });
        const row = await dbGet(`SELECT * FROM items WHERE id = ?`, [id]);
        if (!row) return res.status(404).json({ error: 'No encontrado' });
        res.json(parsearFila(row));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── API: GET items de una categoría ──────────────────────
app.get('/items/:tipo', async (req, res) => {
    try {
        const { tipo } = req.params;
        if (/^\d+$/.test(tipo)) return res.status(400).json({ error: 'Usa /items?id=N para buscar por ID' });
        const rows = await dbAll(`SELECT * FROM items WHERE tipo = ? ORDER BY id DESC`, [tipo]);
        res.json(rows.map(parsearFila));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── API: POST — añadir item nuevo ─────────────────────────
app.post('/items', requireAdmin, async (req, res) => {
    try {
        const {
            tipo, titulo, estado, fecha, imagen, imagenes, plataforma,
            logros, temporadas, progreso, estadoSerie,
            capitulosTotales, capituloActual,
            paginasTotales,   paginaActual,
            valoracion, dlcs, tomos, progresoManga,
            saga, ordenPublicacion, ordenCronologico,
            generos, creador, estudio, anio, duracion, links, titulos_alt,
            pubInicio, pubFin, cronoInicio, cronoFin
        } = req.body;

        const sql = `INSERT INTO items
            (tipo, titulo, estado, fecha, imagen, imagenes, plataforma, logros, temporadas, progreso,
             estadoSerie, capitulosTotales, capituloActual, paginasTotales, paginaActual,
             valoracion, dlcs, tomos, progresoManga,
             saga, ordenPublicacion, ordenCronologico, generos, creador, estudio, anio, duracion, links, titulos_alt,
             pubInicio, pubFin, cronoInicio, cronoFin
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

        const result = await dbRun(sql, [
            tipo, titulo, estado, fecha,
            imagen     ?? null,
            JSON.stringify(imagenes ?? null),
            plataforma ? JSON.stringify(plataforma) : null,
            logros     ?? null,
            JSON.stringify(temporadas    ?? null),
            JSON.stringify(progreso      ?? null),
            estadoSerie      ?? null,
            capitulosTotales ?? null,
            capituloActual   ?? null,
            paginasTotales   ?? null,
            paginaActual     ?? null,
            valoracion       ?? 0,
            JSON.stringify(dlcs          ?? null),
            JSON.stringify(tomos         ?? null),
            JSON.stringify(progresoManga ?? null),
            saga             ?? null,
            ordenPublicacion ?? null,
            ordenCronologico ?? null,
            JSON.stringify(generos ?? null),
            creador  ?? null,
            estudio  ?? null,
            anio     ?? null,
            duracion ?? null,
            JSON.stringify(links ?? null),
            JSON.stringify(titulos_alt ?? null),
            pubInicio   ?? null,
            pubFin      ?? null,
            cronoInicio ?? null,
            cronoFin    ?? null
        ]);
        res.json({ id: Number(result.lastInsertRowid), message: 'Item añadido ✓' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── API: PUT — actualizar item existente ──────────────────
// Solo estas columnas se pueden actualizar desde el cliente
const COLUMNAS_ITEMS_EDITABLES = new Set([
    'tipo', 'titulo', 'estado', 'fecha', 'imagen', 'imagenes', 'plataforma',
    'logros', 'dlcs', 'temporadas', 'progreso', 'estadoSerie',
    'capitulosTotales', 'capituloActual', 'paginasTotales', 'paginaActual',
    'tomos', 'progresoManga', 'valoracion', 'relacionados', 'saga',
    'ordenPublicacion', 'ordenCronologico', 'generos', 'creador', 'estudio',
    'anio', 'duracion', 'links', 'titulos_alt',
    'pubInicio', 'pubFin', 'cronoInicio', 'cronoFin', 'vecesCompletado'
]);

app.put('/items/:id', requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const item   = { ...req.body };

        if (item.temporadas    !== undefined) item.temporadas    = JSON.stringify(item.temporadas);
        if (item.progreso      !== undefined) item.progreso      = JSON.stringify(item.progreso);
        if (item.dlcs          !== undefined) item.dlcs          = JSON.stringify(item.dlcs);
        if (item.tomos         !== undefined) item.tomos         = JSON.stringify(item.tomos);
        if (item.progresoManga !== undefined) item.progresoManga = JSON.stringify(item.progresoManga);
        if (item.relacionados  !== undefined) item.relacionados  = JSON.stringify(item.relacionados);
        if (item.generos       !== undefined) item.generos       = JSON.stringify(item.generos);
        if (item.links         !== undefined) item.links         = JSON.stringify(item.links);
        if (item.plataforma    !== undefined) item.plataforma    = JSON.stringify(item.plataforma);
        if (item.titulos_alt   !== undefined) item.titulos_alt   = JSON.stringify(item.titulos_alt);
        if (item.imagenes      !== undefined) item.imagenes      = JSON.stringify(item.imagenes);
        delete item.id;

        // Descartar cualquier clave que no esté en la lista blanca
        for (const k of Object.keys(item)) {
            if (!COLUMNAS_ITEMS_EDITABLES.has(k)) delete item[k];
        }

        const columnas = Object.keys(item);
        const valores  = Object.values(item);
        if (!columnas.length) return res.status(400).json({ error: 'Sin campos para actualizar' });

        const setStr = columnas.map(c => `${c} = ?`).join(', ');
        const result = await dbRun(`UPDATE items SET ${setStr} WHERE id = ?`, [...valores, id]);
        res.json({ updated: true, changes: Number(result.rowsAffected) });
    } catch (err) { console.error(err); res.status(500).json({ error: err.message }); }
});

// ── API: DELETE — borrar item ─────────────────────────────
app.delete('/items/:id', requireAdmin, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) return res.status(400).json({ error: 'ID inválido' });

        await dbRun(`DELETE FROM dashboard_usuario WHERE item_id = ?`, [id]);
        await dbRun(`DELETE FROM usuario_progreso  WHERE item_id = ?`, [id]);

        // Quitar este id de los "relacionados" de otros items
        const conRel = await dbAll(`SELECT id, relacionados FROM items WHERE relacionados IS NOT NULL`);
        for (const r of conRel) {
            const lista = parseJSON(r.relacionados);
            if (Array.isArray(lista) && lista.includes(id)) {
                const nueva = lista.filter(x => x !== id);
                await dbRun(`UPDATE items SET relacionados = ? WHERE id = ?`, [nueva.length ? JSON.stringify(nueva) : null, r.id]);
            }
        }

        const result = await dbRun(`DELETE FROM items WHERE id = ?`, [id]);
        res.json({ deleted: true, changes: Number(result.rowsAffected) });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── ADMIN: Listar usuarios ────────────────────────────────
app.get('/admin/usuarios', requireAdmin, async (req, res) => {
    try {
        const rows = await dbAll(`SELECT id, username, rol FROM usuarios ORDER BY id ASC`);
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── ADMIN: Eliminar usuario ───────────────────────────────
app.delete('/admin/usuarios/:id', requireAdmin, async (req, res) => {
    try {
        const id          = parseInt(req.params.id);
        const solicitante = req.user.id;
        const row         = await dbGet(`SELECT id, username, rol FROM usuarios WHERE id = ?`, [id]);
        if (!row) return res.status(404).json({ error: 'Usuario no encontrado' });
        if (row.id === 1) return res.status(403).json({ error: 'No se puede eliminar al super-admin' });
        if (row.rol === 'admin' && solicitante !== 1) return res.status(403).json({ error: 'Solo el super-admin puede eliminar admins' });
        await dbRun(`DELETE FROM dashboard_usuario  WHERE usuario_id = ?`, [id]);
        await dbRun(`DELETE FROM usuario_progreso   WHERE usuario_id = ?`, [id]);
        await dbRun(`DELETE FROM usuarios WHERE id = ?`, [id]);
        res.json({ deleted: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── ADMIN: Cambiar rol ────────────────────────────────────
app.put('/admin/usuarios/:id/rol', requireAdmin, async (req, res) => {
    try {
        const id      = parseInt(req.params.id);
        const { rol } = req.body;
        if (!['admin', 'user'].includes(rol)) return res.status(400).json({ error: 'Rol inválido' });
        const row = await dbGet(`SELECT rol FROM usuarios WHERE id = ?`, [id]);
        if (!row) return res.status(404).json({ error: 'Usuario no encontrado' });
        await dbRun(`UPDATE usuarios SET rol = ? WHERE id = ?`, [rol, id]);
        res.json({ updated: true, rol });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Sugerencias: crear ────────────────────────────────
app.post('/sugerencias', limiteFormularios, async (req, res) => {
    try {
        await dbRun(`CREATE TABLE IF NOT EXISTS sugerencias (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            titulo    TEXT NOT NULL,
            categoria TEXT,
            detalle   TEXT,
            fecha     TEXT,
            leida     INTEGER DEFAULT 0
        )`);
        const { titulo, categoria, detalle } = req.body;
        if (!titulo || String(titulo).length > 200 || String(categoria || '').length > 100 || String(detalle || '').length > 2000)
            return res.status(400).json({ error: 'Datos inválidos' });
        const fecha = hoyLocal();
        const result = await dbRun(
            `INSERT INTO sugerencias (titulo, categoria, detalle, fecha) VALUES (?, ?, ?, ?)`,
            [titulo, categoria || null, detalle || null, fecha]
        );
        res.json({ id: Number(result.lastInsertRowid), ok: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Sugerencias: listar (solo admins) ─────────────────
app.get('/sugerencias', requireAdmin, async (req, res) => {
    try {
        await dbRun(`CREATE TABLE IF NOT EXISTS sugerencias (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            titulo    TEXT NOT NULL,
            categoria TEXT,
            detalle   TEXT,
            fecha     TEXT,
            leida     INTEGER DEFAULT 0
        )`);
        const rows = await dbAll(`SELECT * FROM sugerencias ORDER BY id DESC`);
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Sugerencias: marcar como leída ────────────────────
app.put('/sugerencias/:id/leida', requireAdmin, async (req, res) => {
    try {
        await dbRun(`UPDATE sugerencias SET leida = 1 WHERE id = ?`, [req.params.id]);
        res.json({ ok: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Sugerencias: eliminar ─────────────────────────────
app.delete('/sugerencias/:id', requireAdmin, async (req, res) => {
    try {
        await dbRun(`DELETE FROM sugerencias WHERE id = ?`, [req.params.id]);
        res.json({ deleted: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Contacto: crear ───────────────────────────────────
app.post('/contacto', limiteFormularios, async (req, res) => {
    try {
        await dbRun(`CREATE TABLE IF NOT EXISTS contacto (
            id       INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre   TEXT NOT NULL,
            email    TEXT NOT NULL,
            mensaje  TEXT NOT NULL,
            fecha    TEXT,
            leido    INTEGER DEFAULT 0
        )`);
        const { nombre, email, mensaje } = req.body;
        if (!nombre || !email || !mensaje || String(nombre).length > 100 || String(email).length > 200 || String(mensaje).length > 2000)
            return res.status(400).json({ error: 'Datos inválidos' });
        const fecha = new Date().toISOString().split('T')[0];
        const result = await dbRun(
            `INSERT INTO contacto (nombre, email, mensaje, fecha) VALUES (?, ?, ?, ?)`,
            [nombre, email, mensaje, fecha]
        );
        res.json({ id: Number(result.lastInsertRowid), ok: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Contacto: listar (solo admins) ────────────────────
app.get('/contacto', requireAdmin, async (req, res) => {
    try {
        await dbRun(`CREATE TABLE IF NOT EXISTS contacto (
            id       INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre   TEXT NOT NULL,
            email    TEXT NOT NULL,
            mensaje  TEXT NOT NULL,
            fecha    TEXT,
            leido    INTEGER DEFAULT 0
        )`);
        const rows = await dbAll(`SELECT * FROM contacto ORDER BY id DESC`);
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Contacto: marcar como leído ───────────────────────
app.put('/contacto/:id/leido', requireAdmin, async (req, res) => {
    try {
        await dbRun(`UPDATE contacto SET leido = 1 WHERE id = ?`, [req.params.id]);
        res.json({ ok: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Contacto: eliminar ────────────────────────────────
app.delete('/contacto/:id', requireAdmin, async (req, res) => {
    try {
        await dbRun(`DELETE FROM contacto WHERE id = ?`, [req.params.id]);
        res.json({ deleted: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── AUTH: Registro ────────────────────────────────────────
app.post('/auth/register', limiteRegistro, async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) return res.status(400).json({ error: 'Faltan datos' });
        if (!/^[\p{L}\p{N}_.\- ]{3,24}$/u.test(username)) return res.status(400).json({ error: 'Usuario inválido (3-24 caracteres: letras, números, _ . - y espacios)' });
        if (String(password).length < 6 || String(password).length > 100) return res.status(400).json({ error: 'La contraseña debe tener entre 6 y 100 caracteres' });
        const hash   = await bcrypt.hash(password, SALT_ROUNDS);
        const result = await dbRun(
            `INSERT INTO usuarios (username, password, rol) VALUES (?, ?, 'user')`,
            [username, hash]
        );
        const nuevoId = Number(result.lastInsertRowid);
        res.json({ id: nuevoId, username, rol: 'user', token: firmarToken(nuevoId) });
    } catch (err) { res.status(409).json({ error: 'El usuario ya existe' }); }
});

// ── AUTH: Login ───────────────────────────────────────────
app.post('/auth/login', limiteLogin, async (req, res) => {
    try {
        const { username, password } = req.body;
        const row = await dbGet(`SELECT * FROM usuarios WHERE username = ?`, [username]);
        if (!row) return res.status(401).json({ error: 'Credenciales incorrectas' });
        const match = await bcrypt.compare(password, row.password);
        if (!match) return res.status(401).json({ error: 'Credenciales incorrectas' });
        res.json({ id: row.id, username: row.username, rol: row.rol, token: firmarToken(row.id) });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── AUTH: Actualizar cuenta ───────────────────────────────
app.put('/auth/cuenta/:id', requireSelf('id'), async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { username, passwordActual, passwordNueva } = req.body;
        if (!username) return res.status(400).json({ error: 'El nombre no puede estar vacío' });
        if (!/^[\p{L}\p{N}_.\- ]{3,24}$/u.test(username)) return res.status(400).json({ error: 'Usuario inválido (3-24 caracteres: letras, números, _ . - y espacios)' });
        const row = await dbGet(`SELECT * FROM usuarios WHERE id = ?`, [id]);
        if (!row) return res.status(404).json({ error: 'Usuario no encontrado' });
        const otro = await dbGet(`SELECT id FROM usuarios WHERE username = ? AND id != ?`, [username, id]);
        if (otro) return res.status(409).json({ error: 'Ese nombre de usuario ya está en uso' });
        let nuevaPass = row.password;
        if (passwordNueva) {
            if (String(passwordNueva).length < 6 || String(passwordNueva).length > 100) return res.status(400).json({ error: 'La contraseña debe tener entre 6 y 100 caracteres' });
            const match = await bcrypt.compare(passwordActual, row.password);
            if (!match) return res.status(401).json({ error: 'La contraseña actual no es correcta' });
            nuevaPass = await bcrypt.hash(passwordNueva, SALT_ROUNDS);
        }
        await dbRun(`UPDATE usuarios SET username = ?, password = ? WHERE id = ?`, [username, nuevaPass, id]);
        res.json({ updated: true, username });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── AUTH: Eliminar cuenta ─────────────────────────────────
app.delete('/auth/cuenta/:id', requireSelf('id'), async (req, res) => {
    try {
        const id           = parseInt(req.params.id);
        const { password } = req.body;
        if (!password) return res.status(400).json({ error: 'Contraseña requerida' });
        const row = await dbGet(`SELECT * FROM usuarios WHERE id = ?`, [id]);
        if (!row) return res.status(404).json({ error: 'Usuario no encontrado' });
        if (row.rol === 'admin') return res.status(403).json({ error: 'Los admins no pueden borrar su cuenta desde aquí' });
        const match = await bcrypt.compare(password, row.password);
        if (!match) return res.status(401).json({ error: 'Contraseña incorrecta' });
        await dbRun(`DELETE FROM dashboard_usuario WHERE usuario_id = ?`, [id]);
        await dbRun(`DELETE FROM usuario_progreso WHERE usuario_id = ?`, [id]);
        await dbRun(`DELETE FROM usuarios WHERE id = ?`, [id]);
        res.json({ deleted: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Dashboard usuario: GET sus items ─────────────────────
app.get('/mi-dashboard/:userId', requireSelf(), async (req, res) => {
    try {
        const userId = parseInt(req.params.userId);
        const rows   = await dbAll(
            `SELECT items.*, dashboard_usuario.fecha_agregado, dashboard_usuario.dlcs_usuario, dashboard_usuario.logros_usuario
             FROM items
             JOIN dashboard_usuario ON items.id = dashboard_usuario.item_id
             WHERE dashboard_usuario.usuario_id = ?
             ORDER BY dashboard_usuario.id DESC`,
            [userId]
        );
        res.json(rows.map(r => ({
            ...parsearFila(r),
            dlcs_usuario:   r.dlcs_usuario  ? JSON.parse(r.dlcs_usuario) : null,
            logros_usuario: r.logros_usuario ?? null
        })));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Dashboard usuario: Agregar item ──────────────────────
app.post('/mi-dashboard', requireUser, async (req, res) => {
    try {
        const { itemId } = req.body;
        const userId = req.user.id;
        const hoy = hoyLocal();
        await dbRun(
            `INSERT OR IGNORE INTO dashboard_usuario (usuario_id, item_id, fecha_agregado) VALUES (?, ?, ?)`,
            [userId, itemId, hoy]
        );
        res.json({ added: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Dashboard usuario: Quitar item ───────────────────────
app.delete('/mi-dashboard/:userId/:itemId', requireSelf(), async (req, res) => {
    try {
        const { userId, itemId } = req.params;
        await dbRun(`DELETE FROM dashboard_usuario WHERE usuario_id = ? AND item_id = ?`, [userId, itemId]);
        res.json({ removed: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Dashboard usuario: Actualizar item ───────────────────
app.put('/mi-dashboard/:userId/:itemId', requireSelf(), async (req, res) => {
    try {
        const { userId, itemId } = req.params;
        const { fecha_agregado, dlcs_usuario, logros_usuario } = req.body;
        await dbRun(
            `UPDATE dashboard_usuario SET fecha_agregado=?, dlcs_usuario=?, logros_usuario=?
             WHERE usuario_id=? AND item_id=?`,
            [
                fecha_agregado ?? null,
                dlcs_usuario   ? JSON.stringify(dlcs_usuario) : null,
                logros_usuario ?? null,
                userId, itemId
            ]
        );
        res.json({ updated: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Dashboard usuario: Quitar item de progreso ───────────
app.delete('/progreso/:userId/:itemId', requireSelf(), async (req, res) => {
    try {
        const { userId, itemId } = req.params;
        await dbRun(`DELETE FROM usuario_progreso WHERE usuario_id=? AND item_id=?`, [userId, itemId]);
        res.json({ deleted: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── API: GET progreso de usuario en todos sus items ───────
app.get('/progreso/:userId', requireSelf(), async (req, res) => {
    try {
        const { userId } = req.params;
        const rows = await dbAll(`SELECT * FROM usuario_progreso WHERE usuario_id=?`, [userId]);
        const map  = {};
        rows.forEach(r => { map[r.item_id] = r; });
        res.json(map);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── API: GET progreso de usuario en un item ───────────────
app.get('/progreso/:userId/:itemId', requireSelf(), async (req, res) => {
    try {
        const { userId, itemId } = req.params;
        const row = await dbGet(`SELECT * FROM usuario_progreso WHERE usuario_id=? AND item_id=?`, [userId, itemId]);
        res.json(row || null);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── API: PUT progreso de usuario en un item ───────────────
app.put('/progreso/:userId/:itemId', requireSelf(), async (req, res) => {
    try {
        const { userId, itemId } = req.params;
        const { estado, valoracion, capituloActual, paginaActual, progresoManga, progreso, opinion, vecesCompletado } = req.body;
        await dbRun(
            `INSERT INTO usuario_progreso (usuario_id, item_id, estado, valoracion, capituloActual, paginaActual, progresoManga, progreso, opinion, vecesCompletado)
             VALUES (?,?,?,?,?,?,?,?,?,?)
             ON CONFLICT(usuario_id, item_id) DO UPDATE SET
                 estado=COALESCE(excluded.estado, usuario_progreso.estado),
                 valoracion=COALESCE(excluded.valoracion, usuario_progreso.valoracion),
                 capituloActual=COALESCE(excluded.capituloActual, usuario_progreso.capituloActual),
                 paginaActual=COALESCE(excluded.paginaActual, usuario_progreso.paginaActual),
                 progresoManga=COALESCE(excluded.progresoManga, usuario_progreso.progresoManga),
                 progreso=COALESCE(excluded.progreso, usuario_progreso.progreso),
                 opinion=COALESCE(excluded.opinion, usuario_progreso.opinion),
                 vecesCompletado=COALESCE(excluded.vecesCompletado, usuario_progreso.vecesCompletado)`,
            [
                userId, itemId,
                estado          ?? null,
                valoracion      ?? null,
                capituloActual  ?? null,
                paginaActual    ?? null,
                progresoManga   == null ? null : (typeof progresoManga === "string" ? progresoManga : JSON.stringify(progresoManga)),
                progreso        == null ? null : (typeof progreso      === "string" ? progreso      : JSON.stringify(progreso)),
                opinion         == null ? null : (typeof opinion       === "string" ? opinion       : JSON.stringify(opinion)),
                vecesCompletado ?? null
            ]
        );
        res.json({ ok: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── IGDB (respaldo cuando RAWG falla) ─────────────────────
let _igdbToken    = null;
let _igdbTokenExp = 0;

async function getIgdbToken() {
    if (_igdbToken && Date.now() < _igdbTokenExp) return _igdbToken;
    const clientId     = process.env.TWITCH_CLIENT_ID;
    const clientSecret = process.env.TWITCH_CLIENT_SECRET;
    if (!clientId || !clientSecret) throw new Error('TWITCH_CLIENT_ID/SECRET no configurados');

    const url = `https://id.twitch.tv/oauth2/token?client_id=${clientId}&client_secret=${clientSecret}&grant_type=client_credentials`;
    const r   = await fetch(url, { method: 'POST' });
    if (!r.ok) throw new Error(`Twitch OAuth falló: HTTP ${r.status}`);
    const d   = await r.json();
    _igdbToken    = d.access_token;
    _igdbTokenExp = Date.now() + (d.expires_in - 300) * 1000; // renovar 5 min antes de expirar
    return _igdbToken;
}

// Busca en IGDB y reformatea la respuesta al mismo "shape" que usa RAWG,
// para que el frontend (api-search.js) no necesite saber cuál API respondió.
async function buscarJuegosIgdb(query) {
    const token    = await getIgdbToken();
    const clientId = process.env.TWITCH_CLIENT_ID;
    const qEscaped = query.replace(/"/g, '\\"');

    const body = `search "${qEscaped}";
fields name,cover.url,first_release_date,involved_companies.company.name,involved_companies.developer,genres.name,platforms.name,rating,alternative_names.name;
limit 10;`;

    const r = await fetch('https://api.igdb.com/v4/games', {
        method:  'POST',
        headers: {
            'Client-ID':     clientId,
            'Authorization': `Bearer ${token}`,
            'Content-Type':  'text/plain'
        },
        body
    });
    if (!r.ok) throw new Error(`IGDB falló: HTTP ${r.status}`);
    const juegos = await r.json();

    // Reformatear cada juego al shape de RAWG — sin campo "id" propio,
    // así el frontend nunca intenta pedir el detalle de Steam con un ID
    // que en realidad es de IGDB (evita mezclar namespaces de ID).
    const results = juegos.map(g => {
        const imagen = g.cover?.url ? `https:${g.cover.url.replace('t_thumb', 't_cover_big_2x')}` : null;
        const fecha  = g.first_release_date ? new Date(g.first_release_date * 1000).toISOString().split('T')[0] : null;
        const dev    = (g.involved_companies || []).find(c => c.developer)?.company?.name
                     ?? g.involved_companies?.[0]?.company?.name ?? null;
                const nombresAlt = (g.alternative_names || [])
            .map(a => a.name)
            .filter(n => n && n !== g.name);
        return {
            name:              g.name,
            background_image:  imagen,
            released:          fecha,
            developers:        dev ? [{ name: dev }] : [],
            genres:            (g.genres || []).map(x => ({ name: x.name })),
            platforms:         (g.platforms || []).map(p => ({ platform: { name: p.name } })),
            rating:            g.rating != null ? g.rating / 10 : null,
            alternative_names: [...new Set(nombresAlt)].slice(0, 5)
        };
    });

    return { results, _fallback: 'igdb' };
}

app.get('/api/igdb/dlcs', async (req, res) => {
    try {
        const titulo = req.query.titulo;
        if (!titulo) return res.json({ results: [] });

        const token    = await getIgdbToken();
        const clientId = process.env.TWITCH_CLIENT_ID;
        const qEscaped = titulo.replace(/"/g, '\\"');

        // "category" está deprecado en IGDB — el campo vigente es "game_type".
        const camposAnidados = ['dlcs', 'expansions', 'standalone_expansions', 'expanded_games']
            .map(campo => `${campo}.name,${campo}.cover.url,${campo}.first_release_date,${campo}.game_type`)
            .join(',');

        const bodyPrincipal = `search "${qEscaped}"; fields id,name,${camposAnidados}; limit 1;`;
        const rPrincipal = await fetch('https://api.igdb.com/v4/games', {
            method: 'POST',
            headers: { 'Client-ID': clientId, 'Authorization': `Bearer ${token}`, 'Content-Type': 'text/plain' },
            body: bodyPrincipal
        });
        if (!rPrincipal.ok) throw new Error(`IGDB falló: HTTP ${rPrincipal.status}`);
        const juegos = await rPrincipal.json();
        const juego  = juegos[0];
        if (!juego) return res.json({ results: [] });

        const tipoMap = { 1: 'DLC', 2: 'Expansión', 4: 'Expansión', 10: 'Actualización', 14: 'Actualización' };
        const itemsAnidados = [
            ...(juego.dlcs                  || []),
            ...(juego.expansions            || []),
            ...(juego.standalone_expansions || []),
            ...(juego.expanded_games        || [])
        ];

                // Intento extra: actualizaciones (game_type=14) enlazadas por parent_game
        // en sentido inverso — no siempre funciona, pero es gratis probarlo.
        let itemsUpdates = [];
        try {
            const bodyUpdates = `fields name,cover.url,first_release_date,game_type;
where parent_game = ${juego.id} & game_type = 14;
limit 20;`;
            const rUpdates = await fetch('https://api.igdb.com/v4/games', {
                method: 'POST',
                headers: { 'Client-ID': clientId, 'Authorization': `Bearer ${token}`, 'Content-Type': 'text/plain' },
                body: bodyUpdates
            });
            if (rUpdates.ok) itemsUpdates = await rUpdates.json();
        } catch (_) { /* si falla, seguimos solo con lo anidado */ }

        // Fallback: muchas "update" en IGDB NO tienen parent_game relleno.
        // Si el intento por relación no trajo nada, buscamos por texto (nombre
        // del juego) filtrando solo por game_type=14 — menos preciso, pero
        // rescata updates que la relación inversa no puede encontrar.
        if (!itemsUpdates.length) {
            try {
                const bodyUpdatesTexto = `search "${qEscaped}";
fields name,cover.url,first_release_date,game_type,parent_game;
where game_type = 14;
limit 20;`;
                const rUpdatesTexto = await fetch('https://api.igdb.com/v4/games', {
                    method: 'POST',
                    headers: { 'Client-ID': clientId, 'Authorization': `Bearer ${token}`, 'Content-Type': 'text/plain' },
                    body: bodyUpdatesTexto
                });
                if (rUpdatesTexto.ok) itemsUpdates = await rUpdatesTexto.json();
            } catch (_) { /* si también falla, nos quedamos sin updates */ }
        }

        // Combinar y evitar duplicados por id
        const vistos  = new Set();
        const results = [];
        [...itemsAnidados, ...itemsUpdates].forEach(g => {
            if (vistos.has(g.id)) return;
            vistos.add(g.id);
            results.push({
                nombre: g.name,
                imagen: g.cover?.url ? `https:${g.cover.url.replace('t_thumb', 't_cover_big_2x')}` : null,
                tipo:   tipoMap[g.game_type] || 'DLC',
                anio:   g.first_release_date ? new Date(g.first_release_date * 1000).getFullYear() : null
            });
        });

        res.json({ results, _fuente: 'igdb' });
    } catch (err) { res.json({ results: [] }); }
});

app.get('/api/rawg/dlcs', async (req, res) => {
    try {
        const titulo = req.query.titulo;
        if (!titulo) return res.json({ results: [] });
        const key = process.env.RAWG_KEY;

         // Intenta el póster vertical de Steam para un DLC. La mayoría de DLCs
        // no tienen este asset generado por Valve (es una limitación real de
        // Steam, no del código) — si no existe, se queda con la imagen de RAWG.
        async function _steamPosterDlc(rawgDlcId, fallback) {
            try {
                const rStores = await fetch(`https://api.rawg.io/api/games/${rawgDlcId}/stores?key=${key}`);
                if (!rStores.ok) return fallback;
                const dStores    = await rStores.json();
                const steamEntry = dStores.results?.find(s => s.store_id === 1);
                const match      = steamEntry?.url?.match(/\/app\/(\d+)/); // ignora URLs tipo /sub/ (paquetes)
                if (!match) return fallback;

                const poster = `https://cdn.akamai.steamstatic.com/steam/apps/${match[1]}/library_600x900_2x.jpg`;
                const test   = await fetch(poster);
                return test.ok ? poster : fallback;
            } catch { return fallback; }
        }

        const buscarRawg = async () => {
            const controller = new AbortController();
            const timeout    = setTimeout(() => controller.abort(), 6000);
            const rSearch = await fetch(`https://api.rawg.io/api/games?key=${key}&search=${encodeURIComponent(titulo)}&page_size=1`, { signal: controller.signal });
            clearTimeout(timeout);
            if (!rSearch.ok) throw new Error(`RAWG search HTTP ${rSearch.status}`);
            const dSearch = await rSearch.json();
            const gameId  = dSearch.results?.[0]?.id;
            if (!gameId) throw new Error('Juego no encontrado en RAWG');

            const rAdd = await fetch(`https://api.rawg.io/api/games/${gameId}/additions?key=${key}&page_size=20`);
            if (!rAdd.ok) throw new Error(`RAWG additions HTTP ${rAdd.status}`);
            const dAdd = await rAdd.json();

            // Buscar en paralelo el póster vertical de Steam de cada DLC
            return Promise.all((dAdd.results || []).map(async a => ({
                nombre: a.name,
                imagen: await _steamPosterDlc(a.id, a.background_image || null),
                tipo:   'DLC',
                anio:   a.released ? parseInt(a.released.split('-')[0]) : null
            })));
        };

        const [rawgResult, igdbResult] = await Promise.allSettled([
            buscarRawg(),
            buscarDlcsIgdb(titulo).then(d => d.results || [])
        ]);

        const rawgList = rawgResult.status === 'fulfilled' ? rawgResult.value : [];
        const igdbList = igdbResult.status === 'fulfilled' ? igdbResult.value : [];

        if (rawgResult.status === 'rejected') console.warn(`RAWG DLCs falló: ${rawgResult.reason?.message}`);
        if (igdbResult.status === 'rejected') console.warn(`IGDB DLCs falló: ${igdbResult.reason?.message}`);

        // Combinar sin duplicados (comparando nombre en minúsculas)
        const vistos  = new Set();
        const results = [];
        [...rawgList, ...igdbList].forEach(item => {
            const clave = item.nombre.toLowerCase().trim();
            if (vistos.has(clave)) return;
            vistos.add(clave);
            results.push(item);
        });

        res.json({ results, _fuentes: { rawg: rawgList.length, igdb: igdbList.length } });
    } catch (err) { res.json({ results: [] }); }
});

async function buscarDlcsIgdb(titulo) {
    const token    = await getIgdbToken();
    const clientId = process.env.TWITCH_CLIENT_ID;
    const qEscaped = titulo.replace(/"/g, '\\"');

        const body = `search "${qEscaped}";
fields name,dlcs.name,dlcs.first_release_date,expansions.name,expansions.first_release_date;
limit 1;`;

    const r = await fetch('https://api.igdb.com/v4/games', {
        method:  'POST',
        headers: {
            'Client-ID':     clientId,
            'Authorization': `Bearer ${token}`,
            'Content-Type':  'text/plain'
        },
        body
    });
    if (!r.ok) throw new Error(`IGDB falló: HTTP ${r.status}`);
    const juegos = await r.json();
    const juego  = juegos[0];
    if (!juego) return { results: [] };

    const anioDe = f => f ? new Date(f * 1000).getFullYear() : null;
    const dlcs = (juego.dlcs       || []).map(d => ({ nombre: d.name, imagen: null, tipo: 'DLC',       anio: anioDe(d.first_release_date) }));
    const exps = (juego.expansions || []).map(e => ({ nombre: e.name, imagen: null, tipo: 'Expansión', anio: anioDe(e.first_release_date) }));
    return { results: [...dlcs, ...exps], _fuente: 'igdb' };
}

app.get('/api/igdb/juego', async (req, res) => {
    try {
        const query = req.query.search;
        if (!query) return res.json({ results: [] });
        const data = await buscarJuegosIgdb(query);
        res.json(data);
    } catch (err) { res.json({ results: [] }); }
});

app.get('/api/rawg', async (req, res) => {
    const query = req.query.search;
    if (!query) return res.json({ results: [] });
    const key = process.env.RAWG_KEY;
    const url = `https://api.rawg.io/api/games?key=${key}&search=${encodeURIComponent(query)}&page_size=10&search_exact=false&search_precise=true`;

    try {
        const controller = new AbortController();
        const timeout    = setTimeout(() => controller.abort(), 6000);
        const r = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);
        if (!r.ok) throw new Error(`RAWG HTTP ${r.status}`);
        const d = await r.json();

        // Enriquecer cada resultado con póster vertical de Steam si tiene store Steam
        if (d.results) {
            for (const game of d.results) {
                const steamStore = (game.stores || []).find(s => s.store?.id === 1 || s.store?.slug === 'steam');
                if (steamStore) {
                    const storeUrl = steamStore.url || '';
                    const match = storeUrl.match(/\/app\/(\d+)/);
                    if (match) {
                        const appId = match[1];
                        game._steam_poster = `https://cdn.akamai.steamstatic.com/steam/apps/${appId}/library_600x900_2x.jpg`;
                        game._steam_appid  = appId;
                    }
                }
            }
        }

        return res.json(d);
    } catch (rawgErr) {
        // RAWG falló (caído, timeout, error) — intentar con IGDB como respaldo
        console.warn(`RAWG falló (${rawgErr.message}), probando IGDB...`);
        try {
            const igdbData = await buscarJuegosIgdb(query);
            return res.json(igdbData);
        } catch (igdbErr) {
            console.warn(`IGDB también falló: ${igdbErr.message}`, igdbErr.cause ?? '');
            return res.json({ results: [] });
        }
    }
});

app.get('/api/rawg/detail/:id', async (req, res) => {
    try {
        if (!/^\d+$/.test(req.params.id)) return res.json({}); // id no numérico → no es un juego de RAWG
        const key    = process.env.RAWG_KEY;
        const gameId = req.params.id;

        // Pedir detalle del juego Y sus stores en paralelo
        const [rGame, rStores] = await Promise.all([
            fetch(`https://api.rawg.io/api/games/${gameId}?key=${key}`),
            fetch(`https://api.rawg.io/api/games/${gameId}/stores?key=${key}`)
        ]);

        const d      = await rGame.json();
        const stores = await rStores.json();

        // Buscar la URL de Steam en el endpoint de stores (que sí devuelve URLs completas)
        let steamPoster = null;
        let steamAppId  = null;

        if (stores.results) {
            const steamEntry = stores.results.find(s => s.store_id === 1);
            if (steamEntry?.url) {
                const match = steamEntry.url.match(/\/app\/(\d+)/);
                if (match) {
                    steamAppId = match[1];
                    // Intentar primero library_600x900_2x (la mejor calidad vertical)
                    // Si no existe, probar library_600x900
                    const poster2x = `https://cdn.akamai.steamstatic.com/steam/apps/${steamAppId}/library_600x900_2x.jpg`;
                    const poster1x = `https://cdn.akamai.steamstatic.com/steam/apps/${steamAppId}/library_600x900.jpg`;

                    // Verificar que existe desde el backend (sin problemas de CORS)
                    try {
                        const test = await fetch(poster2x, { method: 'HEAD' });
                        steamPoster = test.ok ? poster2x : poster1x;
                    } catch {
                        steamPoster = poster1x; // fallback directo sin verificar
                    }
                }
            }
        }

        // Si no hay Steam, buscar también en otras tiendas que puedan tener AppID
        // (GOG, Epic, etc. no tienen pósters verticales estándar, así que solo Steam)

        res.json({ ...d, _steam_poster: steamPoster, _steam_appid: steamAppId });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/tmdb/movie', async (req, res) => {
    try {
        const query = req.query.search;
        if (!query) return res.json({ results: [] });
        const key = process.env.TMDB_KEY;
        const url = `https://api.themoviedb.org/3/search/movie?api_key=${key}&query=${encodeURIComponent(query)}&language=en-US&page=1`;
        const r   = await fetch(url);
        const d   = await r.json();
        res.json(d);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/tmdb/tv', async (req, res) => {
    try {
        const query = req.query.search;
        if (!query) return res.json({ results: [] });
        const key = process.env.TMDB_KEY;
        const url = `https://api.themoviedb.org/3/search/tv?api_key=${key}&query=${encodeURIComponent(query)}&language=en-US&page=1`;
        const r   = await fetch(url);
        const d   = await r.json();
        res.json(d);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Proxy MyAnimeList API oficial — evita CORS, oculta el Client ID y añade reintentos ──
app.get('/api/mal/:tipo', async (req, res) => {
    try {
        const { tipo } = req.params; // "anime" o "manga"
        const query    = req.query.q;
        if (!query) return res.json({ data: [] });
        if (!['anime', 'manga'].includes(tipo)) return res.json({ data: [] });

        const clientId = process.env.MAL_CLIENT_ID;
        if (!clientId) {
            console.warn('MAL_CLIENT_ID no configurado en .env');
            return res.json({ data: [] });
        }

        const camposAnime = 'id,title,main_picture,alternative_titles,start_date,genres,studios,num_episodes,status,mean,media_type';
        const camposManga = 'id,title,main_picture,alternative_titles,start_date,genres,authors{first_name,last_name},num_volumes,num_chapters,status,mean,media_type';
        const campos      = tipo === 'anime' ? camposAnime : camposManga;

        const params = new URLSearchParams({ q: query, limit: '15', fields: campos, nsfw: 'true' });
        const url    = `https://api.myanimelist.net/v2/${tipo}?${params.toString()}`;

        // Hasta 3 intentos con timeout de 8s cada uno
        let ultimoError;
        for (let intento = 0; intento < 3; intento++) {
            try {
                const controller = new AbortController();
                const timeout    = setTimeout(() => controller.abort(), 8000);
                const r = await fetch(url, {
                    signal:  controller.signal,
                    headers: { 'X-MAL-Client-ID': clientId }
                });
                clearTimeout(timeout);
                if (r.ok) {
                    const d = await r.json();
                    return res.json(d);
                }
                ultimoError = `HTTP ${r.status}`;
            } catch (err) {
                ultimoError = err.message;
                if (intento < 2) await new Promise(r => setTimeout(r, 1000 * (intento + 1)));
            }
        }
        console.warn(`MAL API falló tras 3 intentos: ${ultimoError}`);
        res.json({ data: [] });
    } catch (err) {
        res.json({ data: [] });
    }
});

app.get('/api/tmdb/movie/detail/:id', async (req, res) => {
    try {
        const key = process.env.TMDB_KEY;
        const [rMain, rAlt, rTr] = await Promise.all([
            fetch(`https://api.themoviedb.org/3/movie/${req.params.id}?api_key=${key}&language=en-US&append_to_response=credits`),
            fetch(`https://api.themoviedb.org/3/movie/${req.params.id}/alternative_titles?api_key=${key}`),
            fetch(`https://api.themoviedb.org/3/movie/${req.params.id}/translations?api_key=${key}`)
        ]);
        const d    = await rMain.json();
        const dAlt = rAlt.ok ? await rAlt.json() : { titles: [] };
        const dTr  = rTr.ok  ? await rTr.json()  : { translations: [] };
        const deTraducciones = (dTr.translations || [])
            .filter(t => t.data?.title)
            .map(t => ({ iso_3166_1: t.iso_3166_1, title: t.data.title, type: 'translation' }));
        res.json({ ...d, alternative_titles: { titles: [...(dAlt.titles || []), ...deTraducciones] } });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/tmdb/tv/detail/:id', async (req, res) => {
    try {
        const key = process.env.TMDB_KEY;
        const [rMain, rAlt, rTr] = await Promise.all([
            fetch(`https://api.themoviedb.org/3/tv/${req.params.id}?api_key=${key}&language=en-US`),
            fetch(`https://api.themoviedb.org/3/tv/${req.params.id}/alternative_titles?api_key=${key}`),
            fetch(`https://api.themoviedb.org/3/tv/${req.params.id}/translations?api_key=${key}`)
        ]);
        const d    = await rMain.json();
        const dAlt = rAlt.ok ? await rAlt.json() : { results: [] };
        const dTr  = rTr.ok  ? await rTr.json()  : { translations: [] };
        // Las traducciones traen el título localizado (es-MX, es-ES, fr-FR...)
        const deTraducciones = (dTr.translations || [])
            .filter(t => t.data?.name)
            .map(t => ({ iso_3166_1: t.iso_3166_1, title: t.data.name, type: 'translation' }));
        // El endpoint de TV usa "results" en vez de "titles" (a diferencia de películas) —
        // se normaliza aquí para que el frontend use la misma forma en ambos casos.
        res.json({ ...d, alternative_titles: { titles: [...(dAlt.results || []), ...deTraducciones] } });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/tmdb/genres/:type', async (req, res) => {
    try {
        const key  = process.env.TMDB_KEY;
        const type = req.params.type; // movie o tv
        const url  = `https://api.themoviedb.org/3/genre/${type}/list?api_key=${key}&language=es-ES`;
        const r    = await fetch(url);
        const d    = await r.json();
        res.json(d);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── MangaDex: portadas reales por volumen/tomo ─────────────
app.get('/api/mangadex/search', async (req, res) => {
    try {
        const query = req.query.q;
        if (!query) return res.json([]);
        const params = new URLSearchParams({
            title: query,
            limit: '6',
            'order[relevance]': 'desc'
        });
        ['safe', 'suggestive', 'erotica', 'pornographic'].forEach(r => params.append('contentRating[]', r));
        params.append('includes[]', 'cover_art');

        const url = `https://api.mangadex.org/manga?${params.toString()}`;
        const r   = await fetch(url);
        if (!r.ok) return res.json([]);
        const d   = await r.json();

        const resultados = (d.data || []).map(m => {
            const titulo = m.attributes?.title?.en
                ?? m.attributes?.title?.ja
                ?? Object.values(m.attributes?.title ?? {})[0]
                ?? 'Sin título';
            const coverRel = (m.relationships || []).find(rel => rel.type === 'cover_art');
            const imagen   = coverRel?.attributes?.fileName
                ? `/img/mangadex/${m.id}/${coverRel.attributes.fileName}.256.jpg`
                : null;
            return { id: m.id, titulo, imagen };
        });
        res.json(resultados);
    } catch (err) { res.json([]); }
});

app.get('/api/mangadex/covers/:mangaId', async (req, res) => {
    try {
        const { mangaId } = req.params;
        const params = new URLSearchParams({ limit: '100', 'order[volume]': 'asc' });
        params.append('manga[]', mangaId);

        const url = `https://api.mangadex.org/cover?${params.toString()}`;
        const r   = await fetch(url);
        if (!r.ok) return res.json([]);
        const d   = await r.json();

        const portadas = (d.data || [])
            .filter(c => c.attributes?.fileName && c.attributes?.volume != null)
            .map(c => ({
                volumen: c.attributes.volume,
                imagen:  `/img/mangadex/${mangaId}/${c.attributes.fileName}.512.jpg`
            }))
            .sort((a, b) => parseFloat(a.volumen) - parseFloat(b.volumen));
        res.json(portadas);
    } catch (err) { res.json([]); }
});

// ── Proxy de imágenes de MangaDex (evita bloqueo por Referer) ──
app.get('/img/mangadex/:mangaId/:file', async (req, res) => {
    try {
        const { mangaId, file } = req.params;
        if (!/^[\w-]+$/.test(mangaId) || !/^[\w.\-]+$/.test(file)) return res.status(400).end();
        const r = await fetch(`https://uploads.mangadex.org/covers/${mangaId}/${file}`, {
            headers: { 'User-Agent': 'ALTLLOG-app' }
        });
        if (!r.ok) return res.status(r.status).end();
        res.setHeader('Content-Type', r.headers.get('content-type') || 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=2592000');
        res.send(Buffer.from(await r.arrayBuffer()));
    } catch { res.status(502).end(); }
});

app.get('/api/mangadex/tomo-info/:mangaId', async (req, res) => {
    try {
        const { mangaId } = req.params;
        const volumen     = req.query.volumen;
        if (!volumen) return res.json({});

        // /aggregate devuelve los capítulos ya agrupados por volumen —
        // más fiable que filtrar el feed completo a mano.
        const rAgg = await fetch(`https://api.mangadex.org/manga/${mangaId}/aggregate`);
        if (!rAgg.ok) return res.json({});
        const dAgg = await rAgg.json();

        const grupoVolumen = dAgg.volumes?.[volumen];
        if (!grupoVolumen?.chapters) return res.json({});

        const numeros = Object.values(grupoVolumen.chapters)
            .map(c => parseFloat(c.chapter))
            .filter(n => !isNaN(n));

        if (!numeros.length) return res.json({});

        const capInicio = Math.min(...numeros);
        const capFin    = Math.max(...numeros);

        // Año — se consulta la fecha de publicación de un capítulo cualquiera de ese volumen
        let anio = null;
        const primerCapId = Object.values(grupoVolumen.chapters)[0]?.id;
        if (primerCapId) {
            try {
                const rCap = await fetch(`https://api.mangadex.org/chapter/${primerCapId}`);
                if (rCap.ok) {
                    const dCap = await rCap.json();
                    const fecha = dCap.data?.attributes?.publishAt;
                    if (fecha) anio = new Date(fecha).getFullYear();
                }
            } catch (_) { /* si falla el año, seguimos con capInicio/capFin igual */ }
        }

        res.json({ capInicio, capFin, anio });
    } catch (err) { res.json({}); }
});

// ── Comic Vine: portadas reales por issue + búsqueda de series ────
app.get('/api/comicvine/search', async (req, res) => {
    try {
        const query = req.query.q;
        if (!query) return res.json([]);
        const key = process.env.COMICVINE_KEY;
        if (!key) { console.warn('COMICVINE_KEY no configurado en .env'); return res.json([]); }

                const params = new URLSearchParams({
            api_key: key, format: 'json', resources: 'volume',
            query, limit: '6', field_list: 'id,name,image,start_year,publisher,count_of_issues,aliases'
        });
        const url = `https://comicvine.gamespot.com/api/search/?${params.toString()}`;
        const r   = await fetch(url, { headers: { 'User-Agent': 'ALTLLOG-app' } });
        if (!r.ok) return res.json([]);
        const d   = await r.json();

                const resultados = (d.results || []).map(v => ({
            id:          v.id,
            titulo:      v.name,
            imagen:      v.image?.medium_url || v.image?.small_url || null,
            anio:        v.start_year || null,
            publisher:   v.publisher?.name || null,
            totalIssues: v.count_of_issues || null,
            titulosAlt:  v.aliases ? v.aliases.split("\n").map(a => a.trim()).filter(Boolean) : []
        }));
        res.json(resultados);
    } catch (err) { res.json([]); }
});

app.get('/api/comicvine/issues/:volumeId', async (req, res) => {
    try {
        const { volumeId } = req.params;
        const key = process.env.COMICVINE_KEY;
        if (!key) return res.json([]);

        const params = new URLSearchParams({
            api_key: key, format: 'json',
            filter: `volume:${volumeId}`,
            sort:   'issue_number:asc',
            limit:  '100',
            field_list: 'id,issue_number,name,image,cover_date,store_date'
        });
        const url = `https://comicvine.gamespot.com/api/issues/?${params.toString()}`;
        const r   = await fetch(url, { headers: { 'User-Agent': 'ALTLLOG-app' } });
        if (!r.ok) return res.json([]);
        const d   = await r.json();

        const issues = (d.results || [])
            .filter(i => i.image?.medium_url || i.image?.small_url)
            .map(i => ({
                numero: i.issue_number,
                nombre: i.name || null,
                imagen: i.image.medium_url || i.image.small_url,
                anio:   (i.cover_date || i.store_date) ? new Date(i.cover_date || i.store_date).getFullYear() : null
            }));
        res.json(issues);
    } catch (err) { res.json([]); }
});

// ── API: Wrapped anual ────────────────────────────────────
app.get('/wrapped/:userId/:anio', requireSelf(), async (req, res) => {
    try {
        const { userId, anio } = req.params;
        const año = parseInt(anio);
        const usuarioRow = await dbGet(`SELECT rol FROM usuarios WHERE id = ?`, [userId]);
        const esAdmin    = usuarioRow?.rol === 'admin';

        let items = [];

        if (esAdmin) {
            const rows = await dbAll(
                `SELECT * FROM items WHERE strftime('%Y', fecha) = ?`, [String(año)]
            );
            items = rows.map(i => ({
                ...i,
                generos:    i.generos    ? JSON.parse(i.generos)    : [],
                temporadas: i.temporadas ? JSON.parse(i.temporadas) : [],
                tomos:      i.tomos      ? JSON.parse(i.tomos)      : [],
            }));
        } else {
            const dashItems = await dbAll(
                `SELECT items.*, dashboard_usuario.fecha_agregado
                 FROM items
                 JOIN dashboard_usuario ON items.id = dashboard_usuario.item_id
                 WHERE dashboard_usuario.usuario_id = ?
                 AND strftime('%Y', dashboard_usuario.fecha_agregado) = ?`,
                [userId, String(año)]
            );
            const progRows = await dbAll(`SELECT * FROM usuario_progreso WHERE usuario_id = ?`, [userId]);
            const progMap  = {};
            progRows.forEach(r => { progMap[r.item_id] = r; });

            items = dashItems.map(i => ({
                ...i,
                generos:    i.generos    ? JSON.parse(i.generos)    : [],
                temporadas: i.temporadas ? JSON.parse(i.temporadas) : [],
                tomos:      i.tomos      ? JSON.parse(i.tomos)      : [],
                valoracion: progMap[i.id]?.valoracion ?? i.valoracion ?? 0,
                estado:     progMap[i.id]?.estado     ?? i.estado    ?? null,
            }));
        }

        // ── Stats generales ──────────────────────────
        const TIPOS = ["juegos","peliculas","series","animes","mangas","comics","libros"];
        const COMPLETADOS_MAP = {
            juegos: ["Completado"], peliculas: ["Vista"], series: ["Vista"],
            animes: ["Vista"], mangas: ["Leído"], comics: ["Leído"], libros: ["Leído"]
        };
        const EN_PROGRESO_MAP = {
            juegos: ["Jugando"], peliculas: [], series: ["Viendo"],
            animes: ["Viendo"], mangas: ["Leyendo"], comics: ["Leyendo"], libros: ["Leyendo"]
        };

        const porCategoria = {};
        TIPOS.forEach(t => { porCategoria[t] = { total: 0, completados: 0, enProgreso: 0, pendiente: 0, abandonado: 0, items: [] }; });
        items.forEach(i => {
            if (!porCategoria[i.tipo]) return;
            const cat = porCategoria[i.tipo];
            cat.total++;
            cat.items.push(i);
            if ((COMPLETADOS_MAP[i.tipo] ?? []).includes(i.estado)) cat.completados++;
            else if ((EN_PROGRESO_MAP[i.tipo] ?? []).includes(i.estado)) cat.enProgreso++;
            else if (i.estado === "Pendiente") cat.pendiente++;
            else if (i.estado === "Abandonado") cat.abandonado++;
        });

        // Filtrar solo categorías con items
        const catActivas = Object.fromEntries(
            Object.entries(porCategoria).filter(([,v]) => v.total > 0)
        );

        // Categoría más activa
        const categoriaMasActiva = Object.entries(catActivas).sort((a,b) => b[1].total - a[1].total)[0]?.[0] ?? null;

        // Top 5 valorados general
        const topValorados = [...items]
            .filter(i => i.valoracion > 0)
            .sort((a,b) => b.valoracion - a.valoracion)
            .slice(0, 5)
            .map(i => ({ id: i.id, titulo: i.titulo, imagen: i.imagen, tipo: i.tipo, valoracion: i.valoracion, anio: i.anio }));

        // Top valorado por categoría
        const topPorCategoria = {};
        Object.entries(catActivas).forEach(([tipo, cat]) => {
            const top = [...cat.items]
                .filter(i => i.valoracion > 0)
                .sort((a,b) => b.valoracion - a.valoracion)
                .slice(0, 3)
                .map(i => ({ id: i.id, titulo: i.titulo, imagen: i.imagen, valoracion: i.valoracion, anio: i.anio }));
            topPorCategoria[tipo] = top;
        });

        // Géneros más consumidos general y por categoría
        const generosCount = {};
        const generosPorCat = {};
        items.forEach(i => {
            if (!generosPorCat[i.tipo]) generosPorCat[i.tipo] = {};
            (i.generos || []).forEach(g => {
                if (!g) return;
                generosCount[g] = (generosCount[g] || 0) + 1;
                generosPorCat[i.tipo][g] = (generosPorCat[i.tipo][g] || 0) + 1;
            });
        });
        const topGeneros = Object.entries(generosCount).sort((a,b) => b[1]-a[1]).slice(0, 6);
        const topGenerosPorCat = {};
        Object.entries(generosPorCat).forEach(([tipo, gc]) => {
            topGenerosPorCat[tipo] = Object.entries(gc).sort((a,b) => b[1]-a[1]).slice(0, 4);
        });

        // Creadores más frecuentes
        const creadoresCount = {};
        items.forEach(i => {
            if (i.creador) creadoresCount[i.creador] = (creadoresCount[i.creador] || 0) + 1;
        });
        const topCreadores = Object.entries(creadoresCount).sort((a,b) => b[1]-a[1]).slice(0, 5);

        // Episodios totales vistos (series/animes)
        let episodiosTotales = 0;
        items.forEach(i => {
            if (["series","animes"].includes(i.tipo) && Array.isArray(i.temporadas)) {
                const prog = typeof i.progreso === "string" ? JSON.parse(i.progreso || "{}") : (i.progreso || {});
                const temp = i.temporadas[prog.temporada - 1];
                if (temp) {
                    const anterioRes = i.temporadas.slice(0, prog.temporada - 1).reduce((s,t) => s + (t.capitulos||0), 0);
                    episodiosTotales += anterioRes + (prog.capitulo || 0);
                }
            }
        });

        // Capítulos de manga/cómic leídos
        let capitulosTotales = 0;
        items.forEach(i => {
            if (["mangas","comics"].includes(i.tipo)) {
                const pm = typeof i.progresoManga === "string" ? JSON.parse(i.progresoManga || "{}") : (i.progresoManga || {});
                capitulosTotales += pm.capituloActual || 0;
            }
        });

        // Páginas leídas (libros)
        let paginasTotales = 0;
        items.filter(i => i.tipo === "libros").forEach(i => {
            paginasTotales += i.paginaActual || 0;
        });

        // Antiguo/reciente por lanzamiento
        const conAnio    = items.filter(i => i.anio);
        const masAntiguo  = conAnio.length ? conAnio.reduce((a,b) => a.anio < b.anio ? a : b) : null;
        const masReciente = conAnio.length ? conAnio.reduce((a,b) => a.anio > b.anio ? a : b) : null;

        // Años disponibles
        let añosRows;
        if (esAdmin) {
            añosRows = await dbAll(`SELECT DISTINCT strftime('%Y', fecha) as año FROM items WHERE fecha IS NOT NULL ORDER BY año DESC`);
        } else {
            añosRows = await dbAll(
                `SELECT DISTINCT strftime('%Y', fecha_agregado) as año FROM dashboard_usuario WHERE usuario_id = ? AND fecha_agregado IS NOT NULL ORDER BY año DESC`,
                [userId]
            );
        }
        const añosDisponibles = añosRows.map(r => parseInt(r.año)).filter(Boolean);

        // Saga con más items ese año
        const sagasCount = {};
        items.forEach(i => { if (i.saga) sagasCount[i.saga] = (sagasCount[i.saga] || 0) + 1; });
        const topSaga = Object.entries(sagasCount).sort((a,b) => b[1]-a[1])[0] ?? null;

        // Racha: mes con más items
        const porMes = {};
        items.forEach(i => {
            const fecha = i.fecha_agregado || i.fecha;
            if (!fecha) return;
            const mes = fecha.slice(0, 7); // YYYY-MM
            porMes[mes] = (porMes[mes] || 0) + 1;
        });
        const mesPico = Object.entries(porMes).sort((a,b) => b[1]-a[1])[0] ?? null;

        res.json({
            año, total: items.length, esAdmin,
            porCategoria: catActivas,
            categoriaMasActiva,
            topValorados, topPorCategoria,
            topGeneros, topGenerosPorCat,
            topCreadores, topSaga,
            episodiosTotales, capitulosTotales, paginasTotales,
            mesPico,
            masAntiguo:  masAntiguo  ? { id: masAntiguo.id,  titulo: masAntiguo.titulo,  imagen: masAntiguo.imagen,  anio: masAntiguo.anio,  tipo: masAntiguo.tipo  } : null,
            masReciente: masReciente ? { id: masReciente.id, titulo: masReciente.titulo, imagen: masReciente.imagen, anio: masReciente.anio, tipo: masReciente.tipo } : null,
            añosDisponibles
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Arrancar servidor ─────────────────────────────────────
initDB().then(() => {
    app.listen(PORT, () => {
        console.log(`\n🚀 ALTLLOG corriendo en http://localhost:${PORT}`);
    });
}).catch(err => {
    console.error('Error al inicializar la BD:', err);
    process.exit(1);
});

