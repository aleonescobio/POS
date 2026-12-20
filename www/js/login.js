/**
 * /js/login.js
 * Login por alias + PIN/clave con bloqueo a los 3 intentos y redirección a inicio.html.
 */
(() => {
  const MAX_ATTEMPTS = 3;
  const LOCK_DURATION_MS = 5 * 60 * 1000; // 5 minutos
  const LOCK_STORAGE_KEY = 'pos_login_locks_v1';
  const SESSION_STORAGE_KEY = 'pos-sesion-activa';

  const state = {
    users: [],
    pin: '',
    mode: 'pin', // 'pin' | 'password'
    lockTimer: null
  };

  function normalizeAlias(val) {
    return String(val || '').trim().toLowerCase();
  }

  function readLocks() {
    try {
      return JSON.parse(localStorage.getItem(LOCK_STORAGE_KEY) || '{}') || {};
    } catch (_) {
      return {};
    }
  }

  function writeLocks(locks) {
    localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(locks));
  }

  function getLockState(alias) {
    const key = normalizeAlias(alias) || '__GLOBAL__';
    const locks = readLocks();
    const entry = locks[key] || { attempts: 0, lockedUntil: 0 };
    const now = Date.now();
    if (entry.lockedUntil && entry.lockedUntil <= now) {
      entry.attempts = 0;
      entry.lockedUntil = 0;
      locks[key] = entry;
      writeLocks(locks);
    }
    return { key, ...entry, isLocked: entry.lockedUntil > now };
  }

  function recordFailedAttempt(alias) {
    const info = getLockState(alias);
    const locks = readLocks();
    const attempts = (info.attempts || 0) + 1;
    const lockedUntil = attempts >= MAX_ATTEMPTS ? Date.now() + LOCK_DURATION_MS : 0;
    locks[info.key] = { attempts, lockedUntil };
    writeLocks(locks);
    return { attempts, lockedUntil, isLocked: lockedUntil > 0 };
  }

  function clearAttempts(alias) {
    const info = getLockState(alias);
    const locks = readLocks();
    delete locks[info.key];
    writeLocks(locks);
  }

  function formatRemaining(ms) {
    const totalSec = Math.max(1, Math.ceil(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return min > 0 ? `${min}m ${String(sec).padStart(2, '0')}s` : `${sec}s`;
  }

  function setStatus(msg, isOk = false) {
    const el = document.getElementById('loginStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.classList.toggle('is-ok', Boolean(isOk));
  }

  function renderPinDots() {
    const dots = document.querySelectorAll('#pinSection .pin-dot');
    dots.forEach((dot, idx) => {
      dot.classList.toggle('is-filled', idx < state.pin.length);
    });
  }

  function syncLockUi() {
    const alias = document.getElementById('loginAlias')?.value || '';
    const info = getLockState(alias);
    const disabled = info.isLocked;

    document.querySelectorAll('#keypad button').forEach((b) => { b.disabled = disabled; });
    const passInput = document.getElementById('loginPassword');
    const passBtn = document.getElementById('btnSubmitPassword');
    if (passInput) passInput.disabled = disabled;
    if (passBtn) passBtn.disabled = disabled;

    const resetBtn = document.getElementById('btnResetLock');
    if (resetBtn) resetBtn.style.display = disabled ? 'inline' : 'none';

    if (disabled) {
      const rem = formatRemaining(info.lockedUntil - Date.now());
      setStatus(`Usuario bloqueado tras ${MAX_ATTEMPTS} intentos. Reintenta en ${rem}.`, false);
      if (!state.lockTimer) {
        state.lockTimer = setInterval(() => {
          const check = getLockState(document.getElementById('loginAlias')?.value || '');
          if (!check.isLocked) {
            clearInterval(state.lockTimer);
            state.lockTimer = null;
            syncLockUi();
            setStatus('', false);
          } else {
            setStatus(`Usuario bloqueado tras ${MAX_ATTEMPTS} intentos. Reintenta en ${formatRemaining(check.lockedUntil - Date.now())}.`, false);
          }
        }, 1000);
      }
    } else if (state.lockTimer) {
      clearInterval(state.lockTimer);
      state.lockTimer = null;
    }
  }

  async function loadUsers() {
    if (window.DemoSeed?.seedIfEmpty) {
      await DemoSeed.seedIfEmpty(['usuarios']);
    }
    state.users = window.DataService ? await DataService.getCollection('usuarios') : [];

    const dl = document.getElementById('aliasSuggestions');
    if (dl) {
      dl.innerHTML = state.users
        .filter((u) => u.usuario)
        .map((u) => `<option value="${String(u.usuario).replace(/"/g, '&quot;')}"></option>`)
        .join('');
    }
  }

  function verifyCredential(user, secret) {
    if (!user || Number(user.activo) === 0) return false;
    const input = String(secret || '').trim();
    if (!input) return false;
    const pinMatch = user.pin !== undefined && user.pin !== null && String(user.pin).trim() === input;
    const passMatch = user.clave !== undefined && String(user.clave) === input;
    const altPassMatch = user.password !== undefined && String(user.password) === input;
    return pinMatch || passMatch || altPassMatch;
  }

  function attemptLogin(secret) {
    const aliasInput = document.getElementById('loginAlias');
    const alias = normalizeAlias(aliasInput?.value);

    if (!alias) {
      setStatus('Escribe el alias del usuario.', false);
      aliasInput?.focus();
      return;
    }

    const lockInfo = getLockState(alias);
    if (lockInfo.isLocked) {
      syncLockUi();
      return;
    }

    const user = state.users.find((u) => normalizeAlias(u.usuario) === alias);
    if (user && verifyCredential(user, secret)) {
      clearAttempts(alias);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
        id: user.id,
        nombre: user.nombre || user.usuario,
        usuario: user.usuario,
        rol: user.rol || 'Cajero',
        roleCode: user.roleCode || '',
        loggedAt: new Date().toISOString()
      }));
      setStatus(`Bienvenido, ${user.nombre || user.usuario}. Redirigiendo...`, true);
      setTimeout(() => {
        window.location.href = 'inicio.html';
      }, 350);
      return;
    }

    state.pin = '';
    renderPinDots();
    const updated = recordFailedAttempt(alias);
    if (updated.isLocked) {
      syncLockUi();
    } else {
      const left = MAX_ATTEMPTS - updated.attempts;
      setStatus(`Alias, clave o PIN incorrecto. Te quedan ${left} ${left === 1 ? 'intento' : 'intentos'}.`, false);
    }
  }

  function switchMode(mode) {
    state.mode = mode;
    const isPin = mode === 'pin';
    document.getElementById('tabPin')?.classList.toggle('is-active', isPin);
    document.getElementById('tabPassword')?.classList.toggle('is-active', !isPin);
    document.getElementById('tabPin')?.setAttribute('aria-selected', String(isPin));
    document.getElementById('tabPassword')?.setAttribute('aria-selected', String(!isPin));
    document.getElementById('pinSection').style.display = isPin ? 'block' : 'none';
    document.getElementById('passwordSection').style.display = isPin ? 'none' : 'block';
    setStatus('', false);
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btnTheme')?.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      localStorage.setItem('pos-tema', isDark ? 'oscuro' : 'claro');
    });

    document.getElementById('loginAlias')?.addEventListener('input', () => {
      setStatus('', false);
      syncLockUi();
    });

    document.getElementById('tabPin')?.addEventListener('click', () => switchMode('pin'));
    document.getElementById('tabPassword')?.addEventListener('click', () => switchMode('password'));

    document.querySelectorAll('#keypad button[data-digit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.pin.length >= 8) return;
        state.pin += btn.dataset.digit;
        renderPinDots();
        setStatus('', false);
      });
    });

    document.getElementById('btnClearPin')?.addEventListener('click', () => {
      state.pin = state.pin.slice(0, -1);
      renderPinDots();
    });

    document.getElementById('btnSubmitPin')?.addEventListener('click', () => {
      attemptLogin(state.pin);
    });

    document.getElementById('passwordSection')?.addEventListener('submit', (e) => {
      e.preventDefault();
      attemptLogin(document.getElementById('loginPassword')?.value || '');
    });

    document.getElementById('btnResetLock')?.addEventListener('click', () => {
      clearAttempts(document.getElementById('loginAlias')?.value || '');
      syncLockUi();
      setStatus('Bloqueo restablecido.', true);
    });

    loadUsers()
      .then(syncLockUi)
      .catch((err) => {
        console.error('Error cargando usuarios para login:', err);
        setStatus('No se pudieron cargar los usuarios.', false);
      });
  });
})();