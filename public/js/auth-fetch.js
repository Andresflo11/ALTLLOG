// auth-fetch.js — añade el token de sesión a los fetch al mismo origen.
// Debe cargarse en <head>, antes que cualquier otro script.
(function () {
    const KEY = "nexus_user";
    const leer = () => {
        try { return JSON.parse(localStorage.getItem(KEY)) || JSON.parse(sessionStorage.getItem(KEY)); }
        catch { return null; }
    };
    const limpiar = () => { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); };

    // Sesión antigua sin token → descartar (se pedirá login de nuevo)
    const s0 = leer();
    if (s0 && !s0.token) limpiar();

    const _fetch = window.fetch;
    window.fetch = async function (input, init = {}) {
        const s   = leer();
        const url = typeof input === "string" ? input : (input?.url ?? "");
        const mismoOrigen = url.startsWith("/") || url.startsWith(location.origin);
        if (!s?.token || !mismoOrigen) return _fetch.call(this, input, init);

        const headers = new Headers(init.headers || {});
        if (!headers.has("Authorization")) headers.set("Authorization", `Bearer ${s.token}`);

        const res = await _fetch.call(this, input, { ...init, headers });
        if (res.status === 401) { limpiar(); location.href = "/"; }
        return res;
    };
})();