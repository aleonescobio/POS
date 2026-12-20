/**
 * /js/usuarios.js
 * Administración de usuarios del POS con roles: Admin, Manager, Jefe de turno y Cajero.
 * Persiste en pos_sqlite_fallback_v1.usuarios (y mantiene sincronizado SqliteDb si está disponible).
 */
(() => {
  const ROLES = ['Admin', 'Manager', 'Jefe de turno', 'Cajero'];

  const DEFAULT_USERS = [
    { id: 1, nombre: 'Administrador General', usuario: 'admin', rol: 'Admin', pin: '1111', telefono: '', activo: 1 },
    { id: 2, nombre: 'Laura Gómez', usuario: 'lgomez', rol: 'Manager', pin: '2222', telefono: '', activo: 1 },
    { id: 3, nombre: 'Roberto Díaz', usuario: 'rdiaz', rol: 'Jefe de turno', pin: '3333', telefono: '', activo: 1 },
    { id: 4, nombre: 'Sofía Pérez', usuario: 'sperez', rol: 'Cajero', pin: '4444', telefono: '', activo: 1 }
  ];

  const state = {
    users: [],
    search: '',
    role: 'ALL',
    status: 'ALL'
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeRole(rol) {
    const clean = String(rol || '').trim().toLowerCase();
    if (clean === 'admin' || clean === 'administrador') return 'Admin';
    if (clean === 'manager' || clean === 'gerente') return 'Manager';
    if (clean === 'jefe de turno' || clean === 'jefe_turno' || clean === 'supervisor') return 'Jefe de turno';
    if (clean === 'cajero' || clean === 'cashier') return 'Cajero';
    return ROLES.includes(rol) ? rol : 'Cajero';
  }

  function roleBadgeClass(rol) {
    const r = normalizeRole(rol);
    if (r === 'Admin') return 'role-admin';
    if (r === 'Manager') return 'role-manager';
    if (r === 'Jefe de turno') return 'role-jefe-turno';
    return 'role-cajero';
  }

  function readStore() {
    const raw = localStorage.getItem('pos_sqlite_fallback_v1');
    return raw ? JSON.parse(raw) : {};
  }

  function writeStore(store) {
    localStorage.setItem('pos_sqlite_fallback_v1', JSON.stringify(store));
  }

  async function loadUsers() {
    if (window.SqliteDb && typeof SqliteDb.init === 'function') {
      try {
        await SqliteDb.init();
      } catch (_) {}
    }

    const store = readStore();
    if (!Array.isArray(store.usuarios) || store.usuarios.length === 0) {
      store.usuarios = DEFAULT_USERS.slice();
      writeStore(store);
    }

    state.users = store.usuarios.map((u, idx) => ({
      id: u.id ?? idx + 1,
      nombre: u.nombre || '',
      usuario: u.usuario || '',
      rol: normalizeRole(u.rol),
      pin: u.pin || '',
      telefono: u.telefono || '',
      activo: Number(u.activo) === 0 ? 0 : 1
    }));
  }

  function saveUsers() {
    const store = readStore();
    store.usuarios = state.users.slice();
    writeStore(store);
  }

  function getFilteredUsers() {
    const q = state.search.trim().toLowerCase();
    return state.users.filter((u) => {
      if (state.role !== 'ALL' && normalizeRole(u.rol) !== state.role) return false;
      if (state.status !== 'ALL' && String(u.activo) !== state.status) return false;
      if (q) {
        const hay = `${u.nombre} ${u.usuario} ${u.rol} ${u.telefono}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis() {
    const total = state.users.length;
    const active = state.users.filter((u) => u.activo === 1).length;
    const leads = state.users.filter((u) => u.rol === 'Jefe de turno' || u.rol === 'Manager').length;
    const cashiers = state.users.filter((u) => u.rol === 'Cajero').length;

    document.getElementById('kpiTotalUsers').textContent = total;
    document.getElementById('kpiActiveUsers').textContent = active;
    document.getElementById('kpiLeadsCount').textContent = leads;
    document.getElementById('kpiCashiersCount').textContent = cashiers;
  }

  function renderTable() {
    const rows = getFilteredUsers();
    const tbody = document.getElementById('usersTableBody');
    const lblCount = document.getElementById('lblResultCount');
    if (lblCount) lblCount.textContent = `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center; padding:1.5rem;">No se encontraron usuarios con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((u) => {
        const isActive = u.activo === 1;
        return `
          <tr>
            <td>
              <div style="font-weight:700;">${escapeHtml(u.nombre)}</div>
              ${u.telefono ? `<div class="muted" style="font-size:0.78rem;">${escapeHtml(u.telefono)}</div>` : ''}
            </td>
            <td class="muted">${escapeHtml(u.usuario)}</td>
            <td><span class="role-badge ${roleBadgeClass(u.rol)}">${escapeHtml(u.rol)}</span></td>
            <td class="num muted">${u.pin ? '••••' : '—'}</td>
            <td>
              <span class="status-pill ${isActive ? 'status-on' : 'status-off'}">
                ${isActive ? '● Activo' : '● Inactivo'}
              </span>
            </td>
            <td>
              <div class="row-actions">
                <button class="btn btn-sm" type="button" data-edit-id="${u.id}">Editar</button>
                <button class="btn btn-sm" type="button" data-toggle-id="${u.id}">${isActive ? 'Desactivar' : 'Activar'}</button>
                <button class="btn btn-sm btn-danger-soft" type="button" data-delete-id="${u.id}">Eliminar</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function openModal(user = null) {
    document.getElementById('userModalTitle').textContent = user ? 'Editar usuario' : 'Nuevo usuario';
    document.getElementById('userId').value = user ? user.id : '';
    document.getElementById('userNombre').value = user ? user.nombre : '';
    document.getElementById('userLogin').value = user ? user.usuario : '';
    document.getElementById('userRol').value = user ? normalizeRole(user.rol) : 'Cajero';
    document.getElementById('userPin').value = user ? user.pin : '';
    document.getElementById('userTelefono').value = user ? user.telefono : '';
    document.getElementById('userActivo').checked = user ? user.activo === 1 : true;
    document.getElementById('userModal').classList.add('is-open');
    document.getElementById('userNombre').focus();
  }

  function closeModal() {
    document.getElementById('userModal').classList.remove('is-open');
  }

  async function refresh() {
    await loadUsers();
    renderKpis();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btnTheme')?.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      localStorage.setItem('pos-tema', isDark ? 'oscuro' : 'claro');
    });

    document.getElementById('btnRefresh')?.addEventListener('click', () => {
      refresh().catch(console.error);
    });

    document.getElementById('btnNewUser')?.addEventListener('click', () => openModal(null));
    document.getElementById('btnCloseUserModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCancelUserModal')?.addEventListener('click', closeModal);

    document.getElementById('txtSearchUser')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderTable();
    });

    document.getElementById('filterRole')?.addEventListener('change', (e) => {
      state.role = e.target.value;
      renderTable();
    });

    document.getElementById('filterStatus')?.addEventListener('change', (e) => {
      state.status = e.target.value;
      renderTable();
    });

    document.getElementById('usersTableBody')?.addEventListener('click', (e) => {
      const editBtn = e.target.closest('button[data-edit-id]');
      if (editBtn) {
        const u = state.users.find((x) => String(x.id) === String(editBtn.dataset.editId));
        if (u) openModal(u);
        return;
      }

      const toggleBtn = e.target.closest('button[data-toggle-id]');
      if (toggleBtn) {
        const u = state.users.find((x) => String(x.id) === String(toggleBtn.dataset.toggleId));
        if (u) {
          u.activo = u.activo === 1 ? 0 : 1;
          saveUsers();
          renderKpis();
          renderTable();
        }
        return;
      }

      const delBtn = e.target.closest('button[data-delete-id]');
      if (delBtn) {
        const idStr = String(delBtn.dataset.deleteId);
        const u = state.users.find((x) => String(x.id) === idStr);
        if (!u) return;
        if (!confirm(`¿Eliminar al usuario "${u.nombre}"?`)) return;
        state.users = state.users.filter((x) => String(x.id) !== idStr);
        saveUsers();
        renderKpis();
        renderTable();
      }
    });

    document.getElementById('userForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const idVal = document.getElementById('userId').value;
      const nombre = document.getElementById('userNombre').value.trim();
      const usuario = document.getElementById('userLogin').value.trim();
      const rol = normalizeRole(document.getElementById('userRol').value);
      const pin = document.getElementById('userPin').value.trim();
      const telefono = document.getElementById('userTelefono').value.trim();
      const activo = document.getElementById('userActivo').checked ? 1 : 0;

      if (!nombre || !usuario) return;

      if (idVal) {
        const idx = state.users.findIndex((x) => String(x.id) === String(idVal));
        if (idx !== -1) {
          state.users[idx] = {
            ...state.users[idx],
            nombre,
            usuario,
            rol,
            pin,
            telefono,
            activo
          };
        }
      } else {
        const nextId = state.users.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        state.users.push({
          id: nextId,
          nombre,
          usuario,
          rol,
          pin,
          telefono,
          activo
        });
      }

      saveUsers();
      closeModal();
      renderKpis();
      renderTable();
    });

    refresh().catch((err) => console.error('Error cargando usuarios:', err));
  });
})();