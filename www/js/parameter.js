/**
 * /js/parameter.js
 * Administración de `parameter` y `window.ParameterService` vía DataService + DemoSeed.
 */
(() => {
  const VALID_TYPES = ['string', 'number', 'boolean', 'json'];
  const state = { params: [], search: '', typeFilter: 'ALL', roleFilter: 'ALL' };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeType(t) {
    const clean = String(t || 'string').trim().toLowerCase();
    return VALID_TYPES.includes(clean) ? clean : 'string';
  }

  function normalizeRoles(raw) {
    let arr = [];
    if (Array.isArray(raw)) arr = raw;
    else if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) arr = parsed;
        } catch (_) { arr = trimmed.split(','); }
      } else if (trimmed) arr = trimmed.split(',');
    }
    const unique = Array.from(new Set(arr.map((r) => String(r || '').trim()).filter(Boolean)));
    return unique.length ? unique : ['Admin'];
  }

  function castValue(tipo, rawValor) {
    const t = normalizeType(tipo);
    const str = rawValor == null ? '' : String(rawValor);
    if (t === 'number') return Number.isFinite(Number(str)) ? Number(str) : 0;
    if (t === 'boolean') return str === 'true' || str === '1' || rawValor === true;
    if (t === 'json') {
      try { return JSON.parse(str); } catch (_) { return null; }
    }
    return str;
  }

  async function ensureLoaded() {
    if (window.DemoSeed?.seedIfEmpty) {
      await DemoSeed.seedIfEmpty(['parameter']);
    }
    const raw = window.DataService ? await DataService.getCollection('parameter') : [];
    state.params = raw.map((p, idx) => ({
      id: p.id ?? idx + 1,
      variable: String(p.variable || '').trim().toUpperCase(),
      tipo: normalizeType(p.tipo),
      valor: p.valor == null ? '' : String(p.valor),
      descripcion: String(p.descripcion || ''),
      roles_accesos: normalizeRoles(p.roles_accesos)
    }));
  }

  async function saveParams() {
    if (!window.DataService) return;
    await DataService.saveCollection('parameter', state.params);
  }

  window.ParameterService = {
    async list() {
      await ensureLoaded();
      return state.params.map((p) => ({ ...p, roles_accesos: p.roles_accesos.slice() }));
    },
    async get(variable, fallback = undefined) {
      await ensureLoaded();
      const key = String(variable || '').trim().toUpperCase();
      const row = state.params.find((p) => p.variable === key);
      if (!row || row.valor === '') return fallback;
      const val = castValue(row.tipo, row.valor);
      return val === null && fallback !== undefined ? fallback : val;
    },
    async hasRoleAccess(variable, role) {
      await ensureLoaded();
      const row = state.params.find((p) => p.variable === String(variable || '').trim().toUpperCase());
      return row ? row.roles_accesos.includes(String(role || '').trim()) : false;
    }
  };

  function getFilteredParams() {
    const q = state.search.trim().toLowerCase();
    return state.params.filter((p) => {
      if (state.typeFilter !== 'ALL' && p.tipo !== state.typeFilter) return false;
      if (state.roleFilter !== 'ALL' && !p.roles_accesos.includes(state.roleFilter)) return false;
      if (q) {
        const hay = `${p.variable} ${p.tipo} ${p.valor} ${p.descripcion} ${p.roles_accesos.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis() {
    const tipoRow = state.params.find((p) => p.variable === 'COMISION_GENERICA_TIPO');
    const valRow = state.params.find((p) => p.variable === 'COMISION_GENERICA_VALOR');
    const syncRow = state.params.find((p) => p.variable === 'SYNC_NUBE_HABILITADA');
    const typesSet = new Set(state.params.map((p) => p.tipo));

    let commLabel = '—';
    if (valRow) {
      const n = Number(valRow.valor) || 0;
      commLabel = (tipoRow?.valor || 'PCT').toUpperCase() === 'MONTO' ? `$${n.toFixed(2)}` : `${n.toFixed(2)}%`;
    }
    const syncOn = syncRow ? castValue('boolean', syncRow.valor) : false;

    document.getElementById('kpiTotalParams').textContent = state.params.length;
    document.getElementById('kpiGenericComm').textContent = commLabel;
    const syncEl = document.getElementById('kpiSyncStatus');
    syncEl.textContent = syncOn ? 'Activa' : 'Inactiva';
    syncEl.className = `kpi-val ${syncOn ? 'text-green' : 'muted'}`;
    document.getElementById('kpiTypesCount').textContent = typesSet.size;
  }

  function renderTable() {
    const rows = getFilteredParams();
    const tbody = document.getElementById('paramsTableBody');
    const lblCount = document.getElementById('lblResultCount');
    if (lblCount) lblCount.textContent = `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center; padding:1.5rem;">No hay parámetros con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((p) => {
        const displayVal = p.valor === '' ? '<span class="muted" style="font-weight:500;">(vacío)</span>' : escapeHtml(p.valor);
        const rolesHtml = p.roles_accesos.map((r) => `<span class="role-chip">${escapeHtml(r)}</span>`).join('');
        return `
          <tr>
            <td><code class="var-code">${escapeHtml(p.variable)}</code></td>
            <td><span class="pill pill-type">${escapeHtml(p.tipo)}</span></td>
            <td><div class="val-preview num" title="${escapeHtml(p.valor)}">${displayVal}</div></td>
            <td class="muted" style="max-width:280px;">${escapeHtml(p.descripcion || '—')}</td>
            <td><div class="roles-wrap">${rolesHtml}</div></td>
            <td>
              <div class="row-actions">
                <button class="btn btn-sm" type="button" data-edit-id="${p.id}">Editar</button>
                <button class="btn btn-sm btn-danger-soft" type="button" data-delete-id="${p.id}">Eliminar</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function syncValorInputByType(tipo, currentRaw = '') {
    const t = normalizeType(tipo);
    const textWrap = document.getElementById('paramValorTextWrap');
    const jsonWrap = document.getElementById('paramValorJsonWrap');
    const boolWrap = document.getElementById('paramValorBoolWrap');
    const textInput = document.getElementById('paramValor');
    const jsonInput = document.getElementById('paramValorJson');
    const boolInput = document.getElementById('paramValorBool');

    textWrap.style.display = 'none';
    jsonWrap.style.display = 'none';
    boolWrap.style.display = 'none';

    if (t === 'boolean') {
      boolWrap.style.display = 'flex';
      boolInput.checked = castValue('boolean', currentRaw);
    } else if (t === 'json') {
      jsonWrap.style.display = 'flex';
      jsonInput.value = currentRaw || '{\n  \n}';
    } else if (t === 'number') {
      textWrap.style.display = 'flex';
      textInput.type = 'number';
      textInput.step = 'any';
      textInput.value = currentRaw !== '' ? currentRaw : '0';
    } else {
      textWrap.style.display = 'flex';
      textInput.type = 'text';
      textInput.removeAttribute('step');
      textInput.value = currentRaw;
    }
  }

  function setSelectedRoles(roles) {
    const set = new Set(normalizeRoles(roles));
    document.querySelectorAll('#paramRolesPicker input[type="checkbox"]').forEach((chk) => { chk.checked = set.has(chk.value); });
  }

  function getSelectedRoles() {
    const selected = Array.from(document.querySelectorAll('#paramRolesPicker input[type="checkbox"]:checked')).map((chk) => chk.value);
    return selected.length ? selected : ['Admin'];
  }

  function openModal(item = null) {
    document.getElementById('paramModalTitle').textContent = item ? 'Editar parámetro' : 'Nuevo parámetro';
    document.getElementById('paramId').value = item ? item.id : '';
    const varInput = document.getElementById('paramVariable');
    varInput.value = item ? item.variable : '';
    varInput.readOnly = Boolean(item);
    const tipo = item ? normalizeType(item.tipo) : 'string';
    document.getElementById('paramTipo').value = tipo;
    document.getElementById('paramDescripcion').value = item ? item.descripcion : '';
    setSelectedRoles(item ? item.roles_accesos : ['Admin']);
    syncValorInputByType(tipo, item ? item.valor : '');
    document.getElementById('paramModal').classList.add('is-open');
    (item ? document.getElementById('paramValor') : varInput).focus();
  }

  function closeModal() {
    document.getElementById('paramModal').classList.remove('is-open');
  }

  async function refresh() {
    await ensureLoaded();
    renderKpis();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btnTheme')?.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      localStorage.setItem('pos-tema', isDark ? 'oscuro' : 'claro');
    });
    document.getElementById('btnRefresh')?.addEventListener('click', () => refresh().catch(console.error));
    document.getElementById('btnNewParam')?.addEventListener('click', () => openModal(null));
    document.getElementById('btnCloseParamModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCancelParamModal')?.addEventListener('click', closeModal);
    document.getElementById('paramTipo')?.addEventListener('change', (e) => {
      const currentVal = e.target.value === 'boolean' ? String(document.getElementById('paramValorBool').checked) : e.target.value === 'json' ? document.getElementById('paramValorJson').value : document.getElementById('paramValor').value;
      syncValorInputByType(e.target.value, currentVal);
    });
    document.getElementById('txtSearchParam')?.addEventListener('input', (e) => { state.search = e.target.value; renderTable(); });
    document.getElementById('filterType')?.addEventListener('change', (e) => { state.typeFilter = e.target.value; renderTable(); });
    document.getElementById('filterRole')?.addEventListener('change', (e) => { state.roleFilter = e.target.value; renderTable(); });

    document.getElementById('paramsTableBody')?.addEventListener('click', async (e) => {
      const editBtn = e.target.closest('button[data-edit-id]');
      if (editBtn) {
        const p = state.params.find((x) => String(x.id) === String(editBtn.dataset.editId));
        if (p) openModal(p);
        return;
      }
      const delBtn = e.target.closest('button[data-delete-id]');
      if (delBtn) {
        const idStr = String(delBtn.dataset.deleteId);
        const p = state.params.find((x) => String(x.id) === idStr);
        if (!p || !confirm(`¿Eliminar el parámetro "${p.variable}"?`)) return;
        state.params = state.params.filter((x) => String(x.id) !== idStr);
        await saveParams();
        renderKpis();
        renderTable();
      }
    });

    document.getElementById('paramForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const idVal = document.getElementById('paramId').value;
      const variable = document.getElementById('paramVariable').value.trim().toUpperCase().replace(/\s+/g, '_');
      const tipo = normalizeType(document.getElementById('paramTipo').value);
      const descripcion = document.getElementById('paramDescripcion').value.trim();
      const roles_accesos = getSelectedRoles();
      if (!variable) return;

      let valor = '';
      if (tipo === 'boolean') valor = document.getElementById('paramValorBool').checked ? 'true' : 'false';
      else if (tipo === 'json') {
        const rawJson = document.getElementById('paramValorJson').value.trim();
        if (rawJson) {
          try { valor = JSON.stringify(JSON.parse(rawJson)); } catch (_) { alert('El valor JSON no es válido.'); return; }
        }
      } else if (tipo === 'number') {
        const rawNum = document.getElementById('paramValor').value.trim();
        valor = rawNum === '' || !Number.isFinite(Number(rawNum)) ? '0' : String(Number(rawNum));
      } else valor = document.getElementById('paramValor').value;

      if (idVal) {
        const idx = state.params.findIndex((x) => String(x.id) === String(idVal));
        if (idx !== -1) state.params[idx] = { ...state.params[idx], tipo, valor, descripcion, roles_accesos };
      } else {
        if (state.params.some((x) => x.variable === variable)) { alert(`La variable "${variable}" ya existe.`); return; }
        const nextId = state.params.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        state.params.push({ id: nextId, variable, tipo, valor, descripcion, roles_accesos });
      }

      await saveParams();
      closeModal();
      renderKpis();
      renderTable();
    });

    refresh().catch((err) => console.error('Error cargando parámetros:', err));
  });
})();