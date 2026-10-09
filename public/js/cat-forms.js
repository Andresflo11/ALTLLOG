// ╔══════════════════════════════════════════════════════════╗
// ║  cat-forms.js — FORMULARIOS Y EDICIÓN DE ITEMS          ║
// ╠══════════════════════════════════════════════════════════╣
// ║  Contiene:                                               ║
// ║  · crearFormulario()      — construye el form de añadir ║
// ║  · agregarItem()          — envía el form a la API      ║
// ║  · activarEdicionEnModal()— rellena el form de editar   ║
// ║  · guardarEdicionCompleta()— guarda y parchea la card   ║
// ║  · parchearCard()         — actualiza la card sin reload║
// ║  · parchearCardEstado()   — solo actualiza el estado    ║
// ║  · eliminarItem()         — abre el modal de confirmar  ║
// ║  · wrapNumberInputs()     — añade botones +/− a numbers ║
// ║  · wrapNumbers()          — wrapper legacy              ║
// ╚══════════════════════════════════════════════════════════╝

// ── Construir el formulario de añadir ────────────────────
// Se llama una vez al cargar la página.
// Genera los campos según el tipo de categoría (config).
function crearFormulario() {
    const form = document.getElementById("formulario");
form.innerHTML = "";
form.setAttribute("autocomplete", "off");

    const add = (html) => { form.insertAdjacentHTML("beforeend", html); };

    add(`<input type="text" name="titulo" placeholder="Título" required>`);

    const selectEstado = document.createElement("select");
    selectEstado.name = "estado";
    config.estados.forEach(e => {
        const opt = document.createElement("option");
        opt.value = e; opt.textContent = e;
        selectEstado.appendChild(opt);
    });
    form.appendChild(selectEstado);

    add(`<input type="date" name="fecha">`);
    setTimeout(() => { initDatePickers(); wrapNumberInputs(); }, 0);
    add(`<input type="text" name="imagen" placeholder="URL imagen (opcional)">`);
    add(`<select name="valoracion">
        <option value="7">Me Encanta</option>
        <option value="6">Me gustó</option>
        <option value="5">Está bien</option>
        <option value="4">Indiferente</option>
        <option value="3">Está mal</option>
        <option value="2">No me gustó</option>
        <option value="1">Pésimo</option>
        <option value="0">Sin valorar</option>
    </select>`);

    // ── Campos de información pública ───────────────────────
    add(`<input type="text" name="creador" placeholder="${config.creadorLabel ?? 'Creador'} (opcional)">`);
    if (config.usaEstudio) add(`<input type="text" name="estudio" placeholder="Estudio (opcional)">`);
    add(`<input type="number" name="anio" placeholder="Año de lanzamiento" min="1800" max="2100">`);
    add(`<input type="text" name="duracion" placeholder="Duración (ej: 2h 15min, 24 eps)">`);

    // Géneros: chips seleccionables
    if (config.generosOpciones?.length) {
        const chips = config.generosOpciones.map(g =>
            `<span class="genero-chip" data-genero="${g}" onclick="toggleGeneroChip(this)"
                style="display:inline-block;padding:0.25rem 0.65rem;border-radius:99px;border:1px solid var(--border2);
                font-size:0.72rem;cursor:pointer;transition:all 0.15s;background:transparent;color:var(--muted)">${g}</span>`
        ).join("");
        add(`<div style="grid-column:1/-1">
            <div style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.1em;margin-bottom:0.5rem">Géneros</div>
            <div id="generos-chips" style="display:flex;flex-wrap:wrap;gap:0.4rem">${chips}</div>
            <input type="hidden" name="generos" id="generos-hidden">
        </div>`);
    }

    // Saga
    add(`<div style="grid-column:1/-1">
        <div style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.1em;margin-bottom:0.5rem">Títulos alternativos</div>
        <div id="titulos-alt-container-inline" style="display:flex;flex-direction:column;gap:0.35rem"></div>
        <button type="button" onclick="agregarTituloAlt('inline')"
            style="margin-top:0.4rem;padding:0.35rem 0.9rem;border-radius:7px;border:1px dashed var(--border2);background:transparent;color:var(--muted);font-family:'DM Sans',sans-serif;font-size:0.8rem;cursor:pointer;width:100%">
            + Añadir título alternativo
        </button>
    </div>`);
    add(`<input type="text" name="saga" placeholder="Saga / Franquicia (opcional)">`);
    if (!config.usaEpisodios && !config.usaTomos) {
        add(`<div style="grid-column:1/-1">
            <div style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.1em;margin-bottom:0.5rem">Línea de tiempo de la saga</div>
            <div style="display:flex;gap:0.5rem">
                <div style="flex:1">
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.25rem">Publicación (inicio-fin)</div>
                    <div style="display:flex;gap:0.3rem">
                        <input type="number" name="pubInicio" placeholder="Inicio" step="0.1">
                        <input type="number" name="pubFin" placeholder="Fin" step="0.1">
                    </div>
                </div>
                <div style="flex:1">
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.25rem">Cronológico (inicio-fin)</div>
                    <div style="display:flex;gap:0.3rem">
                        <input type="number" name="cronoInicio" placeholder="Inicio" step="0.1">
                        <input type="number" name="cronoFin" placeholder="Fin" step="0.1">
                    </div>
                </div>
            </div>
        </div>`);
    }

    // Links
    add(`<div style="grid-column:1/-1">
        <div style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.1em;margin-bottom:0.5rem">Dónde verlo / comprarlo</div>
        <div id="links-container-inline"></div>
        <button type="button" onclick="agregarFilaLink('inline')"
            style="margin-top:0.5rem;padding:0.4rem 0.9rem;border-radius:7px;border:1px dashed var(--border2);background:transparent;color:var(--muted);font-family:'DM Sans',sans-serif;font-size:0.8rem;cursor:pointer;width:100%">
            + Añadir link
        </button>
    </div>`);

    if (config.usaPlataforma) add(`<input type="text" name="plataforma" placeholder="Plataforma">`);
    if (config.usalogros) {
    const opts = config.opcionesLogros.map(o => `<option value="${o}">${o}</option>`).join("");
    add(`<select name="logros">${opts}</select>`);
    }
    if (config.usaEpisodios) {
        add(`<div style="grid-column:1/-1">
        <div style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.1em;display:block;margin-bottom:0.4rem">Temporadas / OVAs / Especiales / Películas / ONAs</div>
    <div id="temporadas-container-inline"></div>
<button type="button" onclick="agregarFilaTemporada('inline')"
        style="margin-top:0.5rem;padding:0.4rem 0.9rem;border-radius:7px;border:1px dashed var(--border2);background:transparent;color:var(--muted);font-family:'DM Sans',sans-serif;font-size:0.8rem;cursor:pointer;width:100%">
        + Añadir temporada / OVA / Películas / ONAs
    </button>
</div>
<div class="number-wrap"><input type="number" name="temporadaActual" placeholder="Temporada actual (índice)" min="1"></div>
<div class="number-wrap"><input type="number" name="capituloActualEp" placeholder="Capítulo actual" min="0"></div>`);
    }
    if (config.usaTomos) {
    add(`<div style="grid-column:1/-1">
        <div style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.1em;display:block;margin-bottom:0.4rem">${config.tomoLabel ? "Volúmenes" : "Tomos"}</div>
        <div id="tomos-container-inline"></div>
        <button type="button" onclick="agregarFilaTomo('inline')"
            style="margin-top:0.5rem;padding:0.4rem 0.9rem;border-radius:7px;border:1px dashed var(--border2);background:transparent;color:var(--muted);font-family:'DM Sans',sans-serif;font-size:0.8rem;cursor:pointer;width:100%">
            + Añadir ${config.tomoLabel ? "volumen" : "tomo"}
        </button>
    </div>`);
    add(`<div class="number-wrap"><input type="number" name="capituloActualManga" placeholder="${config.capituloLabel ?? "Capítulo"} actual" min="0"></div>`);
}
    if (config.usaEstadoSerie) {
        const sel = document.createElement("select");
        sel.name = "estadoSerie";
        ["En emisión","Finalizada","Temporada confirmada","Temporada sin confirmar","No se continúa","Cancelada","Publicación"]
            .forEach(e => { const o = document.createElement("option"); o.value = e; o.textContent = e; sel.appendChild(o); });
        form.appendChild(sel);
    }
    if (config.usaCapitulos) {
        add(`<div class="number-wrap"><input type="number" name="capitulosTotales" placeholder="Capítulos totales" min="1"></div>
             <div class="number-wrap"><input type="number" name="capituloActual" placeholder="Capítulo actual" min="0"></div>`);
    }
    if (config.usaPaginas) {
        add(`<div class="number-wrap"><input type="number" name="paginasTotales" placeholder="Páginas totales" min="1"></div>
             <div class="number-wrap"><input type="number" name="paginaActual" placeholder="Página actual" min="0"></div>`);
    }

    add(`<button type="submit">Guardar</button>`);
    form.addEventListener("submit", agregarItem);
}

// ── Enviar formulario de añadir ───────────────────────────
async function agregarItem(e) {
    e.preventDefault();
    const form = e.target;

    const nuevo = {
        tipo,
        titulo:     form.titulo.value.trim(),
        estado:     form.estado.value,
        fecha:      form.fecha.value,
        imagen:     form.imagen?.value.trim() || null,
        valoracion: parseInt(form.querySelector('[name="valoracion"]').value) || 0,
        creador:    form.creador?.value.trim() || null,
        estudio:    form.estudio?.value.trim() || null,
        anio:       parseInt(form.anio?.value) || null,
        duracion:   form.duracion?.value.trim() || null,
        generos:    leerGenerosSeleccionados(),
        saga:             form.saga?.value.trim() || null,
        links:       leerLinksDelForm('inline'),
        titulos_alt: leerTitulosAlt('inline')
    };

    if (!config.usaEpisodios && !config.usaTomos) {
        nuevo.pubInicio   = parseFloat(form.pubInicio?.value);
        nuevo.pubFin      = parseFloat(form.pubFin?.value);
        nuevo.cronoInicio = parseFloat(form.cronoInicio?.value);
        nuevo.cronoFin    = parseFloat(form.cronoFin?.value);
        if (isNaN(nuevo.pubInicio))   nuevo.pubInicio   = null;
        if (isNaN(nuevo.pubFin))      nuevo.pubFin      = null;
        if (isNaN(nuevo.cronoInicio)) nuevo.cronoInicio = null;
        if (isNaN(nuevo.cronoFin))    nuevo.cronoFin    = null;
    }

    if (config.usaPlataforma) nuevo.plataforma = form.plataforma?.value.trim() || null;
    if (config.usalogros) nuevo.logros = form.logros?.value ?? 'No tiene logros';

    if (config.usaEpisodios) {
    nuevo.temporadas = leerTemporadasDelForm('inline');
    nuevo.progreso   = {
        temporada: parseInt(form.temporadaActual?.value)  || 1,
        capitulo:  parseInt(form.capituloActualEp?.value) || 0
    };
}
    if (config.usaEstadoSerie) nuevo.estadoSerie     = form.estadoSerie?.value || null;
    if (config.usaCapitulos) {
        nuevo.capitulosTotales = parseInt(form.capitulosTotales?.value) || null;
        nuevo.capituloActual   = parseInt(form.capituloActual?.value)   || 0;
    }
    if (config.usaPaginas) {
        nuevo.paginasTotales = parseInt(form.paginasTotales?.value) || null;
        nuevo.paginaActual   = parseInt(form.paginaActual?.value)   || 0;
    }

    if (config.usaDlcs) nuevo.dlcs = leerDlcsDelForm();
    else nuevo.dlcs = null;

    if (config.usaTomos) {
    nuevo.tomos         = leerTomosDeLForm();
    nuevo.progresoManga = { capituloActual: parseInt(form.capituloActualManga?.value) || 0 };
}

    if (!nuevo.fecha) {
        _mostrarToast("La fecha de agregado es obligatoria", "#ef4444");
        return;
    }

    const confirmar = await verificarDuplicado(nuevo.titulo, nuevo.tipo, nuevo.imagen);
    if (!confirmar) return;

    fetch("/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nuevo)
    })
        .then(r => r.json())
        .then(() => {
            form.reset();
            resetDatePickers();
            document.getElementById("form-container").classList.add("oculto");
            document.getElementById("toggle-form").textContent = "+ Añadir";
            cargarItems();
        })
        .catch(err => console.error("Error al agregar:", err));
}

// ── Rellenar formulario de edición dentro del modal ───────
// Se llama desde meAbrirEdicion() cuando se pulsa "✏ Editar todos los campos"
function activarEdicionEnModal(id) {
    const item = dataOriginal.find(i => i.id === id);
    if (!item) return;

    // ── Helper de separador de sección ───────────────────────
    const sec = (titulo, subtitulo = "") => `
        <div style="grid-column:1/-1;display:flex;align-items:center;gap:0.75rem;
            margin-top:1.25rem;padding-bottom:0.6rem;border-bottom:1px solid var(--border)">
            <div>
                <div style="font-family:'Bebas Neue',cursive;font-size:0.95rem;
                    letter-spacing:2px;color:var(--text)">${titulo}</div>
                ${subtitulo ? `<div style="font-family:'JetBrains Mono',monospace;
                    font-size:0.55rem;color:var(--muted);margin-top:0.1rem">${subtitulo}</div>` : ""}
            </div>
        </div>`;

    // ── Helper de label de campo ──────────────────────────────
    const lbl = (texto) => `
        <div style="font-family:'JetBrains Mono',monospace;font-size:0.6rem;
            color:var(--muted);text-transform:uppercase;letter-spacing:0.1em;
            margin-bottom:0.4rem">${texto}</div>`;

    // ── Helper botón dashed ───────────────────────────────────
    const btnDash = (onclick, texto) => `
        <button type="button" onclick="${onclick}"
            style="margin-top:0.5rem;padding:0.4rem 0.9rem;border-radius:7px;
            border:1px dashed var(--border2);background:transparent;color:var(--muted);
            font-family:'DM Sans',sans-serif;font-size:0.8rem;cursor:pointer;width:100%">
            ${texto}
        </button>`;

    // ════════════════════════════════════════════
    // PRE-CONSTRUIR bloques específicos por tipo
    // ════════════════════════════════════════════

    // Opts de estado y valoración
    const estadoOpts = config.estados
        .map(e => `<option value="${e}" ${e === item.estado ? "selected" : ""}>${e}</option>`)
        .join("");
        const valOpts = [
        [7,"Me Encanta"],[6,"Me gustó"],[5,"Está bien"],[4,"Indiferente"],
        [3,"Está mal"],[2,"No me gustó"],[1,"Pésimo"],[0,"Sin valorar"]
    ].map(([v, l]) => `<option value="${v}" ${item.valoracion == v ? "selected" : ""}>${l}</option>`).join("");

    // Géneros
    const generosActuales = Array.isArray(item.generos) ? item.generos : [];
    let generosHTML = "";
    if (config.generosOpciones?.length) {
        const chips = config.generosOpciones.map(g => {
            const sel = generosActuales.includes(g);
            return `<span class="genero-chip${sel ? " seleccionado" : ""}" data-genero="${g}"
                onclick="toggleGeneroChip(this)"
                style="display:inline-block;padding:0.25rem 0.65rem;border-radius:99px;
                border:1px solid ${sel ? config.color : "var(--border2)"};font-size:0.72rem;
                cursor:pointer;transition:all 0.15s;
                background:${sel ? config.color + "25" : "transparent"};
                color:${sel ? config.color : "var(--muted)"}">${g}</span>`;
        }).join("");
        generosHTML = `<div style="grid-column:1/-1">
            ${lbl("Géneros")}
            <div id="generos-chips" style="display:flex;flex-wrap:wrap;gap:0.4rem">${chips}</div>
            <input type="hidden" name="generos" id="generos-hidden">
        </div>`;
    }

    // Títulos alternativos
    const titulosAltActuales = Array.isArray(item.titulos_alt) ? item.titulos_alt : [];
    tituloAltContador = titulosAltActuales.length;
    const titulosAltRows = titulosAltActuales.map((t, i) => `
        <div id="titulo-alt-row-${i}" style="display:flex;gap:0.5rem;align-items:center">
            <input type="text" id="titulo-alt-val-${i}" value="${esc(t)}"
                placeholder="Título alternativo" style="flex:1">
            <button type="button" onclick="document.getElementById('titulo-alt-row-${i}').remove()"
                style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);
                border-radius:6px;padding:0.3rem 0.6rem;cursor:pointer;flex-shrink:0">✕</button>
        </div>`).join("");
    const titulosAltHTML = `<div style="grid-column:1/-1">
        ${lbl("Títulos alternativos")}
        <div id="titulos-alt-container-edit" style="display:flex;flex-direction:column;gap:0.35rem">
            ${titulosAltRows}
        </div>
        ${btnDash(`agregarTituloAlt('edit')`, "+ Añadir título alternativo")}
    </div>`;

    // Plataformas
    let plataformasHTML = "";
    if (config.usaPlataforma) {
        const actuales  = normalizarPlataformas(item.plataforma);
        const optsPlat  = (config.plataformasOpciones ?? [])
            .filter(p => p !== "Otro")
            .map(p => `<option value="${p}">${p}</option>`).join("");
        const chipsHTML = actuales.map(p => renderPlataformaChip(p, id)).join("");
        plataformasHTML = `<div style="grid-column:1/-1" id="plat-wrap-${id}">
            ${lbl("Plataforma(s)")}
            <div id="plat-chips-${id}" style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.5rem">
                ${chipsHTML}
            </div>
            <div style="display:flex;gap:0.5rem;align-items:center">
                <select id="plat-sel-${id}" style="flex:1;font-size:0.8rem">
                    <option value="">— Seleccionar plataforma —</option>
                    ${optsPlat}
                    <option value="__custom__">Escribir manualmente...</option>
                </select>
                <button type="button" onclick="agregarPlataforma(${id})"
                    style="padding:0.45rem 0.8rem;border-radius:7px;border:1px solid var(--border2);
                    background:transparent;color:var(--muted);cursor:pointer;font-size:0.8rem;white-space:nowrap">
                    + Añadir
                </button>
            </div>
            <input type="text" id="plat-custom-${id}" placeholder="Nombre de la plataforma..."
                style="display:none;margin-top:0.4rem;width:100%;box-sizing:border-box">
        </div>`;
    }

    // Logros
    let logrosHTML = "";
    if (config.usalogros) {
        const opts = config.opcionesLogros
            .map(o => `<option value="${o}" ${o === item.logros ? "selected" : ""}>${o}</option>`).join("");
        logrosHTML = `<div>
            ${lbl("Logros")}
            <select id="input-logros-${id}" style="width:100%">${opts}</select>
        </div>`;
    }

    // Estado de la obra
    let estadoSerieHTML = "";
    if (config.usaEstadoSerie) {
        const opts = ["En emisión","Finalizada","Temporada confirmada","Temporada sin confirmar","No se continúa","Cancelada","Publicación"]
            .map(e => `<option value="${e}" ${e === item.estadoSerie ? "selected" : ""}>${e}</option>`).join("");
        estadoSerieHTML = `<div>
            ${lbl("Estado de la obra")}
            <select id="estadoSerie-${id}" style="width:100%">${opts}</select>
        </div>`;
    }

    // DLCs
    let dlcsHTML = "";
    if (config.usaDlcs) {
        const dlcs = Array.isArray(item.dlcs) ? item.dlcs : [];
        dlcContador = dlcs.length;
                        const dlcRows = dlcs.map((d, i) => `
            <div id="dlc-row-${i}" style="display:flex;flex-direction:column;gap:0.4rem;padding:0.5rem 0;
                border-bottom:1px solid var(--border)">
                <div style="display:flex;justify-content:flex-end">
                    <button type="button" onclick="eliminarFilaDlc(${i})" title="Quitar"
                        style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);
                        border-radius:6px;padding:0.15rem 0.6rem;cursor:pointer;font-size:0.75rem">✕</button>
                </div>
                                <div style="display:flex;gap:0.5rem;align-items:center;position:relative">
                    <input type="text" id="dlc-nombre-${i}" value="${esc(d.nombre ?? "")}"
                        placeholder="Nombre del DLC" style="flex:1;min-width:0">
                    <button type="button" id="btn-api-dlc-${i}" onclick="apiBuscarDlcs(${i})"
                        style="padding:0.3rem 0.6rem;border-radius:6px;border:1px solid ${config.color}40;
                        background:${config.color}15;color:${config.color};font-family:'JetBrains Mono',monospace;
                        font-size:0.6rem;cursor:pointer;white-space:nowrap;flex-shrink:0;
                        display:flex;align-items:center;gap:0.3rem;transition:all 0.15s"
                        onmouseover="this.style.background='${config.color}30'" onmouseout="this.style.background='${config.color}15'">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>
                        Buscar
                    </button>
                    <button type="button" id="btn-igdb-dlc-${i}" onclick="apiBuscarDlcsIgdb(${i})"
                        title="Buscar en IGDB por categoría (DLC, expansión, actualización)"
                        style="padding:0.3rem 0.5rem;border-radius:6px;border:1px solid #9146FF40;
                        background:#9146FF15;color:#9146FF;cursor:pointer;flex-shrink:0;
                        display:flex;align-items:center;transition:all 0.15s"
                        onmouseover="this.style.background='#9146FF30'" onmouseout="this.style.background='#9146FF15'">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-7 10 7-10 7-10-7z"/><path d="M2 9v6l10 7 10-7V9"/></svg>
                    </button>
                    <div id="api-dlc-dropdown-${i}"
                        style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;
                        background:#141720;border:1px solid rgba(255,255,255,0.12);border-radius:10px;
                        z-index:9999;max-height:220px;overflow-y:auto;box-shadow:0 8px 32px rgba(0,0,0,0.6)"></div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.4rem;align-items:center">
                    <select id="dlc-tipo-${i}" style="font-size:0.78rem">
                        ${config.tiposDlc.map(t => `<option ${t === d.tipo ? "selected" : ""}>${t}</option>`).join("")}
                    </select>
                    <select id="dlc-estado-${i}" style="font-size:0.78rem">
                        ${config.estadosDlc.map(e => `<option ${e === d.estado ? "selected" : ""}>${e}</option>`).join("")}
                    </select>
                    <select id="dlc-logros-${i}" style="font-size:0.78rem">
                        ${config.opcionesLogros.map(o => `<option ${o === d.logros ? "selected" : ""}>${o}</option>`).join("")}
                    </select>
                </div>
                <div style="display:flex;gap:0.5rem;align-items:center">
                    <input type="url" id="dlc-imagen-${i}" value="${esc(d.imagen ?? "")}"
                        placeholder="URL portada vertical (opcional)" style="flex:2;font-size:0.8rem">
                    <input type="number" id="dlc-anio-${i}" value="${d.anio ?? ""}"
                        placeholder="Año" style="flex:1;font-size:0.8rem" class="dlc-anio-input num-init">
                </div>
            </div>`).join("");
            dlcsHTML = `<div style="grid-column:1/-1">
            ${lbl("DLCs / Ediciones")}
            <div id="dlcs-container">${dlcRows}</div>
            ${btnDash("agregarFilaDlc()", "+ Añadir DLC / Edición")}
        </div>`;
    }

    // Temporadas
    let temporadasHTML = "";
    if (config.usaEpisodios) {
        const temp = Array.isArray(item.temporadas) ? item.temporadas : [];
        temporadaContador = temp.length;
        const tempRows = temp.map((t, i) => `
            <div id="temporada-row-${i}"
                style="background:var(--surface2);border:1px solid var(--border);
                border-radius:10px;padding:0.65rem 0.75rem;margin-top:0.5rem;
                display:flex;flex-direction:column;gap:0.5rem">
                <div style="display:flex;align-items:center;gap:0.5rem">
                    <select id="temp-tipo-${i}" style="flex-shrink:0;width:110px;font-size:0.8rem"
                        onchange="_actualizarLabelImagenTemporada(${i}, this.value)">
                        <option value="normal"   ${(t.tipo ?? "normal") === "normal"   ? "selected" : ""}>Temporada</option>
                        <option value="ova"      ${t.tipo === "ova"      ? "selected" : ""}>OVA</option>
                        <option value="especial" ${t.tipo === "especial" ? "selected" : ""}>Especial</option>
                        <option value="pelicula" ${t.tipo === "pelicula" ? "selected" : ""}>Película</option>
                        <option value="ona"      ${t.tipo === "ona"      ? "selected" : ""}>ONA</option>
                    </select>
                    <span style="font-family:'JetBrains Mono',monospace;font-size:0.62rem;
                        color:var(--muted);white-space:nowrap">Nº ${i + 1}</span>
                    <input type="number" id="temp-parte-${i}" value="${t.parte ?? ""}" placeholder="Parte" min="2"
                        title="Rellena solo si es la 2ª parte (o posterior) de esta misma temporada"
                        style="width:64px;min-width:64px;max-width:64px;flex:0 0 64px;font-size:0.75rem"
                        class="temp-parte-input">
                    <div style="flex:1"></div>
                                        <button type="button" onclick="eliminarFilaTemporada(${i})"
                        style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);
                        border-radius:6px;padding:0.25rem 0.5rem;cursor:pointer;font-size:0.8rem">✕</button>
                </div>
                <div style="display:flex;gap:0.5rem;align-items:center;position:relative">
                    <input type="text" id="temp-nombre-${i}" value="${esc(t.nombre ?? "")}"
                        placeholder="Nombre de la temporada (opcional)"
                        style="flex:1;font-size:0.8rem">
                     ${tipo !== "series" ? `
                    <button type="button" id="btn-api-temp-${i}"
                        onclick="apiBuscarTemporada(${i}, '${tipo}', 'edit')"
                        style="padding:0.3rem 0.65rem;border-radius:6px;border:1px solid ${config.color}40;
                        background:${config.color}15;color:${config.color};font-family:'JetBrains Mono',monospace;
                        font-size:0.6rem;cursor:pointer;white-space:nowrap;flex-shrink:0;
                        display:flex;align-items:center;gap:0.3rem;transition:all 0.15s"
                        onmouseover="this.style.background='${config.color}30'"
                        onmouseout="this.style.background='${config.color}15'">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="2.5" stroke-linecap="round">
                            <circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>
                        Buscar
                    </button>` : ""}
                    ${tipo === "series" ? `
                    <button type="button" id="btn-tmdb-temp-${i}"
                        onclick="apiBuscarTemporadaSerie(${i})"
                        title="Buscar portada real de la temporada en TMDB"
                        style="padding:0.3rem 0.55rem;border-radius:6px;border:1px solid #00c03040;
                        background:#00c03015;color:#00c030;cursor:pointer;
                        flex-shrink:0;transition:all 0.15s;display:flex;align-items:center"
                        onmouseover="this.style.background='#00c03030'"
                        onmouseout="this.style.background='#00c03015'">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                    </button>` : ""}
                    <div id="api-temp-dropdown-${i}"
                        style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;
                        background:#141720;border:1px solid rgba(255,255,255,0.12);border-radius:10px;
                        z-index:9999;max-height:260px;overflow-y:auto;
                        box-shadow:0 8px 32px rgba(0,0,0,0.6)"></div>
                </div>
                <div style="display:flex;gap:0.5rem;align-items:center">
                    <div style="flex:1">
                        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                            color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                            margin-bottom:0.25rem">Episodios</div>
                        <input type="number" id="temp-caps-${i}" value="${t.capitulos ?? ""}"
                            placeholder="Nº episodios" min="1" style="width:100%">
                    </div>
                    <div style="flex:2">
                        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                            color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                            margin-bottom:0.25rem">Imagen de portada</div>
                        <input type="url" id="temp-imagen-${i}" value="${esc(t.imagen ?? "")}"
                            placeholder="URL imagen (opcional)"
                            style="width:100%;font-size:0.8rem">
                    </div>
                </div>
                <div style="display:flex;gap:0.5rem;align-items:center">
                    <div style="flex:1;min-width:98px">
                        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                            color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                            margin-bottom:0.25rem">Año</div>
                        <input type="number" id="temp-anio-${i}" value="${t.anio ?? ""}" placeholder="Año" style="width:100%">
                    </div>
                    <div style="flex:2;min-width:100px">
                        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                            color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                            margin-bottom:0.25rem">Línea publicación</div>
                        <div style="display:flex;gap:0.3rem">
                            <input type="number" id="temp-pub-inicio-${i}" value="${t.pubInicio ?? ""}" placeholder="Inicio" step="0.1" style="width:100%;min-width:0">
                            <input type="number" id="temp-pub-fin-${i}" value="${t.pubFin ?? ""}" placeholder="Fin" step="0.1" style="width:100%;min-width:0">
                        </div>
                    </div>
                    <div style="flex:2;min-width:100px">
                        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                            color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                            margin-bottom:0.25rem">Línea cronológica</div>
                        <div style="display:flex;gap:0.3rem">
                            <input type="number" id="temp-crono-inicio-${i}" value="${t.cronoInicio ?? ""}" placeholder="Inicio" step="0.1" style="width:100%;min-width:0">
                            <input type="number" id="temp-crono-fin-${i}" value="${t.cronoFin ?? ""}" placeholder="Fin" step="0.1" style="width:100%;min-width:0">
                        </div>
                    </div>
                </div>
            </div>`).join("");
        temporadasHTML = `<div style="grid-column:1/-1">
            ${lbl("Temporadas / OVAs / Especiales / Películas / ONAs")}
            <div id="temporadas-container">${tempRows}</div>
            ${btnDash("agregarFilaTemporada('edit')", "+ Añadir temporada / OVA / Película / ONA")}
        </div>
        <div>
            ${lbl("Temporada actual")}
            <div class="number-wrap">
                <input type="number" id="input-temporada-actual-${id}"
                    value="${item.progreso?.temporada ?? 1}" min="1">
            </div>
        </div>
        <div>
            ${lbl("Episodio actual")}
            <div class="number-wrap">
                <input type="number" id="input-capitulo-actual-ep-${id}"
                    value="${item.progreso?.capitulo ?? 0}" min="0">
            </div>
        </div>`;
    }

    // Tomos
    let tomosHTML = "";
    if (config.usaTomos) {
        const tomos = Array.isArray(item.tomos) ? item.tomos : [];
        const imagenes = Array.isArray(item.imagenes) ? item.imagenes : [];
        tomoContador = tomos.length;
        const tomoLabel  = config.tomoLabel ? "Vol." : "Tomo";
        const tomoNombre = config.tomoLabel ? "Volumen" : "Tomo";
        const capLabel   = config.capituloLabel ?? "Cap.";
        const tomoRows = tomos.map((t, i) => `
            <div id="tomo-row-${i}"
                style="background:var(--surface2);border:1px solid var(--border);
                border-radius:10px;padding:0.65rem 0.75rem;margin-top:0.5rem;
                display:flex;flex-direction:column;gap:0.5rem">
                <div style="display:flex;align-items:center;gap:0.5rem">
                    <span style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;
                        color:var(--muted);font-weight:600">${tomoLabel} ${t.numero}</span>
                    <div style="flex:1"></div>
                    <button type="button" onclick="eliminarFilaTomo(${i})"
                        style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);
                        border-radius:6px;padding:0.25rem 0.5rem;cursor:pointer;font-size:0.8rem">✕</button>
                </div>
                <div style="display:flex;gap:0.5rem;align-items:center;position:relative">
                    <input type="text" id="tomo-nombre-${i}" value="${esc(t.nombre ?? "")}"
                        placeholder="Nombre del ${tomoNombre.toLowerCase()} (opcional)"
                        style="flex:1;font-size:0.8rem">
                    ${tipo !== "mangas" ? `
                    <button type="button" id="btn-api-tomo-${i}"
                        onclick="apiBuscarTomo(${i}, '${tipo}', 'edit')"
                        style="padding:0.3rem 0.65rem;border-radius:6px;border:1px solid ${config.color}40;
                        background:${config.color}15;color:${config.color};font-family:'JetBrains Mono',monospace;
                        font-size:0.6rem;cursor:pointer;white-space:nowrap;flex-shrink:0;
                        display:flex;align-items:center;gap:0.3rem;transition:all 0.15s"
                        onmouseover="this.style.background='${config.color}30'"
                        onmouseout="this.style.background='${config.color}15'">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="2.5" stroke-linecap="round">
                            <circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>
                        Buscar
                    </button>` : ""}
                    ${tipo === "mangas" ? `
                    <button type="button" id="btn-mdx-tomo-${i}"
                        onclick="mdxBuscarPortadaTomo(${i})"
                        title="Buscar portada real del volumen en MangaDex"
                        style="padding:0.3rem 0.55rem;border-radius:6px;border:1px solid #e91e6340;
                        background:#e91e6315;color:#e91e63;cursor:pointer;
                        flex-shrink:0;transition:all 0.15s;display:flex;align-items:center"
                        onmouseover="this.style.background='#e91e6330'"
                        onmouseout="this.style.background='#e91e6315'">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                    </button>` : ""}
                    ${tipo === "comics" ? `
                    <button type="button" id="btn-cv-tomo-${i}"
                        onclick="cvBuscarPortadaTomo(${i})"
                        title="Buscar portada real de issue en Comic Vine"
                        style="padding:0.3rem 0.55rem;border-radius:6px;border:1px solid #ff6b3540;
                        background:#ff6b3515;color:#ff6b35;cursor:pointer;
                        flex-shrink:0;transition:all 0.15s;display:flex;align-items:center"
                        onmouseover="this.style.background='#ff6b3530'"
                        onmouseout="this.style.background='#ff6b3515'">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                    </button>` : ""}
                    <div id="api-tomo-dropdown-${i}"
                        style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;
                        background:#141720;border:1px solid rgba(255,255,255,0.12);border-radius:10px;
                        z-index:9999;max-height:260px;overflow-y:auto;
                        box-shadow:0 8px 32px rgba(0,0,0,0.6)"></div>
                </div>
                <div style="display:flex;gap:0.5rem;align-items:center">
                    <div style="flex:1">
                        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                            color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                            margin-bottom:0.25rem">${capLabel} inicio</div>
                        <input type="number" id="tomo-inicio-${i}" value="${t.capituloInicio ?? ""}"
                            placeholder="${capLabel} inicio" min="1" style="width:100%">
                    </div>
                    <div style="flex:1">
                        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                            color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                            margin-bottom:0.25rem">${capLabel} fin</div>
                        <input type="number" id="tomo-fin-${i}" value="${t.capituloFin ?? ""}"
                            placeholder="${capLabel} fin" min="1" style="width:100%">
                    </div>
                    <div style="flex:2">
                        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                            color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                            margin-bottom:0.25rem">Imagen de portada</div>
                        <input type="url" id="tomo-imagen-${i}"
                            value="${esc(t.imagen || imagenes[i] || "")}"
                            placeholder="URL imagen (opcional)"
                            style="width:100%;font-size:0.8rem">
                    </div>
                </div>
                <div style="display:flex;gap:0.5rem;align-items:center">
                    <div style="flex:1">
                        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                            color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                            margin-bottom:0.25rem">Año</div>
                        <input type="number" id="tomo-anio-${i}" value="${t.anio ?? ""}" placeholder="Año" style="width:100%">
                    </div>
                    <div style="flex:2">
                        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                            color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                            margin-bottom:0.25rem">Línea publicación</div>
                        <div style="display:flex;gap:0.3rem">
                            <input type="number" id="tomo-pub-inicio-${i}" value="${t.pubInicio ?? ""}" placeholder="Inicio" step="0.1" style="width:100%">
                            <input type="number" id="tomo-pub-fin-${i}" value="${t.pubFin ?? ""}" placeholder="Fin" step="0.1" style="width:100%">
                        </div>
                    </div>
                    <div style="flex:2">
                        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                            color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                            margin-bottom:0.25rem">Línea cronológica</div>
                        <div style="display:flex;gap:0.3rem">
                            <input type="number" id="tomo-crono-inicio-${i}" value="${t.cronoInicio ?? ""}" placeholder="Inicio" step="0.1" style="width:100%">
                            <input type="number" id="tomo-crono-fin-${i}" value="${t.cronoFin ?? ""}" placeholder="Fin" step="0.1" style="width:100%">
                        </div>
                    </div>
                </div>
            </div>`).join("");
        tomosHTML = `<div style="grid-column:1/-1">
            ${lbl(config.tomoLabel ? "Volúmenes" : "Tomos")}
            <div id="tomos-container">${tomoRows}</div>
            ${btnDash(`agregarFilaTomo('edit')`, `+ Añadir ${config.tomoLabel ? "volumen" : "tomo"}`)}
        </div>
        <div style="grid-column:1/-1">
            ${lbl(`${config.capituloLabel ?? "Capítulo"} actual`)}
            <div class="number-wrap">
                <input type="number" id="input-cap-manga-${id}"
                    value="${item.progresoManga?.capituloActual ?? 0}" min="0">
            </div>
        </div>`;
    }

    // Capítulos (cómics)
    let capitulosHTML = "";
    if (config.usaCapitulos) {
        capitulosHTML = `
        <div>
            ${lbl("Capítulos totales")}
            <div class="number-wrap">
                <input type="number" id="capitulosTotales-${id}"
                    value="${item.capitulosTotales ?? ""}" min="1">
            </div>
        </div>
        <div>
            ${lbl("Capítulo actual")}
            <div class="number-wrap">
                <input type="number" id="capituloActual-${id}"
                    value="${item.capituloActual ?? ""}" min="0">
            </div>
        </div>`;
    }

    // Páginas (libros)
    let paginasHTML = "";
    if (config.usaPaginas) {
        paginasHTML = `
        <div>
            ${lbl("Páginas totales")}
            <div class="number-wrap">
                <input type="number" id="paginasTotales-${id}"
                    value="${item.paginasTotales ?? ""}" min="1">
            </div>
        </div>
        <div>
            ${lbl("Página actual")}
            <div class="number-wrap">
                <input type="number" id="paginaActual-${id}"
                    value="${item.paginaActual ?? ""}" min="0">
            </div>
        </div>`;
    }

    // Links
    const linksActuales = Array.isArray(item.links) ? item.links : [];
    linkContador = linksActuales.length;
    const linkRows = linksActuales.map((l, i) => renderFilaLink(i, l)).join("");
    const linksHTML = `<div style="grid-column:1/-1">
        ${lbl("Dónde verlo / comprarlo")}
        <div id="links-container">${linkRows}</div>
        ${btnDash("agregarFilaLink('edit')", "+ Añadir link")}
    </div>`;

    // Relacionados
    const relacionadosActuales = Array.isArray(item.relacionados) ? item.relacionados : [];
    const relacionadosHTML = relacionadosActuales.map(rid => {
        const fuente = (typeof todosLosItemsGlobal !== "undefined" && todosLosItemsGlobal.length)
            ? todosLosItemsGlobal : dataOriginal;
        const rel  = fuente.find(i => i.id === rid);
        const cfg2 = rel ? CONFIG[rel.tipo] : null;
        return rel ? `
        <div id="rel-tag-${rid}"
            style="display:flex;align-items:center;gap:0.5rem;padding:0.35rem 0.6rem;
            background:var(--surface);border:1px solid var(--border);border-radius:8px;font-size:0.8rem">
            ${cfg2 ? `<span style="color:${cfg2.color};font-size:0.7rem">${tipoPlaceholder(rel.tipo)}</span>` : ""}
            <span style="flex:1">${esc(rel.titulo)}</span>
            <button type="button" onclick="quitarRelacionado(${rid})"
                style="background:none;border:none;color:var(--muted);cursor:pointer;
                padding:0;font-size:0.75rem">✕</button>
        </div>` : "";
    }).join("");
    const relacionadosSection = `<div style="grid-column:1/-1">
        ${lbl("Items relacionados")}
        <div id="relacionados-lista" style="display:flex;flex-direction:column;gap:0.4rem;margin-bottom:0.5rem">
            ${relacionadosHTML}
        </div>
        <div style="position:relative">
            <input type="text" id="rel-buscar" placeholder="Buscar item para relacionar..."
                autocomplete="off"
                style="width:100%;background:var(--surface);border:1px solid var(--border);
                border-radius:8px;padding:0.55rem 0.8rem;color:var(--text);
                font-size:0.85rem;box-sizing:border-box"
                oninput="buscarParaRelacionar(this.value, ${id})">
            <div id="rel-resultados"
                style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;
                background:var(--surface);border:1px solid var(--border);border-radius:8px;
                z-index:99;max-height:200px;overflow-y:auto;box-shadow:0 8px 24px rgba(0,0,0,0.4)">
            </div>
        </div>
    </div>`;

    // ════════════════════════════════════════════
    // ENSAMBLAR EL FORMULARIO POR SECCIONES
    // ════════════════════════════════════════════
    document.getElementById("me-form-contenido").innerHTML = `

        ${sec("Información básica", "Título, estado y fecha")}
            <div id="input-titulo-outer-${id}" class="titulo-edicion-wrap" style="grid-column:1/-1;position:relative">
            <input type="text" id="input-titulo-${id}" value="${esc(item.titulo)}"
                placeholder="Título" style="width:100%;box-sizing:border-box;padding-right:${tipo === "juegos" ? "195" : "140"}px" class="input-titulo-edicion">
            <div class="titulo-edicion-botones" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);
                display:flex;align-items:center;gap:0.4rem">
                ${tipo === "juegos" ? `
                <button type="button" id="btn-igdb-manual-${id}"
                    onclick="apiBuscarIgdbManual('btn-igdb-manual-${id}', 'edit', ${id})"
                    title="Buscar en IGDB (títulos alternativos y datos extra)"
                    style="padding:0.3rem 0.5rem;border-radius:6px;border:1px solid #9146FF40;
                    background:#9146FF15;color:#9146FF;cursor:pointer;transition:all 0.15s;
                    display:flex;align-items:center;flex-shrink:0"
                    onmouseover="this.style.background='#9146FF30'" onmouseout="this.style.background='#9146FF15'">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-7 10 7-10 7-10-7z"/><path d="M2 9v6l10 7 10-7V9"/></svg>
                </button>` : ""}
                <button type="button" id="btn-api-edit-${id}"
                    onclick="apiEditBuscar(${id})"
                    style="padding:0.3rem 0.7rem;border-radius:6px;border:1px solid ${config.color}40;
                    background:${config.color}15;color:${config.color};font-family:'JetBrains Mono',monospace;
                    font-size:0.62rem;cursor:pointer;white-space:nowrap;transition:all 0.15s;
                    display:flex;align-items:center;gap:0.35rem;flex-shrink:0"
                    onmouseover="this.style.background='${config.color}30';this.style.borderColor='${config.color}80'"
                    onmouseout="this.style.background='${config.color}15';this.style.borderColor='${config.color}40'">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                        stroke-width="2.5" stroke-linecap="round"><circle cx="11" cy="11" r="7"/>
                        <path d="m21 21-4.35-4.35"/></svg>
                    Buscar en APIs
                </button>
            </div>
        </div>
        <div>
            ${lbl("Estado")}
            <select id="input-estado-${id}" style="width:100%">${estadoOpts}</select>
        </div>
        <div>
            ${lbl("Fecha agregada")}
            <input type="date" id="edit-fecha-${id}" value="${item.fecha ?? ""}">
        </div>
        <div>
            ${lbl("Valoración")}
            <select id="input-valoracion-${id}" style="width:100%">${valOpts}</select>
        </div>
        <div>
            ${lbl(`Veces ${_labelVecesTipo(item.tipo)}`)}
            <div class="number-wrap">
                <input type="number" id="input-veces-${id}" value="${item.vecesCompletado ?? 0}" min="0">
            </div>
        </div>
        ${logrosHTML}

        ${sec("Imagen", "Portada principal")}
        <div style="grid-column:1/-1">
            ${lbl("URL imagen principal")}
            <input type="url" id="input-imagen-${id}" value="${esc(item.imagen ?? "")}"
                placeholder="https://..." style="width:100%;box-sizing:border-box">
        </div>
        ${sec("Detalles de la obra", "Información pública del título")}
        <div>
            ${lbl(config.creadorLabel ?? "Creador")}
            <input type="text" id="input-creador-${id}" value="${esc(item.creador ?? "")}"
                placeholder="${config.creadorLabel ?? 'Creador'}">
        </div>
        ${config.usaEstudio ? `<div>
            ${lbl("Estudio")}
            <input type="text" id="input-estudio-${id}" value="${esc(item.estudio ?? "")}"
                placeholder="Estudio">
        </div>` : ""}
        <div>
            ${lbl("Año de lanzamiento")}
            <input type="number" id="input-anio-${id}" value="${item.anio ?? ""}"
                placeholder="Ej: 2023" min="1800" max="2100">
        </div>
        <div>
            ${lbl("Duración")}
            <input type="text" id="input-duracion-${id}" value="${esc(item.duracion ?? "")}"
                placeholder="Ej: 2h 15min, 24 eps">
        </div>
        ${estadoSerieHTML}
        ${plataformasHTML}
        ${generosHTML}

        ${config.usaEpisodios || config.usaTomos || config.usaCapitulos || config.usaPaginas
            ? sec("Progreso", "Temporadas, tomos y avance actual") : ""}
        ${temporadasHTML}
        ${tomosHTML}
        ${capitulosHTML}
        ${paginasHTML}

        ${config.usaDlcs ? sec("DLCs / Ediciones", "Contenido descargable y ediciones especiales") : ""}
        ${dlcsHTML}

        ${sec("Colección y saga", "Agrupa este título con otros relacionados")}
        <div>
            ${lbl("Saga / Franquicia")}
            <input type="text" id="input-saga-${id}" value="${esc(item.saga ?? "")}"
                placeholder="Ej: Marvel, Dark Souls...">
        </div>
         ${(!config.usaEpisodios && !config.usaTomos) ? `
        <div style="grid-column:1/-1">
            ${lbl("Línea de tiempo de la saga")}
            <div style="display:flex;gap:0.5rem">
                <div style="flex:1">
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.25rem">Publicación (inicio-fin)</div>
                    <div style="display:flex;gap:0.3rem">
                        <input type="number" id="input-pub-inicio-${id}" value="${item.pubInicio ?? ""}" placeholder="Inicio" step="0.1">
                        <input type="number" id="input-pub-fin-${id}" value="${item.pubFin ?? ""}" placeholder="Fin" step="0.1">
                    </div>
                </div>
                <div style="flex:1">
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.25rem">Cronológico (inicio-fin)</div>
                    <div style="display:flex;gap:0.3rem">
                        <input type="number" id="input-crono-inicio-${id}" value="${item.cronoInicio ?? ""}" placeholder="Inicio" step="0.1">
                        <input type="number" id="input-crono-fin-${id}" value="${item.cronoFin ?? ""}" placeholder="Fin" step="0.1">
                    </div>
                </div>
            </div>
        </div>` : ""}
        ${titulosAltHTML}
        ${relacionadosSection}

        ${sec("Links", "Dónde verlo, comprarlo o leerlo")}
        ${linksHTML}

        <div style="display:flex;gap:0.75rem;margin-top:1.25rem;grid-column:1/-1">
            <button onclick="guardarEdicionCompleta(${id});meVolverDesdeEdicion(${id})"
                style="flex:1;padding:0.75rem;background:${config.color};color:#000;border:none;
                border-radius:10px;font-family:'DM Sans',sans-serif;font-weight:700;font-size:0.9rem;
                cursor:pointer;transition:opacity 0.15s;letter-spacing:0.03em"
                onmouseover="this.style.opacity='0.85'" onmouseout="this.style.opacity='1'">
                Guardar cambios
            </button>
            <button type="button" onclick="meVolverDesdeEdicion(${id})"
                style="flex:1;padding:0.75rem;background:transparent;color:var(--muted);
                border:1px solid var(--border);border-radius:10px;font-family:'DM Sans',sans-serif;
                font-size:0.9rem;cursor:pointer;transition:all 0.15s"
                onmouseover="this.style.borderColor='var(--border2)';this.style.color='var(--text)'"
                onmouseout="this.style.borderColor='var(--border)';this.style.color='var(--muted)'">
                Volver
            </button>
        </div>`;

    setTimeout(() => { initDatePickers(); wrapNumberInputs(); }, 0);
}

// ── Guardar todos los campos del formulario de edición ────
// Actualiza dataOriginal + meItemActual en memoria al instante,
// luego envía a la BD en segundo plano y parchea la card.
function guardarEdicionCompleta(id) {
    const actualizado = {
        id,
        titulo:     document.getElementById(`input-titulo-${id}`).value.trim(),
        estado:     document.getElementById(`input-estado-${id}`).value,
        fecha:      document.getElementById(`edit-fecha-${id}`).value,
        imagen:     document.getElementById(`input-imagen-${id}`).value.trim() || null,
        valoracion:      parseInt(document.getElementById(`input-valoracion-${id}`).value),
        vecesCompletado: parseInt(document.getElementById(`input-veces-${id}`)?.value) || 0,
        creador:    document.getElementById(`input-creador-${id}`)?.value.trim() || null,
        estudio:    document.getElementById(`input-estudio-${id}`)?.value.trim() || null,
        anio:       parseInt(document.getElementById(`input-anio-${id}`)?.value) || null,
        duracion:   document.getElementById(`input-duracion-${id}`)?.value.trim() || null,
        generos:    leerGenerosSeleccionados(),
        saga:             document.getElementById(`input-saga-${id}`)?.value.trim() || null,
        links:       leerLinksDelForm('edit'),
        titulos_alt: leerTitulosAlt('edit'),
        imagenes:    (() => {
            const ts = leerTemporadasDelForm('edit');
            if (ts?.length) return ts.map(t => t.imagen || null);
            const tm = leerTomosDeLForm('edit');
            if (tm?.length) return tm.map(t => t.imagen || null);
            return null;
        })()
    };

    if (config.usaPlataforma) {
        actualizado.plataforma = leerPlataformasChips(id);
    }
    if (!config.usaEpisodios && !config.usaTomos) {
        const pI = parseFloat(document.getElementById(`input-pub-inicio-${id}`)?.value);
        const pF = parseFloat(document.getElementById(`input-pub-fin-${id}`)?.value);
        const cI = parseFloat(document.getElementById(`input-crono-inicio-${id}`)?.value);
        const cF = parseFloat(document.getElementById(`input-crono-fin-${id}`)?.value);
        actualizado.pubInicio   = isNaN(pI) ? null : pI;
        actualizado.pubFin      = isNaN(pF) ? null : pF;
        actualizado.cronoInicio = isNaN(cI) ? null : cI;
        actualizado.cronoFin    = isNaN(cF) ? null : cF;
    }
    if (config.usalogros)
        actualizado.logros = document.getElementById(`input-logros-${id}`)?.value ?? 'No tiene logros';
    if (config.usaEpisodios) {
    actualizado.temporadas = leerTemporadasDelForm('edit');
    actualizado.progreso   = {
        temporada: parseInt(document.getElementById(`input-temporada-actual-${id}`)?.value) || 1,
        capitulo:  parseInt(document.getElementById(`input-capitulo-actual-ep-${id}`)?.value) || 0
    };
}
    if (config.usaTomos) actualizado.tomos = leerTomosDeLForm('edit');
    if (config.usaEstadoSerie)
        actualizado.estadoSerie = document.getElementById(`estadoSerie-${id}`)?.value || null;
    if (config.usaCapitulos) {
        actualizado.capitulosTotales = parseInt(document.getElementById(`capitulosTotales-${id}`)?.value) || null;
        actualizado.capituloActual   = parseInt(document.getElementById(`capituloActual-${id}`)?.value)   || 0;
    }
    if (config.usaPaginas) {
        actualizado.paginasTotales = parseInt(document.getElementById(`paginasTotales-${id}`)?.value) || null;
        actualizado.paginaActual   = parseInt(document.getElementById(`paginaActual-${id}`)?.value)   || 0;
    }

    // Actualizar en memoria inmediatamente (sin esperar el fetch)
    if (config.usaDlcs) actualizado.dlcs = leerDlcsDelForm();

    if (config.usaTomos) {
    actualizado.tomos         = leerTomosDeLForm();
    actualizado.progresoManga = {
        capituloActual: parseInt(document.getElementById(`input-cap-manga-${id}`)?.value) || 0
    };
    }

    const listaRel = document.getElementById("relacionados-lista");
    let nuevosRelIds = [];
    if (listaRel) {
        nuevosRelIds = [...listaRel.querySelectorAll("[id^='rel-tag-']")]
            .map(el => parseInt(el.id.replace("rel-tag-", "")))
            .filter(Boolean);
        actualizado.relacionados = nuevosRelIds.length ? nuevosRelIds : null;
    }

    const idx = dataOriginal.findIndex(i => i.id === id);
    if (idx !== -1) dataOriginal[idx] = { ...dataOriginal[idx], ...actualizado };
    meItemActual = dataOriginal[idx];

    actualizarItemSilencioso(actualizado);

    // ── Sincronización bidireccional de relacionados ──────
    // Para cada item relacionado, asegurarse de que también tenga este id en sus relacionados.
    // También quitar este id de items que ya NO están en la nueva lista.
    const fuente = (typeof todosLosItemsGlobal !== "undefined" && todosLosItemsGlobal.length)
        ? todosLosItemsGlobal : dataOriginal;

    // Items que antes tenían relación con este pero ahora fueron quitados
    fuente.forEach(otroItem => {
        if (otroItem.id === id) return;
        const otrosRels = Array.isArray(otroItem.relacionados) ? otroItem.relacionados : [];
        const meTeníaAntes = otrosRels.includes(id);
        const metieneAhora = nuevosRelIds.includes(otroItem.id);

        if (metieneAhora && !otrosRels.includes(id)) {
            // Añadir este id a los relacionados del otro
            const nuevoRels = [...otrosRels, id];
            otroItem.relacionados = nuevoRels;
            sincronizarRelacionadosRemoto(otroItem.id, nuevoRels);
        } else if (!metieneAhora && meTeníaAntes) {
            // Quitar este id de los relacionados del otro
            const nuevoRels = otrosRels.filter(r => r !== id);
            otroItem.relacionados = nuevoRels.length ? nuevoRels : null;
            sincronizarRelacionadosRemoto(otroItem.id, nuevoRels.length ? nuevoRels : null);
        }
    });
    parchearCard(id);
    if (meItemActual?.id === id && document.getElementById("me-tab-contenido")) {
    meItemActual = dataOriginal.find(i => i.id === id);
    meItemIdRenderizado = null; // forzar rerenderizado completo
    abrirModalExpandido(id);
}
}

// ── Parchear la card del grid sin recargar la lista ───────
// Actualiza título, estado, plataforma, logros, badge de valoración
// e imagen directamente en el DOM.
function parchearCard(id) {
    const item = dataOriginal.find(i => i.id === id);
    const card = document.getElementById(`card-${id}`) || document.getElementById(`dash-card-${id}`);
    if (!item || !card) return;

    const valColor = valoracionColor(item.valoracion);
    const valLabel = valoracionLabel(item.valoracion);

    // Título
    const titleEl = card.querySelector(".card-title");
    if (titleEl) titleEl.textContent = item.titulo;

    // Estado + plataforma + logros en un solo innerHTML
    const metaEl = card.querySelector(".card-meta");
    const color = config.color ?? "#888";
if (metaEl) metaEl.innerHTML = `
    <div class="card-bloque">
        <div class="card-bloque-label">Estado</div>
        <span class="card-tag tag-estado">${esc(item.estado)}</span>
    </div>
    ${item.estadoSerie && item.estadoSerie !== "null" && config.usaEstadoSerie ? `
    <div class="card-bloque">
        <div class="card-bloque-label">Estado de la serie</div>
        <span class="card-tag tag-estado-serie">${esc(item.estadoSerie)}</span>
    </div>` : ""}
    ${config.usalogros ? (() => {
        const lv = window._dashDatosUsuario?.[item.id]?.logros !== undefined
            ? window._dashDatosUsuario[item.id].logros
            : item.logros;
        return lv ? `
    <div class="card-bloque">
        <div class="card-bloque-label">Logros</div>
        <span class="card-tag ${claseLogros(lv)}">${lv === "Todos completados" ? "" : ""}${lv}</span>
    </div>` : "";
    })() : ""}`;

    // Badge de valoración
    const badge = card.querySelector(".card-rating-badge");
    if (item.valoracion > 0) {
        if (badge) {
            badge.textContent    = valLabel;
            badge.style.background = `${valColor}25`;
            badge.style.color    = valColor;
        } else {
            const nb = document.createElement("div");
            nb.className = "card-rating-badge";
            nb.textContent = valLabel;
            nb.style.cssText = `background:${valColor}25;color:${valColor}`;
            card.querySelector(".card-poster")?.appendChild(nb);
        }
    } else if (badge) {
        badge.remove();
    }

     // Imagen del póster — usar imagen de temporada/tomo actual si existe
    const posterEl = card.querySelector(".card-poster");
    if (posterEl) {
        // Calcular índice de sección actual
        let _secIdxCard = 0;
        if (config.usaEpisodios && item.progreso?.temporada) {
            _secIdxCard = item.progreso.temporada - 1;
        } else if (config.usaTomos && item.tomos?.length && item.progresoManga?.capituloActual) {
            const _cap = item.progresoManga.capituloActual;
            const _ti  = item.tomos.findIndex(t => _cap >= t.capituloInicio && _cap <= t.capituloFin);
            _secIdxCard = _ti >= 0 ? _ti : 0;
        }
        const _imgs    = Array.isArray(item.imagenes) ? item.imagenes : [];
        const _imgCard = _imgs[_secIdxCard] || item.imagen || null;

        const img = posterEl.querySelector("img");
        if (_imgCard) {
            if (img) { img.src = _imgCard; }
            else {
                posterEl.querySelector(".card-poster-placeholder")?.remove();
                const ni = document.createElement("img");
                ni.src = _imgCard; ni.alt = item.titulo; ni.loading = "lazy";
                ni.onerror = function() { this.style.display = "none"; };
                posterEl.prepend(ni);
            }
        } else {
            img?.remove();
            if (!posterEl.querySelector(".card-poster-placeholder")) {
                const ph = document.createElement("span");
                ph.className = "card-poster-placeholder";
                ph.innerHTML = tipoPlaceholder(tipo);
                posterEl.prepend(ph);
            }
        }
    }

     // Progreso — si la estructura de progreso cambió (ej: se añadieron temporadas
    // o tomos a un item que antes no los tenía), la card no tiene en el DOM los
    // elementos que se esperan parchear. En ese caso regeneramos la card entera
    // en vez de intentar parchear piezas que nunca se renderizaron.
    // Las cards del dashboard no tienen bloque de progreso: aquí termina el parcheo
    if (card.id.startsWith("dash-card-")) return;

    const necesitaProgreso =
        (config.usaEpisodios && item.temporadas?.length) ||
        (config.usaCapitulos && item.capitulosTotales)   ||
        (config.usaPaginas   && item.paginasTotales)     ||
        (config.usaTomos     && item.tomos?.length);
    const tieneBloqueProgreso = !!card.querySelector(".progress-wrap");

    if (necesitaProgreso && !tieneBloqueProgreso) {
        const idx = dataOriginal.findIndex(i => i.id === id);
        card.outerHTML = renderCard(item, idx >= 0 ? idx : 0);
        return;
    }

    if (config.usaEpisodios && item.temporadas?.length) parchearProgresoEpisodio(id);
    if (config.usaCapitulos && item.capitulosTotales)   parchearProgresoCapitulo(id);
    if (config.usaPaginas   && item.paginasTotales)     parchearProgresoPagina(id);
    if (config.usaTomos     && item.tomos?.length)      parchearProgresoManga(id);
}

// ── Parchear solo el estado en la card ───────────────────
// Se usa cuando se cambia el estado desde el modal expandido.
function parchearCardEstado(id) {
    const color = CONFIG[tipo]?.color ?? "#888";
    const item = dataOriginal.find(i => i.id === id);
    const card = document.getElementById(`card-${id}`);
    if (!item || !card) return;

    const metaEl = card.querySelector(".card-meta");
    if (metaEl) metaEl.innerHTML = `
    <div class="card-bloque">
        <div class="card-bloque-label">Estado</div>
        <span class="card-tag tag-estado">${esc(item.estado)}</span>
    </div>
    ${item.estadoSerie && item.estadoSerie !== "null" && config.usaEstadoSerie ? `
    <div class="card-bloque">
        <div class="card-bloque-label">Estado de la serie</div>
        <span class="card-tag tag-estado-serie">${esc(item.estadoSerie)}</span>
    </div>` : ""}
    ${config.usalogros && item.logros ? `
    <div class="card-bloque">
        <div class="card-bloque-label">Logros</div>
        <span class="card-tag ${claseLogros(item.logros)}">${item.logros === "Todos completados" ? "" : ""}${item.logros}</span>
    </div>` : ""}`;
}

// ── Abrir modal de confirmación para borrar ───────────────
function eliminarItem(id) {
    idAEliminar = id;
    document.getElementById("modalConfirmacion").classList.remove("oculto");
}

// ── Input number con botones +/− ──────────────────────────
// Envuelve cada input[type=number] con un contenedor que tiene
// botones − y + a los lados. Se llama desde crearFormulario y
// activarEdicionEnModal.
function wrapNumberInputs() {
    document.querySelectorAll("input[type='number']:not(.num-init)").forEach(input => {
        input.classList.add("num-init");

        const wrap = document.createElement("div");
        wrap.className = "num-wrap";

        const btnMenos = document.createElement("button");
        btnMenos.type = "button";
        btnMenos.className = "num-btn";
        btnMenos.textContent = "−";
        btnMenos.addEventListener("click", () => {
            const min = input.min !== "" ? parseInt(input.min) : 0;
            const val = parseInt(input.value) || 0;
            input.value = Math.max(min, val - 1);
        });

        const btnMas = document.createElement("button");
        btnMas.type = "button";
        btnMas.className = "num-btn";
        btnMas.textContent = "+";
        btnMas.addEventListener("click", () => {
            const max = input.max !== "" ? parseInt(input.max) : Infinity;
            const val = parseInt(input.value) || 0;
            input.value = Math.min(max, val + 1);
        });

        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(btnMenos);
        wrap.appendChild(input);
        wrap.appendChild(btnMas);
    });
}

// Wrapper legacy — solo envuelve en .number-wrap sin botones
function wrapNumbers() {
    document.querySelectorAll('.form-grid input[type="number"], #me-form-contenido input[type="number"]').forEach(input => {
        if (input.closest(".number-wrap")) return;
        const wrap = document.createElement("div");
        wrap.className = "number-wrap";
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);
    });
}

let dlcContador = 0;

function agregarFilaDlc() {
    const cfg = (typeof formModalTipoActual !== "undefined" && formModalTipoActual)
        ? CONFIG[formModalTipoActual]
        : config;

    const container = document.getElementById("dlcs-container");
    const i = dlcContador++;
    const div = document.createElement("div");
    div.id = `dlc-row-${i}`;
    div.style.cssText = "display:flex;flex-direction:column;gap:0.4rem;grid-column:1/-1;margin-top:0.4rem;padding:0.5rem;background:var(--surface2);border:1px solid var(--border);border-radius:8px";
        const colorBtn = (typeof formModalTipoActual !== "undefined" && formModalTipoActual)
        ? CONFIG[formModalTipoActual]?.color
        : config?.color;
    const c = colorBtn ?? "#7c5cfc";

        div.innerHTML = `
        <div style="display:flex;gap:0.5rem;align-items:center;position:relative">
            <input type="text" id="dlc-nombre-${i}" placeholder="Nombre del DLC" style="flex:1;min-width:0">
            <button type="button" id="btn-api-dlc-${i}" onclick="apiBuscarDlcs(${i})"
                style="padding:0.3rem 0.6rem;border-radius:6px;border:1px solid ${c}40;
                background:${c}15;color:${c};font-family:'JetBrains Mono',monospace;
                font-size:0.6rem;cursor:pointer;white-space:nowrap;flex-shrink:0;
                display:flex;align-items:center;gap:0.3rem;transition:all 0.15s"
                onmouseover="this.style.background='${c}30'" onmouseout="this.style.background='${c}15'">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>
                Buscar
            </button>
            <button type="button" id="btn-igdb-dlc-${i}" onclick="apiBuscarDlcsIgdb(${i})"
                title="Buscar en IGDB por categoría (DLC, expansión, actualización)"
                style="padding:0.3rem 0.5rem;border-radius:6px;border:1px solid #9146FF40;
                background:#9146FF15;color:#9146FF;cursor:pointer;flex-shrink:0;
                display:flex;align-items:center;transition:all 0.15s"
                onmouseover="this.style.background='#9146FF30'" onmouseout="this.style.background='#9146FF15'">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-7 10 7-10 7-10-7z"/><path d="M2 9v6l10 7 10-7V9"/></svg>
            </button>
            <div id="api-dlc-dropdown-${i}"
                style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;
                background:#141720;border:1px solid rgba(255,255,255,0.12);border-radius:10px;
                z-index:9999;max-height:220px;overflow-y:auto;box-shadow:0 8px 32px rgba(0,0,0,0.6)"></div>
        </div>
        <div style="display:flex;gap:0.5rem;align-items:center">
            <select id="dlc-tipo-${i}">
                ${cfg.tiposDlc.map(t => `<option>${t}</option>`).join("")}
            </select>
            <select id="dlc-estado-${i}">
                ${cfg.estadosDlc.map(e => `<option>${e}</option>`).join("")}
            </select>
            <select id="dlc-logros-${i}">
                ${cfg.opcionesLogros.map(o => `<option>${o}</option>`).join("")}
            </select>
        </div>
        <div style="display:flex;gap:0.5rem;align-items:center">
            <input type="url" id="dlc-imagen-${i}" placeholder="URL portada vertical (opcional)" style="flex:2;font-size:0.8rem">
            <input type="number" id="dlc-anio-${i}" placeholder="Año" style="flex:1;font-size:0.8rem" class="dlc-anio-input num-init">
        </div>`;
    const cab = document.createElement("div");
    cab.style.cssText = "display:flex;justify-content:flex-end";
    cab.innerHTML = `<button type="button" onclick="eliminarFilaDlc(${i})" title="Quitar"
        style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);
        border-radius:6px;padding:0.15rem 0.6rem;cursor:pointer;font-size:0.75rem">✕</button>`;
    div.prepend(cab);
    container.appendChild(div);
}

function eliminarFilaDlc(i) {
    document.getElementById(`dlc-row-${i}`)?.remove();
}

function leerDlcsDelForm() {
    const container = document.getElementById("dlcs-container");
    if (!container) return null;
    const dlcs = [];
    container.querySelectorAll("[id^='dlc-nombre-']").forEach(input => {
        const i = input.id.split("-").pop();
        const nombre = input.value.trim();
        if (!nombre) return; // ignorar filas vacías
        const anioVal = parseInt(document.getElementById(`dlc-anio-${i}`)?.value);
        dlcs.push({
            nombre,
            tipo:   document.getElementById(`dlc-tipo-${i}`)?.value,
            estado: document.getElementById(`dlc-estado-${i}`)?.value,
            logros: document.getElementById(`dlc-logros-${i}`)?.value,
            imagen: document.getElementById(`dlc-imagen-${i}`)?.value.trim() || null,
            anio:   isNaN(anioVal) ? null : anioVal
        });
    });
    return dlcs.length ? dlcs : null;
}

let tomoContador = 0;

function agregarFilaTomo(modo) {
    const container = document.getElementById(
        modo === "edit"   ? "tomos-container" :
        modo === "inline" ? "tomos-container-inline" :
                            "tomos-container-new"
    );
    if (!container) return;

    const _cfg = (typeof formModalTipoActual !== "undefined" && formModalTipoActual)
        ? CONFIG[formModalTipoActual]
        : (typeof config !== "undefined" ? config : {});
    const tomoLabel  = _cfg.tomoLabel     ? "Vol." : "Tomo";
    const tomoNombre = _cfg.tomoLabel     ? "Volumen" : "Tomo";
    const capLabel   = _cfg.capituloLabel ?? "Cap.";

    const tipoActual = (typeof formModalTipoActual !== "undefined" && formModalTipoActual)
        ? formModalTipoActual
        : (typeof tipo !== "undefined" ? tipo : null);
    const color  = CONFIG[tipoActual]?.color ?? "#888";

    const i      = tomoContador++;
    const numero = i + 1;
    const div    = document.createElement("div");
    div.id       = `tomo-row-${i}`;
    div.style.cssText = `background:var(--surface2);border:1px solid var(--border);
        border-radius:10px;padding:0.65rem 0.75rem;margin-top:0.5rem;
        display:flex;flex-direction:column;gap:0.5rem`;

    div.innerHTML = `
        <!-- Fila 1: label + eliminar -->
        <div style="display:flex;align-items:center;gap:0.5rem">
            <span style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;
                color:${color};font-weight:600">${tomoLabel} ${numero}</span>
            <div style="flex:1"></div>
            <button type="button" onclick="eliminarFilaTomo(${i})"
                style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);
                border-radius:6px;padding:0.25rem 0.5rem;cursor:pointer;font-size:0.8rem">✕</button>
        </div>

        <!-- Fila 2: nombre + buscar API -->
        <div style="display:flex;gap:0.5rem;align-items:center;position:relative">
            <input type="text" id="tomo-nombre-${i}"
                placeholder="Nombre del ${tomoNombre.toLowerCase()} (opcional)"
                style="flex:1;font-size:0.8rem">
                        ${tipoActual !== "mangas" ? `
            <button type="button" id="btn-api-tomo-${i}"
                onclick="apiBuscarTomo(${i}, '${tipoActual}', '${modo}')"
                style="padding:0.3rem 0.65rem;border-radius:6px;border:1px solid ${color}40;
                background:${color}15;color:${color};font-family:'JetBrains Mono',monospace;
                font-size:0.6rem;cursor:pointer;white-space:nowrap;flex-shrink:0;
                display:flex;align-items:center;gap:0.3rem;transition:all 0.15s"
                onmouseover="this.style.background='${color}30'"
                onmouseout="this.style.background='${color}15'">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2.5" stroke-linecap="round">
                    <circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>
                Buscar
            </button>` : ""}
                        ${tipoActual === "mangas" ? `
            <button type="button" id="btn-mdx-tomo-${i}"
                onclick="mdxBuscarPortadaTomo(${i})"
                title="Buscar portada real del volumen en MangaDex"
                style="padding:0.3rem 0.55rem;border-radius:6px;border:1px solid #e91e6340;
                background:#e91e6315;color:#e91e63;cursor:pointer;
                flex-shrink:0;transition:all 0.15s;display:flex;align-items:center"
                onmouseover="this.style.background='#e91e6330'"
                onmouseout="this.style.background='#e91e6315'">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            </button>` : ""}
            ${tipoActual === "comics" ? `
            <button type="button" id="btn-cv-tomo-${i}"
                onclick="cvBuscarPortadaTomo(${i})"
                title="Buscar portada real de issue en Comic Vine"
                style="padding:0.3rem 0.55rem;border-radius:6px;border:1px solid #ff6b3540;
                background:#ff6b3515;color:#ff6b35;cursor:pointer;
                flex-shrink:0;transition:all 0.15s;display:flex;align-items:center"
                onmouseover="this.style.background='#ff6b3530'"
                onmouseout="this.style.background='#ff6b3515'">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            </button>` : ""}
            <div id="api-tomo-dropdown-${i}"
                style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;
                background:#141720;border:1px solid rgba(255,255,255,0.12);border-radius:10px;
                z-index:9999;max-height:260px;overflow-y:auto;
                box-shadow:0 8px 32px rgba(0,0,0,0.6)"></div>
        </div>

        <!-- Fila 3: capítulos + imagen -->
        <div style="display:flex;gap:0.5rem;align-items:center">
            <div style="flex:1">
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                    color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                    margin-bottom:0.25rem">${capLabel} inicio</div>
                <input type="number" id="tomo-inicio-${i}"
                    placeholder="Cap. inicio" min="1" style="width:100%">
            </div>
            <div style="flex:1">
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                    color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                    margin-bottom:0.25rem">${capLabel} fin</div>
                <input type="number" id="tomo-fin-${i}"
                    placeholder="Cap. fin" min="1" style="width:100%">
            </div>
            <div style="flex:2">
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                    color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                    margin-bottom:0.25rem">Imagen de portada</div>
                <input type="url" id="tomo-imagen-${i}"
                    placeholder="URL imagen (opcional)"
                    style="width:100%;font-size:0.8rem">
            </div>
        </div>

        <!-- Fila 4: línea de tiempo -->
        <div style="display:flex;gap:0.5rem;align-items:center">
            <div style="flex:1">
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                    color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                    margin-bottom:0.25rem">Año</div>
                <input type="number" id="tomo-anio-${i}" placeholder="Año" style="width:100%">
            </div>
            <div style="flex:2">
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                    color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                    margin-bottom:0.25rem">Línea publicación</div>
                <div style="display:flex;gap:0.3rem">
                    <input type="number" id="tomo-pub-inicio-${i}" placeholder="Inicio" step="0.1" style="width:100%">
                    <input type="number" id="tomo-pub-fin-${i}" placeholder="Fin" step="0.1" style="width:100%">
                </div>
            </div>
            <div style="flex:2">
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                    color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                    margin-bottom:0.25rem">Línea cronológica</div>
                <div style="display:flex;gap:0.3rem">
                    <input type="number" id="tomo-crono-inicio-${i}" placeholder="Inicio" step="0.1" style="width:100%">
                    <input type="number" id="tomo-crono-fin-${i}" placeholder="Fin" step="0.1" style="width:100%">
                </div>
            </div>
        </div>`;

    container.appendChild(div);
}

function eliminarFilaTomo(i) {
    document.getElementById(`tomo-row-${i}`)?.remove();
}

function _agregarFilaImagenParaTomo(idx, tomoNombre, modo) {
    const contId = modo === "edit"   ? "imagenes-container-edit"
                 : modo === "inline" ? "imagenes-container-inline"
                 :                    "imagenes-container-new";
    const cont = document.getElementById(contId);
    if (!cont) return;

    const label  = `${tomoNombre} ${idx + 1}`;
    if (typeof imagenContador === "undefined") window.imagenContador = 0;
    const imgIdx = imagenContador++;

    const fila = document.createElement("div");
    fila.id = `imagen-row-tomo-${idx}`;
    fila.style.cssText = "display:flex;gap:0.5rem;align-items:center;margin-top:0.4rem;grid-column:1/-1";
    fila.innerHTML = `
        <span style="font-family:'JetBrains Mono',monospace;font-size:0.62rem;
            color:var(--muted);white-space:nowrap;min-width:90px">${label}</span>
        <input type="url" id="imagen-url-${imgIdx}" placeholder="URL imagen para ${label}..."
            style="flex:1;font-size:0.8rem">`;
    cont.appendChild(fila);
}

function _eliminarFilaImagenTomo(idx) {
    document.getElementById(`imagen-row-tomo-${idx}`)?.remove();
}

function leerTomosDeLForm(modo) {
    const containerId = modo === "new"    ? "tomos-container-new"
                      : modo === "inline" ? "tomos-container-inline"
                      : modo === "edit"   ? "tomos-container"
                      : null;
    const container = containerId
        ? document.getElementById(containerId)
        : document.getElementById("tomos-container")
       ?? document.getElementById("tomos-container-inline")
       ?? document.getElementById("tomos-container-new");
    if (!container) return [];
    const tomos = [];
    container.querySelectorAll("[id^='tomo-inicio-']").forEach(input => {
        const i      = input.id.split("-").pop();
        const inicio = parseInt(input.value);
        const fin    = parseInt(document.getElementById(`tomo-fin-${i}`)?.value);
        if (isNaN(inicio) || isNaN(fin)) return; // ignorar filas incompletas
        const imagen  = document.getElementById(`tomo-imagen-${i}`)?.value.trim() || null;
        const anioVal = parseInt(document.getElementById(`tomo-anio-${i}`)?.value);
        const pubIni  = parseFloat(document.getElementById(`tomo-pub-inicio-${i}`)?.value);
        const pubFin  = parseFloat(document.getElementById(`tomo-pub-fin-${i}`)?.value);
        const croIni  = parseFloat(document.getElementById(`tomo-crono-inicio-${i}`)?.value);
        const croFin  = parseFloat(document.getElementById(`tomo-crono-fin-${i}`)?.value);
        tomos.push({
            numero:         tomos.length + 1,
            capituloInicio: inicio,
            capituloFin:    fin,
            imagen,
            anio:        isNaN(anioVal) ? null : anioVal,
            pubInicio:   isNaN(pubIni)  ? null : pubIni,
            pubFin:      isNaN(pubFin)  ? null : pubFin,
            cronoInicio: isNaN(croIni)  ? null : croIni,
            cronoFin:    isNaN(croFin)  ? null : croFin
        });
    });
    return tomos.length ? tomos : null;
}

let temporadaContador = 0;

function agregarFilaTemporada(modo) {
    const container = document.getElementById(
        modo === "edit"   ? "temporadas-container" :
        modo === "inline" ? "temporadas-container-inline" :
                            "temporadas-container-new"
    );
    if (!container) return;

    // Detectar tipo actual para la API
    const tipoActual = (typeof formModalTipoActual !== "undefined" && formModalTipoActual)
        ? formModalTipoActual
        : (typeof tipo !== "undefined" ? tipo : null);

    const color = CONFIG[tipoActual]?.color ?? "#888";
    const i     = temporadaContador++;
    const div   = document.createElement("div");
    div.id      = `temporada-row-${i}`;
    div.style.cssText = `background:var(--surface2);border:1px solid var(--border);
        border-radius:10px;padding:0.65rem 0.75rem;margin-top:0.5rem;
        display:flex;flex-direction:column;gap:0.5rem`;

    div.innerHTML = `
        <!-- Fila 1: tipo + número + parte + botón eliminar -->
        <div style="display:flex;align-items:center;gap:0.5rem">
            <select id="temp-tipo-${i}" style="flex-shrink:0;width:110px;font-size:0.8rem"
                onchange="_actualizarLabelImagenTemporada(${i}, this.value)">
                <option value="normal">Temporada</option>
                <option value="ova">OVA</option>
                <option value="especial">Especial</option>
                <option value="pelicula">Película</option>
                <option value="ona">ONA</option>
            </select>
            <span style="font-family:'JetBrains Mono',monospace;font-size:0.62rem;
                color:var(--muted);white-space:nowrap">Nº ${i + 1}</span>
            <input type="number" id="temp-parte-${i}" placeholder="Parte" min="2"
                title="Rellena solo si es la 2ª parte (o posterior) de esta misma temporada"
                style="width:64px;min-width:64px;max-width:64px;flex:0 0 64px;font-size:0.75rem"
                class="temp-parte-input">
            <div style="flex:1"></div>
            <button type="button"
                onclick="eliminarFilaTemporada(${i});_eliminarFilaImagenTemporada(${i})"
                style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);
                border-radius:6px;padding:0.25rem 0.5rem;cursor:pointer;font-size:0.8rem">✕</button>
        </div>

        <!-- Fila 2: nombre de la temporada + buscar API -->
        <div style="display:flex;gap:0.5rem;align-items:center;position:relative">
            <input type="text" id="temp-nombre-${i}"
                placeholder="Nombre de la temporada (opcional)"
                style="flex:1;font-size:0.8rem">
                        ${tipoActual !== "series" ? `
            <button type="button" id="btn-api-temp-${i}"
                onclick="apiBuscarTemporada(${i}, '${tipoActual}', '${modo}')"
                style="padding:0.3rem 0.65rem;border-radius:6px;border:1px solid ${color}40;
                background:${color}15;color:${color};font-family:'JetBrains Mono',monospace;
                font-size:0.6rem;cursor:pointer;white-space:nowrap;flex-shrink:0;
                display:flex;align-items:center;gap:0.3rem;transition:all 0.15s"
                onmouseover="this.style.background='${color}30'"
                onmouseout="this.style.background='${color}15'">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2.5" stroke-linecap="round">
                    <circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>
                Buscar
            </button>` : ""}
            ${tipoActual === "series" ? `
            <button type="button" id="btn-tmdb-temp-${i}"
                onclick="apiBuscarTemporadaSerie(${i})"
                title="Buscar portada real de la temporada en TMDB"
                style="padding:0.3rem 0.55rem;border-radius:6px;border:1px solid #00c03040;
                background:#00c03015;color:#00c030;cursor:pointer;
                flex-shrink:0;transition:all 0.15s;display:flex;align-items:center"
                onmouseover="this.style.background='#00c03030'"
                onmouseout="this.style.background='#00c03015'">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            </button>` : ""}
            <div id="api-temp-dropdown-${i}"
                style="display:none;position:absolute;top:calc(100% + 4px);left:0;right:0;
                background:#141720;border:1px solid rgba(255,255,255,0.12);border-radius:10px;
                z-index:9999;max-height:260px;overflow-y:auto;
                box-shadow:0 8px 32px rgba(0,0,0,0.6)"></div>
        </div>

        <!-- Fila 3: episodios + imagen -->
        <div style="display:flex;gap:0.5rem;align-items:center">
            <div style="flex:1">
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                    color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                    margin-bottom:0.25rem">Episodios</div>
                <input type="number" id="temp-caps-${i}"
                    placeholder="Nº episodios" min="1" style="width:100%">
            </div>
            <div style="flex:2">
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                    color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                    margin-bottom:0.25rem">Imagen de portada</div>
                <input type="url" id="temp-imagen-${i}"
                    placeholder="URL imagen (opcional)"
                    style="width:100%;font-size:0.8rem">
            </div>
        </div>

        <!-- Fila 4: línea de tiempo -->
        <div style="display:flex;gap:0.5rem;align-items:center">
            <div style="flex:1">
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                    color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                    margin-bottom:0.25rem">Año</div>
                <input type="number" id="temp-anio-${i}" placeholder="Año" style="width:100%">
            </div>
            <div style="flex:2">
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                    color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                    margin-bottom:0.25rem">Línea publicación</div>
                <div style="display:flex;gap:0.3rem">
                    <input type="number" id="temp-pub-inicio-${i}" placeholder="Inicio" step="0.1" style="width:100%">
                    <input type="number" id="temp-pub-fin-${i}" placeholder="Fin" step="0.1" style="width:100%">
                </div>
            </div>
            <div style="flex:2">
                <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;
                    color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;
                    margin-bottom:0.25rem">Línea cronológica</div>
                <div style="display:flex;gap:0.3rem">
                    <input type="number" id="temp-crono-inicio-${i}" placeholder="Inicio" step="0.1" style="width:100%">
                    <input type="number" id="temp-crono-fin-${i}" placeholder="Fin" step="0.1" style="width:100%">
                </div>
            </div>
        </div>`;

    container.appendChild(div);
}

function eliminarFilaTemporada(i) {
    document.getElementById(`temporada-row-${i}`)?.remove();
}

function _agregarFilaImagenParaTemporada(idx, tipo, modo) {
    // Determinar el contenedor de imágenes según el modo
    const contId = modo === "edit"   ? "imagenes-container-edit"
                 : modo === "inline" ? "imagenes-container-inline"
                 :                    "imagenes-container-new";
    const cont = document.getElementById(contId);
    if (!cont) return;

    // Calcular el label según el tipo y número de temporada (idx + 1)
    const num   = idx + 1;
    const label = tipo === "ova"      ? `OVA ${num}`
                : tipo === "especial" ? `Especial ${num}`
                : tipo === "pelicula" ? `Película ${num}`
                : tipo === "ona"      ? `ONA ${num}`
                : `Temporada ${num}`;

    // Usar imagenContador para el ID único
    if (typeof imagenContador === "undefined") window.imagenContador = 0;
    const imgIdx = imagenContador++;

    const fila = document.createElement("div");
    fila.id = `imagen-row-temp-${idx}`;  // ID vinculado al índice de temporada
    fila.style.cssText = "display:flex;gap:0.5rem;align-items:center;margin-top:0.4rem;grid-column:1/-1";
    fila.innerHTML = `
        <span id="imagen-label-temp-${idx}"
            style="font-family:'JetBrains Mono',monospace;font-size:0.62rem;
            color:var(--muted);white-space:nowrap;min-width:90px">${label}</span>
        <input type="url" id="imagen-url-${imgIdx}" placeholder="URL imagen para ${label}..."
            style="flex:1;font-size:0.8rem">`;
    cont.appendChild(fila);
}

function _actualizarLabelImagenTemporada(idx, tipo) {
    const num   = idx + 1;
    const label = tipo === "ova"      ? `OVA ${num}`
                : tipo === "especial" ? `Especial ${num}`
                : tipo === "pelicula" ? `Película ${num}`
                : tipo === "ona"      ? `ONA ${num}`
                : `Temporada ${num}`;
    const labelEl = document.getElementById(`imagen-label-temp-${idx}`);
    if (labelEl) labelEl.textContent = label;
    const inputEl = document.getElementById(`imagen-url-${idx}`);
    if (inputEl) inputEl.placeholder = `URL imagen para ${label}...`;
}

function _eliminarFilaImagenTemporada(idx) {
    document.getElementById(`imagen-row-temp-${idx}`)?.remove();
}

function leerTemporadasDelForm(modo) {
    const containerId = modo === "new"    ? "temporadas-container-new"
                      : modo === "inline" ? "temporadas-container-inline"
                      : modo === "edit"   ? "temporadas-container"
                      : null;
    const container = containerId
        ? document.getElementById(containerId)
        : document.getElementById("temporadas-container")
       ?? document.getElementById("temporadas-container-inline")
       ?? document.getElementById("temporadas-container-new");
    if (!container) return null;

    const contadores   = { normal: 0, ova: 0, especial: 0, pelicula: 0, ona: 0 };
    const ultimoNumero = { normal: 0, ova: 0, especial: 0, pelicula: 0, ona: 0 };
    const temporadas = [];

    container.querySelectorAll("[id^='temp-caps-']").forEach(input => {
        const i        = input.id.split("-").pop();
        const caps     = parseInt(input.value);
        const tipoSel  = document.getElementById(`temp-tipo-${i}`)?.value ?? "normal";
        const nombre   = document.getElementById(`temp-nombre-${i}`)?.value.trim() || null;
        const imagen   = document.getElementById(`temp-imagen-${i}`)?.value.trim() || null;
        const anioVal  = parseInt(document.getElementById(`temp-anio-${i}`)?.value);
        const parteVal = parseInt(document.getElementById(`temp-parte-${i}`)?.value) || null;
        const pubIni   = parseFloat(document.getElementById(`temp-pub-inicio-${i}`)?.value);
        const pubFin   = parseFloat(document.getElementById(`temp-pub-fin-${i}`)?.value);
        const croIni   = parseFloat(document.getElementById(`temp-crono-inicio-${i}`)?.value);
        const croFin   = parseFloat(document.getElementById(`temp-crono-fin-${i}`)?.value);
        if (isNaN(caps) || caps < 1) return;

        // Si tiene "parte" ≥ 2, es continuación de la temporada anterior del
        // mismo tipo — reutiliza su número en vez de sumar una nueva
        let numeroFinal;
        if (parteVal && parteVal >= 2 && ultimoNumero[tipoSel]) {
            numeroFinal = ultimoNumero[tipoSel];
        } else {
            contadores[tipoSel]++;
            numeroFinal = contadores[tipoSel];
        }
        ultimoNumero[tipoSel] = numeroFinal;

        temporadas.push({
            numero:      numeroFinal,
            parte:       parteVal,
            capitulos:   caps,
            tipo:        tipoSel,
            nombre:      nombre,
            imagen:      imagen,
            anio:        isNaN(anioVal) ? null : anioVal,
            pubInicio:   isNaN(pubIni)  ? null : pubIni,
            pubFin:      isNaN(pubFin)  ? null : pubFin,
            cronoInicio: isNaN(croIni)  ? null : croIni,
            cronoFin:    isNaN(croFin)  ? null : croFin
        });
    });
    return temporadas.length ? temporadas : null;
}

// ── Relacionados: buscar ──────────────────────────────────
function buscarParaRelacionar(q, itemId) {
    const resDiv = document.getElementById("rel-resultados");
    if (!resDiv) return;
    if (!q.trim()) { resDiv.style.display = "none"; return; }

    const listaRel  = document.getElementById("relacionados-lista");
    const yaIds     = new Set(
        [...(listaRel?.querySelectorAll("[id^='rel-tag-']") ?? [])]
            .map(el => parseInt(el.id.replace("rel-tag-", "")))
    );
    yaIds.add(itemId); // no relacionarse consigo mismo

    const fuente = (typeof todosLosItemsGlobal !== "undefined" && todosLosItemsGlobal.length)
        ? todosLosItemsGlobal : dataOriginal;
    const fuseRel = new Fuse(fuente, {
        keys: [
            { name: "titulo",      weight: 0.7 },
            { name: "titulos_alt", weight: 0.3 }
        ],
        threshold: 0.4,
        ignoreLocation: true,
        minMatchCharLength: 2
    });
    const resultados = fuseRel.search(q)
        .map(r => r.item)
        .filter(i => i.id !== itemId && !yaIds.has(i.id))
        .slice(0, 8);

    if (!resultados.length) { resDiv.style.display = "none"; return; }

    resDiv.style.display = "block";
    resDiv.innerHTML = resultados.map(r => {
        const cfg2 = CONFIG[r.tipo];
        return `<div onclick="agregarRelacionado(${r.id}, ${itemId})"
            style="display:flex;align-items:center;gap:0.6rem;padding:0.55rem 0.8rem;cursor:pointer;border-bottom:1px solid var(--border);transition:background 0.15s"
            onmouseover="this.style.background='var(--surface)'" onmouseout="this.style.background='transparent'">
            ${r.imagen ? `<img src="${esc(r.imagen)}" style="width:28px;height:40px;object-fit:cover;border-radius:4px;flex-shrink:0">` : `<span style="font-size:1.1rem;flex-shrink:0">${tipoPlaceholder(r.tipo)}</span>`}
            <div>
                <div style="font-size:0.82rem;line-height:1.2">${esc(r.titulo)}</div>
                <div style="font-size:0.65rem;color:${cfg2?.color ?? "var(--muted)"};font-family:'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:0.06em">${cfg2?.label ?? r.tipo}</div>
            </div>
        </div>`;
    }).join("");
}

function agregarRelacionado(relId, itemId) {
    const fuente = (typeof todosLosItemsGlobal !== "undefined" && todosLosItemsGlobal.length)
        ? todosLosItemsGlobal : dataOriginal;
    const rel   = fuente.find(i => i.id === relId);
    const cfg2  = rel ? CONFIG[rel.tipo] : null;
    if (!rel) return;

    const listaRel  = document.getElementById("relacionados-lista");
    const resDiv    = document.getElementById("rel-resultados");
    const inputBus  = document.getElementById(`rel-buscar-${itemId}`);
    if (!listaRel) return;

    const tag = document.createElement("div");
    tag.id = `rel-tag-${relId}`;
    tag.style.cssText = "display:flex;align-items:center;gap:0.5rem;padding:0.3rem 0.6rem;background:var(--surface);border:1px solid var(--border);border-radius:8px;font-size:0.8rem";
    tag.innerHTML = `
        <span style="color:${cfg2?.color ?? "#888"};font-size:0.7rem">${tipoPlaceholder(rel.tipo)}</span>
        <span style="flex:1">${esc(rel.titulo)}</span>
        <button type="button" onclick="quitarRelacionado(${relId}, ${itemId})" style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:0.75rem;padding:0">✕</button>`;
    listaRel.appendChild(tag);

    if (resDiv) resDiv.style.display = "none";
    if (inputBus) inputBus.value = "";
}

function quitarRelacionado(relId, itemId) {
    document.getElementById(`rel-tag-${relId}`)?.remove();
}

// Actualiza solo el campo relacionados de un item remoto sin tocarlo completo
async function sincronizarRelacionadosRemoto(itemId, relIds) {
    try {
        // Obtener el item completo para no pisar sus otros campos
        const res  = await fetch(`/items/id/${itemId}`);
        if (!res.ok) return;
        const item = await res.json();
        item.relacionados = relIds;
        await fetch(`/items/${itemId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item)
        });
        // Actualizar también en memoria global
        const fuente = (typeof todosLosItemsGlobal !== "undefined") ? todosLosItemsGlobal : [];
        const gi = fuente.findIndex(i => i.id === itemId);
        if (gi !== -1) fuente[gi].relacionados = relIds;
    } catch(e) {
        console.error("Error sincronizando relacionados:", e);
    }
}

// ── Plataformas múltiples: widget chips ───────────────────

function renderPlataformaChip(nombre, id) {
    const color = config?.color ?? "#888";
    return `<span id="plat-chip-${id}-${CSS.escape(nombre)}"
        style="display:inline-flex;align-items:center;gap:0.3rem;padding:0.25rem 0.55rem;
        border-radius:99px;border:1px solid ${color}50;background:${color}15;
        color:${color};font-size:0.72rem">
        ${esc(nombre)}
        <button type="button" onclick="quitarPlataforma('${esc(nombre)}',${id})"
            style="background:none;border:none;color:inherit;cursor:pointer;padding:0;
            font-size:0.7rem;line-height:1;opacity:0.7" title="Quitar">✕</button>
    </span>`;
}

function agregarPlataforma(id) {
    const sel    = document.getElementById(`plat-sel-${id}`);
    const custom = document.getElementById(`plat-custom-${id}`);
    const chips  = document.getElementById(`plat-chips-${id}`);
    if (!sel || !chips) return;

    let nombre = sel.value;
    if (nombre === "__custom__") {
        if (custom) {
            custom.style.display = "block";
            custom.focus();
            custom.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); confirmarPlataformaCustom(id); } };
        }
        return;
    }
    if (!nombre) return;

    // Evitar duplicados
    if (chips.querySelector(`[id="plat-chip-${id}-${CSS.escape(nombre)}"]`)) return;
    chips.insertAdjacentHTML("beforeend", renderPlataformaChip(nombre, id));
    sel.value = "";
}

function confirmarPlataformaCustom(id) {
    const custom = document.getElementById(`plat-custom-${id}`);
    const chips  = document.getElementById(`plat-chips-${id}`);
    const sel    = document.getElementById(`plat-sel-${id}`);
    if (!custom || !chips) return;
    const nombre = custom.value.trim();
    if (!nombre) return;
    if (!chips.querySelector(`[id="plat-chip-${id}-${CSS.escape(nombre)}"]`))
        chips.insertAdjacentHTML("beforeend", renderPlataformaChip(nombre, id));
    custom.value        = "";
    custom.style.display = "none";
    if (sel) sel.value  = "";
}

function quitarPlataforma(nombre, id) {
    document.getElementById(`plat-chip-${id}-${CSS.escape(nombre)}`)?.remove();
}

function leerPlataformasChips(id) {
    const chips = document.getElementById(`plat-chips-${id}`);
    if (!chips) return null;
    const plats = [...chips.querySelectorAll("span[id^='plat-chip-']")]
        .map(el => el.childNodes[0]?.textContent?.trim())
        .filter(Boolean);
    return plats.length ? plats : null;
}

// ── Géneros: chips seleccionables ─────────────────────────

function toggleGeneroChip(el) {
    // Funciona tanto en cat-forms (tiene config global) como en form-modal (usa data-genero del chip)
    const tipoActivo = (typeof formModalTipoActual !== "undefined" && formModalTipoActual)
        ? formModalTipoActual
        : (typeof tipo !== "undefined" ? tipo : null);
    const color  = (tipoActivo ? CONFIG[tipoActivo]?.color : null) ?? config?.color ?? "#7c5cfc";
    const activo = el.classList.toggle("seleccionado");
    el.style.background  = activo ? color + "20" : "transparent";
    el.style.borderColor = activo ? color : "var(--border2)";
    el.style.color       = activo ? color : "var(--muted)";
    el.style.fontWeight  = activo ? "600" : "";
    el.style.boxShadow   = activo ? `0 0 0 1px ${color}40` : "";
    if (activo) {
        el.setAttribute("data-seleccionado", "true");
    } else {
        el.removeAttribute("data-seleccionado");
    }
}

function leerGenerosSeleccionados() {
    const chips = document.querySelectorAll(".genero-chip.seleccionado");
    const generos = [...chips].map(c => c.dataset.genero);
    return generos.length ? generos : null;
}

// ── Links: filas dinámicas ────────────────────────────────

let linkContador = 0;

// Plataformas predefinidas con sus colores
const PLATAFORMAS_PREDEFINIDAS = [
    { nombre: "Netflix",       color: "#e50914" },
    { nombre: "Steam",         color: "#1b2838" },
    { nombre: "Prime Video",   color: "#00a8e0" },
    { nombre: "Disney+",       color: "#113ccf" },
    { nombre: "HBO Max",       color: "#5822b4" },
    { nombre: "Apple TV+",     color: "#555555" },
    { nombre: "Crunchyroll",   color: "#f47521" },
    { nombre: "Spotify",       color: "#1db954" },
    { nombre: "YouTube",       color: "#ff0000" },
    { nombre: "Epic Games",    color: "#2d2d2d" },
    { nombre: "PlayStation",   color: "#003087" },
    { nombre: "Xbox",          color: "#107c10" },
    { nombre: "Nintendo",      color: "#e4000f" },
    { nombre: "GOG",           color: "#86328a" },
    { nombre: "Otro",          color: "#6b7280" }
];

function renderFilaLink(i, datos = {}) {
    const optsPlataforma = PLATAFORMAS_PREDEFINIDAS.map(p =>
        `<option value="${p.nombre}" ${datos.plataforma === p.nombre ? "selected" : ""}>${p.nombre}</option>`
    ).join("");
    return `<div id="link-row-${i}" style="display:flex;gap:0.5rem;align-items:center;margin-top:0.4rem;grid-column:1/-1">
        <select id="link-plataforma-${i}" style="flex-shrink:0;width:130px;font-size:0.8rem"
            onchange="actualizarColorLink(${i})">
            ${optsPlataforma}
        </select>
        <input type="text" id="link-nombre-${i}" value="${esc(datos.nombre ?? "")}" placeholder="Nombre personalizado (opcional)" style="flex:1;font-size:0.8rem">
        <input type="url"  id="link-url-${i}"    value="${esc(datos.url ?? "")}"    placeholder="https://..." style="flex:2;font-size:0.8rem">
        <button type="button" onclick="eliminarFilaLink(${i})"
            style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);border-radius:6px;padding:0.3rem 0.6rem;cursor:pointer;flex-shrink:0">✕</button>
    </div>`;
}

function agregarFilaLink(modo) {
    const containerId = modo === "edit" ? "links-container" : "links-container-inline";
    const container   = document.getElementById(containerId);
    if (!container) return;
    const i = linkContador++;
    container.insertAdjacentHTML("beforeend", renderFilaLink(i));
}

function eliminarFilaLink(i) {
    document.getElementById(`link-row-${i}`)?.remove();
}

function leerLinksDelForm(modo) {
    const containerId = modo === "edit" ? "links-container" : "links-container-inline";
    const container   = document.getElementById(containerId);
    if (!container) return null;
    const links = [];
    container.querySelectorAll("[id^='link-url-']").forEach(input => {
        const i          = input.id.replace("link-url-", "");
        const url        = input.value.trim();
        if (!url) return; // ignorar filas sin URL
        const plataforma = document.getElementById(`link-plataforma-${i}`)?.value ?? "Otro";
        const nombre     = document.getElementById(`link-nombre-${i}`)?.value.trim() || plataforma;
        links.push({ plataforma, nombre, url });
    });
    return links.length ? links : null;
}

function activarEdicionUsuario(itemId, userId) {
    const item   = dataOriginal.find(i => i.id === itemId);
    const config = CONFIG[item?.tipo];
    if (!item || !config) return;
    const color  = config.color ?? "#888";

    const contenedor = document.getElementById("me-form-contenido");
    if (!contenedor) return;

    const dlcs       = Array.isArray(item.dlcs) ? item.dlcs : [];
    const dlcsU      = meDatosUsuario?.dlcs_usuario ?? {};
    const logrosOpts = ["Sin completar","En proceso","Algunos completados","Todos completados","No tiene logros"];
    const estadosOpts = config.estados ?? [];

    const labelStyle = `font-family:'JetBrains Mono',monospace;font-size:0.52rem;text-transform:uppercase;letter-spacing:0.12em;color:var(--muted);margin-bottom:0.5rem`;

    function chipGroup(opciones, valorActual, inputId, colorActivo) {
        return `<div style="display:flex;flex-wrap:wrap;gap:0.35rem" id="chips-${inputId}">
            ${opciones.map(o => `
                <button type="button"
                    onclick="ueSeleccionarChip('${inputId}','${o.replace(/'/g,"\\'")}','${(colorActivo||color).replace(/'/g,"\\'")}',this)"
                    style="padding:0.28rem 0.75rem;border-radius:99px;border:1px solid;font-family:'DM Sans',sans-serif;font-size:0.72rem;cursor:pointer;transition:all 0.15s;
                        ${valorActual === o
                            ? `background:${colorActivo||color};border-color:${colorActivo||color};color:#000;font-weight:600`
                            : `background:transparent;border-color:var(--border2);color:var(--muted)`}">
                    ${o}
                </button>`).join("")}
            <input type="hidden" id="${inputId}" value="${valorActual ?? ""}">
        </div>`;
    }

    // Fecha
    let html = `
        <div style="grid-column:1/-1">
            <div style="${labelStyle}">Fecha agregada</div>
            <input type="date" id="ue-fecha" value="${meDatosUsuario?.fecha_agregado ?? ""}">
        </div>
        <div style="grid-column:1/-1">
            <div style="${labelStyle}">Veces ${_labelVecesTipo(item.tipo)}</div>
            <input type="number" id="ue-veces" min="0" value="${item.vecesCompletado ?? 0}">
        </div>`;

    // Logros generales (juegos)
    if (config.usalogros) {
        const logrosActual = meDatosUsuario !== null
            ? (meDatosUsuario?.logros || "")
            : (item.logros || "");
        html += `
        <div style="grid-column:1/-1">
            <div style="${labelStyle}">Logros</div>
            ${chipGroup(logrosOpts, logrosActual, "ue-logros", "#64dd17")}
        </div>`;
    }

    // DLCs
    if (config.usaDlcs && dlcs.length) {
        const colStyle = `font-family:'JetBrains Mono',monospace;font-size:0.5rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--muted)`;
        const filas = dlcs.map((d, i) => {
            const du = dlcsU[i] ?? {};
            return `
            <div style="padding:0.75rem 0;border-bottom:1px solid var(--border)">
                <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.6rem">
                    <span style="font-family:'JetBrains Mono',monospace;font-size:0.6rem;color:var(--muted)">${esc(d.tipo??"DLC")}</span>
                    <span style="font-size:0.85rem;font-weight:500">${esc(d.nombre)}</span>
                </div>
                <div style="display:flex;flex-direction:column;gap:0.5rem">
                    <div>
                        <div style="${colStyle};margin-bottom:0.35rem">Estado</div>
                        ${chipGroup(estadosOpts, du.estado ?? "", `ue-dlc-estado-${i}`, color)}
                    </div>
                    <div>
                        <div style="${colStyle};margin-bottom:0.35rem">Logros</div>
                        ${chipGroup(logrosOpts, du.logros ?? "", `ue-dlc-logros-${i}`, "#64dd17")}
                    </div>
                </div>
            </div>`;
        }).join("");

        html += `
        <div style="grid-column:1/-1;margin-top:0.25rem">
            <div style="${labelStyle}">DLCs / Ediciones</div>
            ${filas}
        </div>`;
    }

    // Botón guardar
    html += `
        <div style="grid-column:1/-1;margin-top:1.25rem">
            <button onclick="guardarEdicionUsuario(${itemId},${userId})"
                style="width:100%;padding:0.65rem;background:${color};color:#000;border:none;border-radius:9px;font-family:'DM Sans',sans-serif;font-size:0.9rem;font-weight:600;cursor:pointer">
                Guardar
            </button>
        </div>`;

    contenedor.innerHTML = html;
    setTimeout(() => initDatePickers(), 0);
}

function ueSeleccionarChip(inputId, valor, colorActivo, btnPulsado) {
    const input = document.getElementById(inputId);
    const grupo = document.getElementById(`chips-${inputId}`);
    if (!input || !grupo) return;

    const yaActivo = input.value === valor;

    grupo.querySelectorAll("button").forEach(b => {
        b.style.background  = "transparent";
        b.style.borderColor = "var(--border2)";
        b.style.color       = "var(--muted)";
        b.style.fontWeight  = "";
    });

    if (yaActivo) {
        input.value = ""; // desmarcar
    } else {
        input.value = valor;
        btnPulsado.style.background  = colorActivo;
        btnPulsado.style.borderColor = colorActivo;
        btnPulsado.style.color       = "#000";
        btnPulsado.style.fontWeight  = "600";
    }
}

async function guardarEdicionUsuario(itemId, userId) {
    const fecha = document.getElementById("ue-fecha")?.value ?? null;
    const veces = parseInt(document.getElementById("ue-veces")?.value);
    const item  = dataOriginal.find(i => i.id === itemId);
    const dlcs  = Array.isArray(item?.dlcs) ? item.dlcs : [];
    const dlcsU = {};
    dlcs.forEach((_, i) => {
        dlcsU[i] = {
            logros: document.getElementById(`ue-dlc-logros-${i}`)?.value ?? "",
            estado: document.getElementById(`ue-dlc-estado-${i}`)?.value ?? ""
        };
    });
    const logros = document.getElementById("ue-logros")?.value || null;
    await fetch(`/mi-dashboard/${userId}/${itemId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fecha_agregado: fecha, dlcs_usuario: dlcsU, logros_usuario: logros || null })
    });
    if (!window._dashDatosUsuario) window._dashDatosUsuario = {};
    if (!window._dashDatosUsuario[itemId]) window._dashDatosUsuario[itemId] = {};
    window._dashDatosUsuario[itemId].logros = logros || null;

    // Guardar el contador editado manualmente — se hace fetch del progreso actual
    // primero para no pisar estado/valoracion/opinion ya guardados del usuario.
    if (!isNaN(veces)) {
        const progRes = await fetch(`/progreso/${userId}/${itemId}`);
        const prog    = progRes.ok ? await progRes.json() : {};
        await fetch(`/progreso/${userId}/${itemId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                estado:          prog?.estado          ?? null,
                valoracion:      prog?.valoracion       ?? 0,
                capituloActual:  prog?.capituloActual   ?? null,
                paginaActual:    prog?.paginaActual     ?? null,
                progresoManga:   prog?.progresoManga    ? JSON.parse(prog.progresoManga)    : null,
                progreso:        prog?.progreso         ? JSON.parse(prog.progreso)         : null,
                opinion:         prog?.opinion          ? JSON.parse(prog.opinion)          : null,
                vecesCompletado: veces
            })
        });
        if (item) item.vecesCompletado = veces;
        const gi = dataOriginal.findIndex(i => i.id === itemId);
        if (gi !== -1) dataOriginal[gi].vecesCompletado = veces;
    }

    parchearCard(itemId); // ← actualizar la card con el nuevo valor antes de volver
    meDatosUsuario = null;
    meVolverDesdeEdicion(itemId);
}

// ── Títulos alternativos ──────────────────────────────
let tituloAltContador = 0;

function agregarTituloAlt(modo) {
    const containerId = modo === "edit"   ? "titulos-alt-container-edit"
                      : modo === "inline" ? "titulos-alt-container-inline"
                      :                    "titulos-alt-container-new";
    const container = document.getElementById(containerId);
    if (!container) return;
    const i = tituloAltContador++;
    const div = document.createElement("div");
    div.id = `titulo-alt-row-${i}`;
    div.style.cssText = "display:flex;gap:0.5rem;align-items:center";
    div.innerHTML = `
        <input type="text" id="titulo-alt-val-${i}"
            placeholder="Título alternativo (ej: título en japonés, inglés...)"
            style="flex:1">
        <button type="button" onclick="document.getElementById('titulo-alt-row-${i}').remove()"
            style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);border-radius:6px;padding:0.3rem 0.6rem;cursor:pointer;flex-shrink:0">✕</button>`;
    container.appendChild(div);
}

function leerTitulosAlt(modo) {
    const containerId = modo === "edit"   ? "titulos-alt-container-edit"
                      : modo === "inline" ? "titulos-alt-container-inline"
                      :                    "titulos-alt-container-new";
    const container = document.getElementById(containerId);
    if (!container) return null;
    const titulos = [...container.querySelectorAll("[id^='titulo-alt-val-']")]
        .map(el => el.value.trim())
        .filter(Boolean);
    return titulos.length ? titulos : null;
}

// ── Imágenes múltiples por temporada/tomo ─────────────────

let imagenContador = 0;

function renderFilaImagen(i, datos = {}, label = "") {
    return `<div id="imagen-row-${i}" style="display:flex;gap:0.5rem;align-items:center;margin-top:0.4rem;grid-column:1/-1">
        <span style="font-family:'JetBrains Mono',monospace;font-size:0.62rem;color:var(--muted);white-space:nowrap;min-width:80px">${label || `Imagen ${i + 1}`}</span>
        <input type="url" id="imagen-url-${i}" value="${esc(datos.url ?? "")}"
            placeholder="URL imagen..."
            style="flex:1;font-size:0.8rem">
        <button type="button" onclick="document.getElementById('imagen-row-${i}').remove()"
            style="color:#ef4444;background:transparent;border:1px solid rgba(239,68,68,0.3);border-radius:6px;padding:0.3rem 0.6rem;cursor:pointer;flex-shrink:0">✕</button>
    </div>`;
}

function construirSeccionImagenes(item, modo) {
    // Determinar qué tipo de "secciones" tiene: temporadas o tomos
    const cfg = (typeof formModalTipoActual !== "undefined" && formModalTipoActual)
        ? CONFIG[formModalTipoActual]
        : (typeof config !== "undefined" ? config : {});

    const tieneTemporadas = cfg.usaEpisodios && Array.isArray(item.temporadas) && item.temporadas.length;
    const tieneTomos      = cfg.usaTomos     && Array.isArray(item.tomos)      && item.tomos.length;
    const imagenes        = Array.isArray(item.imagenes) ? item.imagenes : [];
    imagenContador        = 0;

    const tomoLabel  = cfg.tomoLabel     ? "Vol." : "Tomo";
    const tomoNombre = cfg.tomoLabel     ? "Volumen" : "Tomo";

    const subtitulo = tieneTemporadas
        ? "Una imagen por temporada — se muestra automáticamente al cambiar de temporada"
        : tieneTomos
        ? "Una imagen por tomo — se muestra automáticamente al cambiar de tomo"
        : "Imágenes adicionales del título";

    let html = `<div style="grid-column:1/-1;margin-top:0.5rem">
        <div style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;color:var(--muted);
            text-transform:uppercase;letter-spacing:0.1em;margin-bottom:0.25rem">
            Imágenes por ${tieneTemporadas ? "temporada" : tieneTomos ? tomoNombre.toLowerCase() : "sección"}
        </div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:0.56rem;color:var(--muted);
            opacity:0.6;margin-bottom:0.5rem">${subtitulo}</div>
        <div id="imagenes-container-${modo}" style="display:flex;flex-direction:column;gap:0.3rem">`;

    if (tieneTemporadas) {
        item.temporadas.forEach((t, i) => {
            const label = t.tipo === "ova"      ? `OVA ${t.numero}`
                        : t.tipo === "especial" ? `Especial ${t.numero}`
                        : t.tipo === "pelicula" ? `Película ${t.numero}`
                        : t.tipo === "ona"      ? `ONA ${t.numero}`
                        : `Temporada ${t.numero}`;
            const datos = imagenes[i] ? { url: imagenes[i] } : {};
            html += renderFilaImagen(imagenContador++, datos, label);
        });
    } else if (tieneTomos) {
        item.tomos.forEach((t, i) => {
            const label = `${tomoNombre} ${t.numero}`;
            const datos = imagenes[i] ? { url: imagenes[i] } : {};
            html += renderFilaImagen(imagenContador++, datos, label);
        });
    } else {
        // Sin secciones: solo mostrar filas libres
        const existentes = imagenes.length ? imagenes : [""];
        existentes.forEach((url, i) => {
            html += renderFilaImagen(imagenContador++, { url }, `Imagen ${i + 1}`);
        });
        html += `<button type="button" onclick="agregarFilaImagen('${modo}')"
            style="margin-top:0.4rem;padding:0.35rem 0.9rem;border-radius:7px;border:1px dashed var(--border2);background:transparent;color:var(--muted);font-family:'DM Sans',sans-serif;font-size:0.8rem;cursor:pointer;width:100%">
            + Añadir imagen
        </button>`;
    }

    html += `</div></div>`;
    return html;
}

function agregarFilaImagen(modo) {
    const container = document.getElementById(`imagenes-container-${modo}`);
    if (!container) return;
    // Insertar antes del botón de añadir si existe
    const btn = container.querySelector("button");
    const fila = document.createElement("div");
    fila.innerHTML = renderFilaImagen(imagenContador++, {}, `Imagen ${imagenContador}`);
    if (btn) container.insertBefore(fila.firstElementChild, btn);
    else container.insertAdjacentHTML("beforeend", renderFilaImagen(imagenContador - 1, {}, `Imagen ${imagenContador}`));
}

function leerImagenesDelForm(modo) {
    const container = document.getElementById(`imagenes-container-${modo}`);
    if (!container) return null;
    const urls = [...container.querySelectorAll("[id^='imagen-url-']")]
        .map(el => el.value.trim());
    // Filtrar vacíos del final pero mantener huecos intermedios como null
    while (urls.length && !urls[urls.length - 1]) urls.pop();
    const resultado = urls.map(u => u || null);
    return resultado.length ? resultado : null;
}

// Extrae el array de imágenes desde las filas de temporadas o tomos
function _extraerImagenesDeTemporadasTomos(modo = 'edit') {
    // Intentar desde temporadas
    const tempCont = document.getElementById(
        modo === 'new' ? 'temporadas-container-new' : 'temporadas-container'
    );
    if (tempCont) {
        const imgs = [];
        tempCont.querySelectorAll("[id^='temp-imagen-']").forEach(input => {
            imgs.push(input.value.trim() || null);
        });
        const validas = imgs.filter(Boolean);
        if (validas.length) return imgs;
    }

    // Intentar desde tomos
    const tomoCont = document.getElementById(
        modo === 'new' ? 'tomos-container-new' : 'tomos-container'
    );
    if (tomoCont) {
        const imgs = [];
        tomoCont.querySelectorAll("[id^='tomo-imagen-']").forEach(input => {
            imgs.push(input.value.trim() || null);
        });
        const validas = imgs.filter(Boolean);
        if (validas.length) return imgs;
    }

    return null;
}

// ── Verificar duplicados antes de guardar ─────────────
async function verificarDuplicado(titulo, tipoItem, imagen) {
    try {
        const res  = await fetch(`/items/${tipoItem}`);
        const items = await res.json();
        const tituloLower = titulo.toLowerCase().trim();
        const duplicados = items.filter(i =>
            i.titulo.toLowerCase().trim() === tituloLower ||
            (Array.isArray(i.titulos_alt) && i.titulos_alt.some(a => a?.toLowerCase().trim() === tituloLower))
        );
        if (!duplicados.length) return true;
        return mostrarModalDuplicado(duplicados, titulo);
    } catch {
        return true; // Si falla la consulta, dejar pasar
    }
}

function mostrarModalDuplicado(duplicados, tituloNuevo) {
    return new Promise(resolve => {
        const overlay = document.createElement("div");
        overlay.style.cssText = `position:fixed;inset:0;background:rgba(0,0,0,0.75);backdrop-filter:blur(8px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem`;

        const color = config?.color ?? "#3ff0e0";

        const cardsHTML = duplicados.map(d => `
            <div style="display:flex;align-items:center;gap:0.75rem;padding:0.65rem;background:var(--surface2);border:1px solid var(--border);border-radius:10px">
                ${d.imagen
                    ? `<img src="${esc(d.imagen)}" style="width:40px;height:58px;object-fit:cover;border-radius:6px;flex-shrink:0">`
                    : `<div style="width:40px;height:58px;background:var(--surface);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:1.2rem;flex-shrink:0">${tipoPlaceholder(d.tipo, 22)}</div>`}
                <div style="min-width:0">
                    <div style="font-size:0.85rem;font-weight:600;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.titulo)}</div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.62rem;color:var(--muted);margin-top:0.15rem">${esc(d.estado ?? "")} ${d.anio ? "· " + d.anio : ""}</div>
                </div>
            </div>`).join("");

        overlay.innerHTML = `
            <div style="background:var(--surface);border:1px solid var(--border2);border-radius:16px;padding:2rem;max-width:420px;width:100%">
                <div style="font-family:'Bebas Neue',cursive;font-size:1.3rem;letter-spacing:2px;text-align:center;margin-bottom:0.5rem">TÍTULO DUPLICADO</div>
                <p style="font-size:0.82rem;color:var(--muted);text-align:center;margin-bottom:1.25rem;line-height:1.5">
                    Ya existe ${duplicados.length === 1 ? "un item" : `${duplicados.length} items`} con el nombre
                    <strong style="color:var(--text)">"${esc(tituloNuevo)}"</strong> en esta categoría:
                </p>
                <div style="display:flex;flex-direction:column;gap:0.5rem;margin-bottom:1.5rem">${cardsHTML}</div>
                <div style="display:flex;gap:0.75rem">
                    <button id="dup-cancelar" style="flex:1;padding:0.65rem;background:var(--surface2);border:1px solid var(--border);border-radius:8px;color:var(--muted);cursor:pointer;font-family:'DM Sans',sans-serif;font-size:0.88rem">Cancelar</button>
                    <button id="dup-confirmar" style="flex:1;padding:0.65rem;background:${color};border:none;border-radius:8px;color:#000;cursor:pointer;font-family:'DM Sans',sans-serif;font-size:0.88rem;font-weight:600">Añadir igualmente</button>
                </div>
            </div>`;

        document.body.appendChild(overlay);
        overlay.querySelector("#dup-confirmar").onclick = () => { overlay.remove(); resolve(true); };
        overlay.querySelector("#dup-cancelar").onclick  = () => { overlay.remove(); resolve(false); };
        overlay.onclick = (e) => { if (e.target === overlay) { overlay.remove(); resolve(false); } };
    });
}