// Inyecta el botón de sesión y todos los modales de auth en cualquier página
(function() {
    // Botón de sesión — se inserta en el header
    const btnHTML = `
    <div style="position:relative" id="user-menu-wrap">
        <button class="cta-btn" id="btn-login-topbar">Iniciar sesión</button>
<button class="cta-btn auth-avatar-btn" id="btn-login-avatar" style="display:none;width:34px;height:34px;border-radius:50%;padding:0;align-items:center;justify-content:center;font-size:0.85rem;font-weight:700;flex-shrink:0"></button>
        <div id="user-dropdown" style="display:none;position:absolute;top:calc(100% + 8px);right:0;background:var(--surface);border:1px solid var(--border);border-radius:10px;min-width:170px;overflow:hidden;z-index:999;box-shadow:0 8px 24px rgba(0,0,0,0.4)">
        <div id="user-dropdown-dashboard" style="display:none">
                <a href="/dashboard" style="width:100%;padding:0.65rem 1rem;background:none;border:none;color:var(--text);cursor:pointer;text-align:left;font-size:0.85rem;display:flex;align-items:center;gap:0.5rem;text-decoration:none;box-sizing:border-box" onmouseover="this.style.background='var(--border)'" onmouseout="this.style.background='none'">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
                    Dashboard
                </a>
                <div style="height:1px;background:var(--border)"></div>
            </div>
            <a href="/wrapped" style="width:100%;padding:0.65rem 1rem;background:none;border:none;color:var(--text);cursor:pointer;text-align:left;font-size:0.85rem;display:flex;align-items:center;gap:0.5rem;text-decoration:none;box-sizing:border-box" onmouseover="this.style.background='var(--border)'" onmouseout="this.style.background='none'">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                Mi Wrapped
            </a>
            <button onclick="abrirModalCuenta()" style="width:100%;padding:0.65rem 1rem;background:none;border:none;color:var(--text);cursor:pointer;text-align:left;font-size:0.85rem;display:flex;align-items:center;gap:0.5rem" onmouseover="this.style.background='var(--border)'" onmouseout="this.style.background='none'">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
                Cuenta
            </button>
            <div style="height:1px;background:var(--border)"></div>
            <div id="user-dropdown-admin" style="display:none">
                <button onclick="abrirModalUsuarios()" style="width:100%;padding:0.65rem 1rem;background:none;border:none;color:var(--text);cursor:pointer;text-align:left;font-size:0.85rem;display:flex;align-items:center;gap:0.5rem" onmouseover="this.style.background='var(--border)'" onmouseout="this.style.background='none'">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    Gestionar usuarios
                </button>
                <div style="height:1px;background:var(--border)"></div>
            </div>
            
            
            <button onclick="confirmarCerrarSesion()" style="width:100%;padding:0.65rem 1rem;background:none;border:none;color:#ef4444;cursor:pointer;text-align:left;font-size:0.85rem;display:flex;align-items:center;gap:0.5rem" onmouseover="this.style.background='var(--border)'" onmouseout="this.style.background='none'">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                Cerrar sesión
            </button>
        </div>
    </div>`;

    const modalesHTML = `
    <!-- Modal Auth -->
    <div class="modal-overlay oculto" id="modal-auth">
      <div class="modal-expandido-inner" style="max-width:420px;overflow-y:auto">
        <div style="padding:2rem">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem">
            <div id="auth-titulo" style="font-family:'Bebas Neue',cursive;font-size:1.4rem;letter-spacing:2px">INICIAR SESIÓN</div>
            <button onclick="cerrarModalAuth()" class="close-btn">✕</button>
          </div>
          <div id="auth-error" style="display:none;color:#ef4444;font-size:0.8rem;margin-bottom:1rem;padding:0.5rem 0.75rem;background:#ef444415;border-radius:6px;border:1px solid #ef444430"></div>
          <div id="auth-form-login">
            <div style="margin-bottom:1rem">
              <label style="display:block;font-size:0.75rem;color:var(--muted);margin-bottom:0.4rem">USUARIO</label>
               <input id="auth-username" type="text" placeholder="Tu usuario" style="width:100%;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.8rem;color:var(--text);font-size:16px;box-sizing:border-box">
            </div>
            <div style="margin-bottom:1.5rem">
              <label style="display:block;font-size:0.75rem;color:var(--muted);margin-bottom:0.4rem">CONTRASEÑA</label>
              <input id="auth-password" type="password" placeholder="Tu contraseña" style="width:100%;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.8rem;color:var(--text);font-size:16px;box-sizing:border-box">
            </div>
            <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:1.25rem">
              <input type="checkbox" id="auth-recordar" style="width:15px;height:15px;accent-color:var(--accent);cursor:pointer">
              <label for="auth-recordar" style="font-size:0.78rem;color:var(--muted);cursor:pointer;user-select:none">Permanecer conectado</label>
            </div>
            <button onclick="hacerLogin()" style="width:100%;padding:0.75rem;background:var(--accent);color:#000;font-weight:700;border:none;border-radius:8px;cursor:pointer;font-size:0.95rem;margin-bottom:1rem">Entrar</button>
            <div style="text-align:center;font-size:0.82rem;color:var(--muted)">¿No tienes cuenta? <button onclick="mostrarRegistro()" style="background:none;border:none;color:var(--accent);cursor:pointer;font-size:0.82rem;padding:0;text-decoration:underline">Regístrate</button></div>
          </div>
          <div id="auth-form-registro" style="display:none">
            <div style="margin-bottom:1rem">
              <label style="display:block;font-size:0.75rem;color:var(--muted);margin-bottom:0.4rem">USUARIO</label>
              <input id="reg-username" type="text" placeholder="Elige un usuario" style="width:100%;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.8rem;color:var(--text);font-size:16px;box-sizing:border-box">
            </div>
            <div style="margin-bottom:1.5rem">
              <label style="display:block;font-size:0.75rem;color:var(--muted);margin-bottom:0.4rem">CONTRASEÑA</label>
              <input id="reg-password" type="password" placeholder="Elige una contraseña" style="width:100%;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.8rem;color:var(--text);font-size:16px;box-sizing:border-box">
            </div>
            <button onclick="hacerRegistro()" style="width:100%;padding:0.75rem;background:var(--accent);color:#000;font-weight:700;border:none;border-radius:8px;cursor:pointer;font-size:0.95rem;margin-bottom:1rem">Crear cuenta</button>
            <div style="text-align:center;font-size:0.82rem;color:var(--muted)">¿Ya tienes cuenta? <button onclick="mostrarLogin()" style="background:none;border:none;color:var(--accent);cursor:pointer;font-size:0.82rem;padding:0;text-decoration:underline">Iniciar sesión</button></div>
          </div>
        </div>
      </div>
    </div>
    <!-- Modal cerrar sesión -->
    <div class="modal-overlay oculto" id="modal-cerrar-sesion">
      <div class="modal-expandido-inner" style="max-width:360px">
        <div style="padding:2rem;text-align:center">
          <div style="width:48px;height:48px;border-radius:50%;background:#ef444420;border:1px solid #ef444440;display:flex;align-items:center;justify-content:center;margin:0 auto 1rem">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          </div>
          <div style="font-family:'Bebas Neue',cursive;font-size:1.3rem;letter-spacing:2px;margin-bottom:0.5rem">CERRAR SESIÓN</div>
          <div id="cerrar-sesion-msg" style="font-size:0.85rem;color:var(--muted);margin-bottom:1.5rem"></div>
          <div style="display:flex;gap:0.75rem">
            <button onclick="cerrarModalCerrarSesion()" style="flex:1;padding:0.65rem;background:var(--surface);border:1px solid var(--border);border-radius:8px;color:var(--text);cursor:pointer;font-size:0.88rem">Cancelar</button>
            <button onclick="ejecutarCerrarSesion()" style="flex:1;padding:0.65rem;background:#ef444420;border:1px solid #ef444440;border-radius:8px;color:#ef4444;cursor:pointer;font-size:0.88rem;font-weight:600">Cerrar sesión</button>
          </div>
        </div>
      </div>
    </div>
    <!-- Modal gestión usuarios -->
    <div class="modal-overlay oculto" id="modal-usuarios">
      <div class="modal-expandido-inner" style="max-width:480px;overflow-y:auto;max-height:85vh">
        <div style="padding:2rem">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem">
            <div style="font-family:'Bebas Neue',cursive;font-size:1.4rem;letter-spacing:2px">USUARIOS REGISTRADOS</div>
            <button onclick="cerrarModalUsuarios()" class="close-btn">✕</button>
          </div>
          <!-- Tabs admin -->
          <div style="display:flex;gap:0.3rem;margin-bottom:1.25rem" id="admin-tabs">
            <button onclick="adminTab('usuarios')" id="tab-btn-usuarios"
              style="flex:1;padding:0.5rem;border-radius:8px;border:1px solid var(--accent);background:var(--accent);color:#000;font-family:'DM Sans',sans-serif;font-size:0.82rem;font-weight:600;cursor:pointer">
              <span style="display:inline-flex;align-items:center;justify-content:center;gap:0.4rem"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>Usuarios</span>
            </button>
            <button onclick="adminTab('sugerencias')" id="tab-btn-sugerencias"
              style="flex:1;padding:0.5rem;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--muted);font-family:'DM Sans',sans-serif;font-size:0.82rem;cursor:pointer;position:relative">
              <span style="display:inline-flex;align-items:center;justify-content:center;gap:0.4rem"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V18h6v-1.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/></svg>Sugerencias</span>
              <span id="badge-sugerencias" style="display:none;position:absolute;top:-5px;right:-5px;background:#e91e63;color:#fff;font-size:0.55rem;font-family:'JetBrains Mono',monospace;border-radius:99px;padding:1px 5px;min-width:16px;text-align:center"></span>
            </button>
            <button onclick="adminTab('contacto')" id="tab-btn-contacto"
              style="flex:1;padding:0.5rem;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--muted);font-family:'DM Sans',sans-serif;font-size:0.82rem;cursor:pointer;position:relative">
              <span style="display:inline-flex;align-items:center;justify-content:center;gap:0.4rem"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>Contacto</span>
              <span id="badge-contacto" style="display:none;position:absolute;top:-5px;right:-5px;background:#7c5cfc;color:#fff;font-size:0.55rem;font-family:'JetBrains Mono',monospace;border-radius:99px;padding:1px 5px;min-width:16px;text-align:center"></span>
            </button>
          </div>

          <!-- Panel usuarios -->
          <div id="panel-usuarios">
            <div id="lista-usuarios" style="display:flex;flex-direction:column;gap:0.5rem"></div>
          </div>

          <!-- Panel sugerencias -->
          <div id="panel-sugerencias" style="display:none">
            <div id="lista-sugerencias" style="display:flex;flex-direction:column;gap:0.75rem"></div>
          </div>

          <!-- Panel contacto -->
          <div id="panel-contacto" style="display:none">
            <div id="lista-contacto" style="display:flex;flex-direction:column;gap:0.75rem"></div>
          </div>
        </div>
      </div>
    </div>
    <!-- Modal cuenta -->
    <div class="modal-overlay oculto" id="modal-cuenta">
      <div class="modal-expandido-inner" style="max-width:420px;overflow-y:auto">
        <div style="padding:2rem">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem">
            <div style="font-family:'Bebas Neue',cursive;font-size:1.4rem;letter-spacing:2px">MI CUENTA</div>
            <button onclick="cerrarModalCuenta()" class="close-btn">✕</button>
          </div>
          <div id="cuenta-error" style="display:none;color:#ef4444;font-size:0.8rem;margin-bottom:1rem;padding:0.5rem 0.75rem;background:#ef444415;border-radius:6px;border:1px solid #ef444430"></div>
          <div id="cuenta-ok" style="display:none;color:#22c55e;font-size:0.8rem;margin-bottom:1rem;padding:0.5rem 0.75rem;background:#22c55e15;border-radius:6px;border:1px solid #22c55e30"></div>

          <div style="margin-bottom:1.25rem">
            <label style="display:block;font-size:0.75rem;color:var(--muted);margin-bottom:0.4rem;text-transform:uppercase;letter-spacing:0.08em">Nombre de usuario</label>
            <input id="cuenta-username" type="text" style="width:100%;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.8rem;color:var(--text);font-size:0.9rem;box-sizing:border-box">
          </div>

          <div style="height:1px;background:var(--border);margin-bottom:1.25rem"></div>
          <div style="font-size:0.75rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:1rem">Cambiar contraseña <span style="font-size:0.68rem;opacity:0.6">(dejar vacío para no cambiar)</span></div>

          <div style="margin-bottom:1rem">
            <label style="display:block;font-size:0.75rem;color:var(--muted);margin-bottom:0.4rem;text-transform:uppercase;letter-spacing:0.08em">Contraseña actual</label>
            <input id="cuenta-pass-actual" type="password" placeholder="Tu contraseña actual" style="width:100%;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.8rem;color:var(--text);font-size:0.9rem;box-sizing:border-box">
          </div>
          <div style="margin-bottom:1rem">
            <label style="display:block;font-size:0.75rem;color:var(--muted);margin-bottom:0.4rem;text-transform:uppercase;letter-spacing:0.08em">Nueva contraseña</label>
            <input id="cuenta-pass-nueva" type="password" placeholder="Nueva contraseña" style="width:100%;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.8rem;color:var(--text);font-size:0.9rem;box-sizing:border-box">
          </div>
          <div style="margin-bottom:1.5rem">
            <label style="display:block;font-size:0.75rem;color:var(--muted);margin-bottom:0.4rem;text-transform:uppercase;letter-spacing:0.08em">Confirmar nueva contraseña</label>
            <input id="cuenta-pass-confirm" type="password" placeholder="Repite la nueva contraseña" style="width:100%;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.8rem;color:var(--text);font-size:0.9rem;box-sizing:border-box">
          </div>

          <button onclick="guardarCuenta()" style="width:100%;padding:0.75rem;background:var(--accent);color:#000;font-weight:700;border:none;border-radius:8px;cursor:pointer;font-size:0.95rem">Guardar cambios</button>
          <div id="cuenta-btn-borrar-wrap" style="display:none;margin-top:1rem;padding-top:1rem;border-top:1px solid var(--border)">
            <button onclick="confirmarBorrarCuenta()" style="width:100%;padding:0.65rem;background:#ef444415;border:1px solid #ef444430;color:#ef4444;border-radius:8px;cursor:pointer;font-size:0.85rem;font-weight:600">Eliminar mi cuenta</button>
          </div>
        </div>
      </div>
    </div>
    <!-- Modal confirmar borrar cuenta propia -->
    <div class="modal-overlay oculto" id="modal-borrar-cuenta">
      <div class="modal-expandido-inner" style="max-width:360px">
        <div style="padding:2rem;text-align:center">
          <div style="width:48px;height:48px;border-radius:50%;background:#ef444420;border:1px solid #ef444440;display:flex;align-items:center;justify-content:center;margin:0 auto 1rem">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
          </div>
          <div style="font-family:'Bebas Neue',cursive;font-size:1.3rem;letter-spacing:2px;margin-bottom:0.5rem">ELIMINAR CUENTA</div>
          <div style="font-size:0.85rem;color:var(--muted);margin-bottom:0.75rem">Se borrarán tu cuenta y todo tu progreso. Esta acción no se puede deshacer.</div>
          <div style="margin-bottom:1.5rem">
            <input id="borrar-cuenta-pass" type="password" placeholder="Confirma tu contraseña" style="width:100%;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.8rem;color:var(--text);font-size:0.9rem;box-sizing:border-box">
            <div id="borrar-cuenta-error" style="display:none;color:#ef4444;font-size:0.78rem;margin-top:0.4rem"></div>
          </div>
          <div style="display:flex;gap:0.75rem">
            <button onclick="cerrarModalBorrarCuenta()" style="flex:1;padding:0.65rem;background:var(--surface);border:1px solid var(--border);border-radius:8px;color:var(--text);cursor:pointer;font-size:0.88rem">Cancelar</button>
            <button onclick="ejecutarBorrarCuenta()" style="flex:1;padding:0.65rem;background:#ef444420;border:1px solid #ef444440;border-radius:8px;color:#ef4444;cursor:pointer;font-size:0.88rem;font-weight:600">Eliminar</button>
          </div>
        </div>
      </div>
    </div>
    <!-- Modal confirmar eliminar usuario -->
    <div class="modal-overlay oculto" id="modal-eliminar-usuario">
      <div class="modal-expandido-inner" style="max-width:360px">
        <div style="padding:2rem;text-align:center">
          <div style="width:48px;height:48px;border-radius:50%;background:#ef444420;border:1px solid #ef444440;display:flex;align-items:center;justify-content:center;margin:0 auto 1rem">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
          </div>
          <div style="font-family:'Bebas Neue',cursive;font-size:1.3rem;letter-spacing:2px;margin-bottom:0.5rem">ELIMINAR USUARIO</div>
          <div id="eliminar-usuario-msg" style="font-size:0.85rem;color:var(--muted);margin-bottom:1.5rem"></div>
          <div style="display:flex;gap:0.75rem">
            <button onclick="cerrarModalEliminarUsuario()" style="flex:1;padding:0.65rem;background:var(--surface);border:1px solid var(--border);border-radius:8px;color:var(--text);cursor:pointer;font-size:0.88rem">Cancelar</button>
            <button onclick="ejecutarEliminarUsuario()" style="flex:1;padding:0.65rem;background:#ef444420;border:1px solid #ef444440;border-radius:8px;color:#ef4444;cursor:pointer;font-size:0.88rem;font-weight:600">Eliminar</button>
          </div>
        </div>
      </div>
    </div>`;

    // Insertar botón en el header o en la topbar del index
    const contenedor = document.querySelector("header") || document.querySelector(".home-topbar");
    if (contenedor) {
        const div = document.createElement("div");
        div.innerHTML = btnHTML;
        contenedor.appendChild(div.firstElementChild);
    }

    // Insertar modales al final del body
    document.body.insertAdjacentHTML("beforeend", modalesHTML);

    // Asociar cada <label> con su input (accesibilidad)
    document.querySelectorAll("#modal-auth label, #modal-cuenta label").forEach(l => {
        if (l.htmlFor) return;
        const inp = l.parentElement.querySelector("input");
        if (inp?.id) l.htmlFor = inp.id;
    });

    // Llamar actualizarBtnSesion ahora que el HTML ya está en el DOM
    if (typeof actualizarBtnSesion === "function") actualizarBtnSesion();
})();