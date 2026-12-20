/**
 * /js/dashboard.js
 * Panel ejecutivo para dueños conectado a SqliteDb (SQLite nativo o fallback localStorage).
 */
(() => {
  const state = {
    days: 30,
    charts: {
      daily: null,
      hours: null,
      weekdays: null
    }
  };

  const moneyFmt = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  });

  function fmtMoney(val) {
    return moneyFmt.format(Number(val) || 0);
  }

  function fmtQty(val, unit = 'u') {
    const n = Number(val) || 0;
    const formatted = Number.isInteger(n) ? String(n) : n.toFixed(2);
    return `${formatted} ${unit}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getDateStr(daysOffset = 0) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function formatShortDate(isoDate) {
    const parts = String(isoDate || '').slice(0, 10).split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}`;
  }

  function formatFullDate(isoDate) {
    const parts = String(isoDate || '').slice(0, 10).split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  /**
   * Obtiene todos los registros desde SqliteDb.
   * Si el fallback de localStorage está activo, lee directo del store para soportar
   * consultas analíticas completas sin limitar el parser SQL simplificado.
   */
  async function fetchAllData() {
    await SqliteDb.init();
    const rawFallback = localStorage.getItem('pos_sqlite_fallback_v1');

    if (!window.Capacitor?.isNativePlatform?.() && rawFallback) {
      const store = JSON.parse(rawFallback);
      return {
        productos: Array.isArray(store.productos) ? store.productos : [],
        clientes: Array.isArray(store.clientes) ? store.clientes : [],
        tickets: Array.isArray(store.tickets) ? store.tickets : [],
        detalles: Array.isArray(store.ticket_detalles) ? store.ticket_detalles : [],
        pagos: Array.isArray(store.ticket_pagos) ? store.ticket_pagos : []
      };
    }

    const [productos, clientes, tickets, detalles, pagos] = await Promise.all([
      SqliteDb.query('SELECT * FROM productos'),
      SqliteDb.query('SELECT * FROM clientes'),
      SqliteDb.query('SELECT * FROM tickets'),
      SqliteDb.query('SELECT * FROM ticket_detalles'),
      SqliteDb.query('SELECT * FROM ticket_pagos')
    ]);

    return { productos, clientes, tickets, detalles, pagos };
  }

  function computeMetrics(data, days) {
    const todayStr = getDateStr(0);
    const startStr = getDateStr(-(days - 1));

    const validTicketsAll = data.tickets.filter((t) => t.estado === 'PAID');
    const pendingSyncCount = data.tickets.filter((t) => t.sync_status === 'PENDING').length;

    // Detalles y pagos indexados por id_ticket
    const detailsByTicket = new Map();
    for (const d of data.detalles) {
      const tid = Number(d.id_ticket);
      if (!detailsByTicket.has(tid)) detailsByTicket.set(tid, []);
      detailsByTicket.get(tid).push(d);
    }

    const paymentsByTicket = new Map();
    for (const p of data.pagos) {
      const tid = Number(p.id_ticket);
      if (!paymentsByTicket.has(tid)) paymentsByTicket.set(tid, []);
      paymentsByTicket.get(tid).push(p);
    }

    // --- Métricas de HOY ---
    const todayTickets = data.tickets.filter((t) => String(t.fecha_emision || '').startsWith(todayStr));
    const todayPaid = todayTickets.filter((t) => t.estado === 'PAID');
    const todayVoided = todayTickets.filter((t) => t.estado === 'VOIDED');

    let todaySales = 0;
    let todayDiscount = 0;
    let todayCost = 0;

    for (const t of todayPaid) {
      todaySales += Number(t.total) || 0;
      todayDiscount += Number(t.descuento) || 0;
      const items = detailsByTicket.get(Number(t.id)) || [];
      for (const item of items) {
        todayCost += (Number(item.costo_unitario) || 0) * (Number(item.cantidad) || 0);
      }
    }
    const todayProfit = todaySales - todayCost;

    // --- Métricas del PERIODO ---
    const periodTickets = validTicketsAll.filter((t) => {
      const d = String(t.fecha_emision || '').slice(0, 10);
      return d >= startStr && d <= todayStr;
    });

    let periodSales = 0;
    let periodCost = 0;
    let lastRate = 1;

    // Mapas para gráficos y tablas
    const dailyMap = new Map();
    for (let i = days - 1; i >= 0; i--) {
      const dStr = getDateStr(-i);
      dailyMap.set(dStr, { date: dStr, count: 0, sales: 0, profit: 0 });
    }

    const hourBuckets = Array.from({ length: 15 }, (_, idx) => ({
      hour: idx + 7, // 7h a 21h
      sales: 0
    }));

    const weekdayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const weekdaySales = [0, 0, 0, 0, 0, 0, 0];

    const methodMap = new Map();
    const currencyMap = new Map();
    const productAgg = new Map();

    for (const t of periodTickets) {
      const tTotal = Number(t.total) || 0;
      periodSales += tTotal;
      if (Number(t.tasa_cambio) > 0) lastRate = Number(t.tasa_cambio);

      const items = detailsByTicket.get(Number(t.id)) || [];
      let ticketCost = 0;

      for (const item of items) {
        const qty = Number(item.cantidad) || 0;
        const lineTotal = Number(item.total_linea) || (qty * (Number(item.precio_unitario) || 0));
        const lineCost = (Number(item.costo_unitario) || 0) * qty;
        ticketCost += lineCost;

        const pKey = String(item.id_producto || item.nombre_producto);
        if (!productAgg.has(pKey)) {
          productAgg.set(pKey, {
            nombre: item.nombre_producto || 'Producto',
            unidad: item.unidad || 'u',
            cantidad: 0,
            ingresos: 0,
            ganancia: 0
          });
        }
        const pRow = productAgg.get(pKey);
        pRow.cantidad += qty;
        pRow.ingresos += lineTotal;
        pRow.ganancia += lineTotal - lineCost;
      }

      periodCost += ticketCost;
      const ticketProfit = tTotal - ticketCost;

      // Por día
      const dayKey = String(t.fecha_emision || '').slice(0, 10);
      if (dailyMap.has(dayKey)) {
        const dObj = dailyMap.get(dayKey);
        dObj.count += 1;
        dObj.sales += tTotal;
        dObj.profit += ticketProfit;
      }

      // Por hora y día de semana
      const dt = new Date(String(t.fecha_emision || '').replace(' ', 'T'));
      if (!Number.isNaN(dt.getTime())) {
        const h = dt.getHours();
        const bucket = hourBuckets.find((b) => b.hour === h);
        if (bucket) bucket.sales += tTotal;
        weekdaySales[dt.getDay()] += tTotal;
      }

      // Pagos por método y moneda
      const tPagos = paymentsByTicket.get(Number(t.id)) || [];
      if (tPagos.length) {
        for (const p of tPagos) {
          const metodo = String(p.metodo_pago || 'Efectivo');
          const moneda = String(p.moneda || t.moneda_base || 'USD');
          const montoBase = Number(p.monto_base) || Number(p.monto) || 0;
          const montoOrig = Number(p.monto) || 0;

          methodMap.set(metodo, (methodMap.get(metodo) || 0) + montoBase);

          if (!currencyMap.has(moneda)) {
            currencyMap.set(moneda, { moneda, montoOriginal: 0, montoBase: 0, ops: 0 });
          }
          const cObj = currencyMap.get(moneda);
          cObj.montoOriginal += montoOrig;
          cObj.montoBase += montoBase;
          cObj.ops += 1;
        }
      } else {
        methodMap.set('Efectivo', (methodMap.get('Efectivo') || 0) + tTotal);
        const baseCur = t.moneda_base || 'USD';
        if (!currencyMap.has(baseCur)) {
          currencyMap.set(baseCur, { moneda: baseCur, montoOriginal: 0, montoBase: 0, ops: 0 });
        }
        const cObj = currencyMap.get(baseCur);
        cObj.montoOriginal += tTotal;
        cObj.montoBase += tTotal;
        cObj.ops += 1;
      }
    }

    // --- Inventario (solo productos activos con isStock = 1) ---
    const stockProducts = data.productos.filter(
      (p) => Number(p.activo) === 1 && (p.isStock == null || Number(p.isStock) === 1)
    );
    const outOfStock = stockProducts.filter((p) => (Number(p.stock) || 0) <= 0);
    const lowStock = stockProducts.filter((p) => {
      const s = Number(p.stock) || 0;
      const min = Number(p.stock_minimo) || 0;
      return s > 0 && min > 0 && s <= min;
    });

    let invCostValue = 0;
    let invRetailValue = 0;
    for (const p of stockProducts) {
      const s = Math.max(0, Number(p.stock) || 0);
      invCostValue += s * (Number(p.costo) || 0);
      invRetailValue += s * (Number(p.precio_venta) || 0);
    }

    // --- Clientes (predepósitos y crédito) ---
    const activeClients = data.clientes.filter((c) => Number(c.activo) === 1);
    const totalPrepaid = activeClients.reduce((acc, c) => acc + (Number(c.debito) || 0), 0);
    const creditClientsCount = activeClients.filter((c) => Number(c.allowCredit) === 1).length;

    // Reordenar semana de Lun a Dom
    const orderedWeekdays = [
      { label: 'Lun', sales: weekdaySales[1] },
      { label: 'Mar', sales: weekdaySales[2] },
      { label: 'Mié', sales: weekdaySales[3] },
      { label: 'Jue', sales: weekdaySales[4] },
      { label: 'Vie', sales: weekdaySales[5] },
      { label: 'Sáb', sales: weekdaySales[6] },
      { label: 'Dom', sales: weekdaySales[0] }
    ];

    return {
      todayStr,
      pendingSyncCount,
      today: {
        count: todayPaid.length,
        voided: todayVoided.length,
        sales: todaySales,
        discount: todayDiscount,
        profit: todayProfit,
        margin: todaySales > 0 ? (todayProfit / todaySales) * 100 : 0
      },
      period: {
        days,
        count: periodTickets.length,
        sales: periodSales,
        cost: periodCost,
        profit: periodSales - periodCost,
        avgTicket: periodTickets.length ? periodSales / periodTickets.length : 0,
        lastRate
      },
      dailySeries: Array.from(dailyMap.values()),
      hourBuckets,
      orderedWeekdays,
      methods: Array.from(methodMap.entries())
        .map(([name, total]) => ({ name, total }))
        .sort((a, b) => b.total - a.total),
      currencies: Array.from(currencyMap.values()).sort((a, b) => b.montoBase - a.montoBase),
      topProducts: Array.from(productAgg.values())
        .sort((a, b) => b.ingresos - a.ingresos)
        .slice(0, 10),
      inventory: {
        total: stockProducts.length,
        outOfStock,
        lowStock,
        costValue: invCostValue,
        retailValue: invRetailValue
      },
      clients: {
        totalPrepaid,
        creditClientsCount
      }
    };
  }

  function renderDashboard(m) {
    // Cabecera y Hoy
    document.getElementById('todayTitle').textContent = `Hoy · ${formatFullDate(m.todayStr)}`;
    document.getElementById('pendingSyncBadge').textContent =
      `● ${m.pendingSyncCount} ${m.pendingSyncCount === 1 ? 'ticket pendiente' : 'tickets pendientes'} de sync`;

    document.getElementById('kpiTodayCount').textContent = m.today.count;
    document.getElementById('kpiTodayVoided').textContent = `${m.today.voided} anuladas`;
    document.getElementById('kpiTodaySales').textContent = fmtMoney(m.today.sales);
    document.getElementById('kpiTodayDiscount').textContent = `Descuentos: ${fmtMoney(m.today.discount)}`;
    document.getElementById('kpiTodayProfit').textContent = fmtMoney(m.today.profit);
    document.getElementById('kpiTodayMargin').textContent = `Margen: ${m.today.margin.toFixed(1)}%`;

    document.getElementById('kpiClientPrepaid').textContent = fmtMoney(m.clients.totalPrepaid);
    document.getElementById('kpiClientCredit').textContent =
      `Crédito habilitado: ${m.clients.creditClientsCount} clientes`;

    // Periodo
    document.getElementById('lblPeriodSales').textContent = `Ventas · ${m.period.days} días`;
    document.getElementById('kpiPeriodSales').textContent = fmtMoney(m.period.sales);
    document.getElementById('kpiPeriodCount').textContent = `${m.period.count} ventas`;
    document.getElementById('kpiPeriodProfit').textContent = fmtMoney(m.period.profit);
    document.getElementById('kpiPeriodCost').textContent = `Costo mercancía: ${fmtMoney(m.period.cost)}`;
    document.getElementById('kpiAvgTicket').textContent = fmtMoney(m.period.avgTicket);
    document.getElementById('kpiLastRate').textContent = m.period.lastRate.toFixed(2);
    document.getElementById('kpiCurrenciesCount').textContent =
      `${m.currencies.length || 1} moneda(s) operadas`;

    // Métodos de pago
    const palette = ['#16a34a', '#326d9a', '#c25a21', '#7c3aed', '#0d9488'];
    const totalMethods = m.methods.reduce((s, x) => s + x.total, 0);
    document.getElementById('paymentsTotalBadge').textContent = `${fmtMoney(totalMethods)} base`;

    const stackedEl = document.getElementById('paymentStackedBar');
    const methodsListEl = document.getElementById('paymentMethodsList');

    if (!m.methods.length || totalMethods <= 0) {
      stackedEl.innerHTML = '';
      methodsListEl.innerHTML = `<p class="muted">Sin cobros registrados en este periodo.</p>`;
    } else {
      stackedEl.innerHTML = m.methods
        .map((item, i) => {
          const pct = (item.total / totalMethods) * 100;
          return `<div style="width:${pct.toFixed(2)}%; background:${palette[i % palette.length]};"></div>`;
        })
        .join('');

      methodsListEl.innerHTML = m.methods
        .map((item, i) => {
          const pct = Math.round((item.total / totalMethods) * 100);
          return `
            <div>
              <p class="muted" style="font-size:0.85rem;">
                <i class="dot" style="background:${palette[i % palette.length]};"></i>
                ${escapeHtml(item.name)} · ${pct}%
              </p>
              <p class="num" style="font-size:1.15rem; font-weight:700;">${fmtMoney(item.total)}</p>
            </div>
          `;
        })
        .join('');
    }

    // Monedas
    const curEl = document.getElementById('currenciesBreakdown');
    if (!m.currencies.length) {
      curEl.innerHTML = `<li class="muted">Sin movimientos en monedas todavía.</li>`;
    } else {
      curEl.innerHTML = m.currencies
        .map(
          (c) => `
          <li>
            <div>
              <strong>${escapeHtml(c.moneda)}</strong>
              <span class="muted" style="font-size:0.8rem; margin-left:6px;">(${c.ops} cobros)</span>
            </div>
            <div class="text-right">
              <strong class="num">${c.montoOriginal.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${escapeHtml(c.moneda)}</strong>
              <div class="muted num" style="font-size:0.78rem;">Base: ${fmtMoney(c.montoBase)}</div>
            </div>
          </li>
        `
        )
        .join('');
    }

    // Top productos
    const topBody = document.getElementById('topProductsBody');
    if (!m.topProducts.length) {
      topBody.innerHTML = `<tr><td colspan="4" class="muted" style="text-align:center; padding:1.5rem;">Aún no hay productos vendidos en este periodo.</td></tr>`;
    } else {
      const maxIncome = Math.max(...m.topProducts.map((p) => p.ingresos), 1);
      topBody.innerHTML = m.topProducts
        .map((p) => {
          const pct = (p.ingresos / maxIncome) * 100;
          return `
            <tr>
              <td>
                <div style="font-weight:600;">${escapeHtml(p.nombre)}</div>
                <div class="progress-track" style="max-width:11rem;">
                  <div class="progress-bar" style="width:${pct.toFixed(1)}%; background:#326d9a;"></div>
                </div>
              </td>
              <td class="num text-right">${fmtQty(p.cantidad, p.unidad)}</td>
              <td class="num text-right" style="font-weight:700;">${fmtMoney(p.ingresos)}</td>
              <td class="num text-right text-green" style="font-weight:600;">${fmtMoney(p.ganancia)}</td>
            </tr>
          `;
        })
        .join('');
    }

    // Inventario
    document.getElementById('invTotalCount').textContent = m.inventory.total;
    document.getElementById('invOutCount').textContent = m.inventory.outOfStock.length;
    document.getElementById('invLowCount').textContent = m.inventory.lowStock.length;
    document.getElementById('invValuation').innerHTML =
      `Valor del inventario: <b class="num">${fmtMoney(m.inventory.costValue)}</b> a costo · <b class="num">${fmtMoney(m.inventory.retailValue)}</b> a precio de venta.`;

    const alertsEl = document.getElementById('invAlertsList');
    const alerts = [
      ...m.inventory.outOfStock.map((p) => ({
        nombre: p.nombre,
        badge: `<span class="num text-red" style="font-weight:700;">Agotado</span>`
      })),
      ...m.inventory.lowStock.map((p) => ({
        nombre: p.nombre,
        badge: `<span class="num text-amber" style="font-weight:700;">${p.stock} ${escapeHtml(p.unidad || 'u')} (mín. ${p.stock_minimo})</span>`
      }))
    ].slice(0, 6);

    alertsEl.innerHTML = alerts.length
      ? alerts.map((a) => `<li><span>${escapeHtml(a.nombre)}</span>${a.badge}</li>`).join('')
      : `<li class="muted">Todo el inventario con stock está por encima del mínimo.</li>`;

    // Últimos días con actividad
    const recentDays = [...m.dailySeries]
      .filter((d) => d.count > 0)
      .reverse()
      .slice(0, 7);

    const recentBody = document.getElementById('recentDaysBody');
    recentBody.innerHTML = recentDays.length
      ? recentDays
          .map(
            (d) => `
            <tr>
              <td>${formatFullDate(d.date)}</td>
              <td class="num text-right">${d.count}</td>
              <td class="num text-right" style="font-weight:600;">${fmtMoney(d.sales)}</td>
              <td class="num text-right text-green" style="font-weight:600;">${fmtMoney(d.profit)}</td>
            </tr>
          `
          )
          .join('')
      : `<tr><td colspan="4" class="muted" style="text-align:center; padding:1.25rem;">Sin tickets registrados en el rango.</td></tr>`;

    renderCharts(m);
  }

  function renderCharts(m) {
    if (typeof Chart === 'undefined') return;
    const isDark = document.documentElement.classList.contains('dark');
    const tickColor = isDark ? 'rgba(226,232,240,0.75)' : 'rgba(15,23,42,0.65)';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';

    // 1. Gráfico Diario (Ventas vs Ganancia)
    const ctxDaily = document.getElementById('chartDaily');
    if (state.charts.daily) state.charts.daily.destroy();
    state.charts.daily = new Chart(ctxDaily, {
      type: 'line',
      data: {
        labels: m.dailySeries.map((d) => formatShortDate(d.date)),
        datasets: [
          {
            label: 'Ventas',
            data: m.dailySeries.map((d) => Number(d.sales.toFixed(2))),
            borderColor: '#326d9a',
            backgroundColor: 'rgba(50, 109, 154, 0.18)',
            fill: true,
            tension: 0.35,
            borderWidth: 2.5,
            pointRadius: 2
          },
          {
            label: 'Ganancia bruta',
            data: m.dailySeries.map((d) => Number(d.profit.toFixed(2))),
            borderColor: '#16a34a',
            backgroundColor: 'rgba(22, 163, 74, 0.16)',
            fill: true,
            tension: 0.35,
            borderWidth: 2.5,
            pointRadius: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: tickColor, maxTicksLimit: 12 }, grid: { color: gridColor } },
          y: {
            beginAtZero: true,
            ticks: { color: tickColor, callback: (v) => `$${v}` },
            grid: { color: gridColor }
          }
        }
      }
    });

    // 2. Gráfico Horas Pico
    const ctxHours = document.getElementById('chartHours');
    if (state.charts.hours) state.charts.hours.destroy();
    state.charts.hours = new Chart(ctxHours, {
      type: 'bar',
      data: {
        labels: m.hourBuckets.map((h) => `${h.hour}h`),
        datasets: [
          {
            label: 'Ventas ($)',
            data: m.hourBuckets.map((h) => Number(h.sales.toFixed(2))),
            backgroundColor: '#326d9a',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: tickColor }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: tickColor }, grid: { color: gridColor } }
        }
      }
    });

    // 3. Gráfico Días de la Semana
    const ctxWeek = document.getElementById('chartWeekdays');
    if (state.charts.weekdays) state.charts.weekdays.destroy();
    state.charts.weekdays = new Chart(ctxWeek, {
      type: 'bar',
      data: {
        labels: m.orderedWeekdays.map((w) => w.label),
        datasets: [
          {
            label: 'Ventas ($)',
            data: m.orderedWeekdays.map((w) => Number(w.sales.toFixed(2))),
            backgroundColor: '#16a34a',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: tickColor }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: tickColor }, grid: { color: gridColor } }
        }
      }
    });
  }

  /**
   * Genera ventas sintéticas de 30 días usando los productos que ya tengas cargados
   * en pos_sqlite_fallback_v1 para que puedas ver el dashboard completo de inmediato.
   */
  function seedDemoSalesInLocalStorage() {
    const raw = localStorage.getItem('pos_sqlite_fallback_v1');
    const store = raw ? JSON.parse(raw) : { categorias: [], productos: [], clientes: [] };
    const prods = Array.isArray(store.productos) && store.productos.length
      ? store.productos.filter((p) => Number(p.activo) === 1)
      : [
          { id: 1, nombre: 'Refresco 355 ml', unidad: 'UND', costo: 0.6, precio_venta: 1.5 },
          { id: 2, nombre: 'Pan suave', unidad: 'UND', costo: 0.35, precio_venta: 1.0 },
          { id: 3, nombre: 'Aceite 1 L', unidad: 'UND', costo: 2.1, precio_venta: 3.4 },
          { id: 4, nombre: 'Café 250 g', unidad: 'UND', costo: 1.8, precio_venta: 3.0 }
        ];

    const tickets = [];
    const detalles = [];
    const pagos = [];
    let tId = 1;
    let dId = 1;
    let pId = 1;

    for (let dayOffset = 29; dayOffset >= 0; dayOffset--) {
      const dateStr = getDateStr(-dayOffset);
      const countToday = 4 + Math.floor(Math.random() * 6);

      for (let k = 0; k < countToday; k++) {
        const hour = String(8 + Math.floor(Math.random() * 13)).padStart(2, '0');
        const min = String(Math.floor(Math.random() * 60)).padStart(2, '0');
        const p1 = prods[Math.floor(Math.random() * prods.length)];
        const qty1 = 1 + Math.floor(Math.random() * 4);
        const price1 = Number(p1.precio_venta) || 2.5;
        const cost1 = Number(p1.costo) || price1 * 0.65;
        const sub1 = qty1 * price1;

        tickets.push({
          id: tId,
          ticket_uid: `demo-t-${tId}`,
          numero_ticket: String(1000 + tId),
          device_id: 'TABLET-01',
          id_cliente: null,
          id_usuario: 1,
          moneda_base: 'USD',
          tasa_cambio: 320,
          subtotal: sub1,
          descuento: 0,
          impuesto: 0,
          total: sub1,
          total_convertido: sub1 * 320,
          estado: 'PAID',
          fecha_emision: `${dateStr} ${hour}:${min}:00`,
          sync_status: dayOffset === 0 ? 'PENDING' : 'SYNCED'
        });

        detalles.push({
          id: dId++,
          detalle_uid: `demo-d-${dId}`,
          id_ticket: tId,
          id_producto: p1.id,
          nombre_producto: p1.nombre,
          unidad: p1.unidad || 'UND',
          es_mayorista: 0,
          cantidad: qty1,
          precio_unitario: price1,
          costo_unitario: cost1,
          descuento_linea: 0,
          total_linea: sub1
        });

        const isTransfer = Math.random() < 0.36;
        const isCup = Math.random() < 0.45;
        pagos.push({
          id: pId++,
          pago_uid: `demo-p-${pId}`,
          id_ticket: tId,
          metodo_pago: isTransfer ? 'Transferencia' : 'Efectivo',
          moneda: isCup ? 'CUP' : 'USD',
          monto: isCup ? Number((sub1 * 320).toFixed(2)) : Number(sub1.toFixed(2)),
          tasa_aplicada: isCup ? 320 : 1,
          monto_base: Number(sub1.toFixed(2)),
          cambio_entregado: 0,
          pagado_en: `${dateStr} ${hour}:${min}:00`
        });

        tId += 1;
      }
    }

    store.tickets = tickets;
    store.ticket_detalles = detalles;
    store.ticket_pagos = pagos;
    localStorage.setItem('pos_sqlite_fallback_v1', JSON.stringify(store));
  }

  async function refresh() {
    const data = await fetchAllData();
    const metrics = computeMetrics(data, state.days);
    renderDashboard(metrics);
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.chip[data-days]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.chip[data-days]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.days = Number(btn.dataset.days) || 30;
        refresh().catch(console.error);
      });
    });

    document.getElementById('btnTheme')?.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      localStorage.setItem('pos-tema', isDark ? 'oscuro' : 'claro');
      refresh().catch(console.error);
    });

    document.getElementById('btnRefresh')?.addEventListener('click', () => {
      refresh().catch(console.error);
    });

    document.getElementById('btnLoadDemoData')?.addEventListener('click', () => {
      seedDemoSalesInLocalStorage();
      refresh().catch(console.error);
    });

    refresh().catch((err) => console.error('Error cargando dashboard:', err));
  });
})();