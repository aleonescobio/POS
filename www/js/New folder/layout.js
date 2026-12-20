const MENU_ITEMS = [
  { id: 'inicio', label: 'Inicio', icon: '🏠', href: './inicio.html' },
  { id: 'vender', label: 'Vender', icon: '🛒', href: './vender.html' },
  { id: 'cuentas', label: 'Cuentas', icon: '🍽️', href: './cuentas.html' },
  { id: 'turno', label: 'Turno', icon: '🔄', href: './turno.html' },
  { id: 'ventas', label: 'Ventas', icon: '🧾', href: './ventas.html' },
  { id: 'clientes', label: 'Clientes', icon: '👥', href: './clientes.html' },
  { id: 'productos', label: 'Productos', icon: '📦', href: './productos.html' },
  { id: 'inventario', label: 'Inventario', icon: '📋', href: './inventario.html' },
  { id: 'fichas', label: 'Fichas de costo', icon: '🧮', href: './fichas.html' },
  { id: 'gastos', label: 'Gastos', icon: '💸', href: './gastos.html' },
  { id: 'ganancias', label: 'Ganancias', icon: '📈', href: './ganancias.html' },
  { id: 'cierre', label: 'Cierre del día', icon: '🧮', href: './cierre.html' },
  { id: 'estadisticas', label: 'Estadísticas', icon: '📊', href: './estadisticas.html' },
  { id: 'menuqr', label: 'Menú QR', icon: '📱', href: './menuqr.html' },
  { id: 'ajustes', label: 'Ajustes', icon: '⚙️', href: './ajustes.html' }
];

const SIDEBAR_STATE_KEY = 'smartbiz_sidebar_expanded';

function renderSidebar(activePageId, businessName = 'El Rincón', userRole = 'Carlos · Dueño') {
  const host = document.getElementById('sidebarHost');
  if (!host) return;

  const isExpanded = localStorage.getItem(SIDEBAR_STATE_KEY) === '1';

  const linksHtml = MENU_ITEMS.map((item) => {
    const activeClass = item.id === activePageId ? 'active' : '';
    return `
      <a class="sb-link ${activeClass}" href="${item.href}" title="${item.label}">
        <span class="sb-icon">${item.icon}</span>
        <span class="sb-label">${item.label}</span>
      </a>
    `;
  }).join('');

  host.innerHTML = `
    <aside id="sidebar" class="sidebar ${isExpanded ? 'expanded' : ''}" aria-label="Menú principal">
      <div class="sb-header">
        <button id="btnToggleSidebar" class="sb-toggle" type="button" title="Expandir / recoger menú" aria-label="Alternar menú">
          ☰
        </button>
        <div class="sb-brand">
          <strong>${businessName}</strong>
          <span>${userRole}</span>
        </div>
      </div>

      <nav class="sb-nav">
        ${linksHtml}
      </nav>

      <div class="sb-footer">
        <button id="btnLogout" class="sb-logout" type="button" title="Salir">
          <span class="sb-icon">↪️</span>
          <span class="sb-logout-label">Salir</span>
        </button>
      </div>
    </aside>
  `;

  const sidebar = document.getElementById('sidebar');
  document.getElementById('btnToggleSidebar').addEventListener('click', () => {
    const nextState = !sidebar.classList.contains('expanded');
    sidebar.classList.toggle('expanded', nextState);
    localStorage.setItem(SIDEBAR_STATE_KEY, nextState ? '1' : '0');
  });

  document.getElementById('btnLogout').addEventListener('click', () => {
    alert('Sesión cerrada (aquí conectaremos la pantalla de selección de usuario y PIN).');
  });
}