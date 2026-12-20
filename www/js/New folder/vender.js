document.addEventListener('DOMContentLoaded', function () {
  if (typeof renderSidebar === 'function') {
    renderSidebar('vender');
  }

  var CAT_PAGE_SIZE = 6;
  var catOffset = 0;

  var searchInput = document.getElementById('posSearch');
  var categoryPillsHost = document.getElementById('posCategoryPills');
  var btnCatPrev = document.getElementById('btnCatPrev');
  var btnCatNext = document.getElementById('btnCatNext');
  var productsGrid = document.getElementById('posProductsGrid');
  var cartItemsHost = document.getElementById('posCartItems');
  var cartCountBadge = document.getElementById('posCartCount');
  var cartTotalEl = document.getElementById('posCartTotal');
  var btnClearCart = document.getElementById('btnClearCart');
  var btnOpenCheckout = document.getElementById('btnOpenCheckout');

  var modeRetailBtn = document.getElementById('modeRetailBtn');
  var modeWholesaleBtn = document.getElementById('modeWholesaleBtn');

  // Elementos del modal de cobro multimoneda
  var posCobroModal = document.getElementById('posCobroModal');
  var btnCloseCobroPOS = document.getElementById('btnCloseCobroPOS');
  var btnCancelarCobroPOS = document.getElementById('btnCancelarCobroPOS');
  var btnConfirmarVentaPOS = document.getElementById('btnConfirmarVentaPOS');
  var btnAgregarEntrega = document.getElementById('btnAgregarEntrega');
  var txtMontoEntrega = document.getElementById('txtMontoEntrega');
  var sidebarCombos = document.getElementById('sidebarCombos');
  var lblTotalPagar = document.getElementById('lblTotalPagar');
  var tbodyPagos = document.getElementById('tbodyPagos');
  var lblSubtotal = document.getElementById('lblSubtotal');
  var ddlConversion = document.getElementById('ddlConversion');
  var txtConversionValor = document.getElementById('txtConversionValor');
  var boxBalance = document.getElementById('boxBalance');
  var lblEstadoTitulo = document.getElementById('lblEstadoTitulo');
  var lblEstadoMonto = document.getElementById('lblEstadoMonto');

  var POS_CURRENCIES = {
    MN: {
      label: 'MN',
      rate: 1,
      denominations: [5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 1]
    },
    USD: {
      label: 'USD',
      rate: 980,
      denominations: [100, 50, 20, 10, 1]
    },
    TX: {
      label: 'TX',
      rate: 1,
      denominations: []
    },
    ZELLE: {
      label: 'ZELLE',
      rate: 980,
      denominations: []
    }
  };

  var selectedCategory = 'ALL';
  var priceMode = 'RETAIL'; // 'RETAIL' | 'WHOLESALE'
  var cart = []; // { productId, qty }

  var posState = {
    totalBase: 0,
    monedaActual: 'MN',
    pagos: []
  };

  function toNum(val, fallback) {
    var n = parseFloat(val);
    return Number.isFinite(n) ? n : (fallback !== undefined ? fallback : 0);
  }

  function fmt2(n) {
    return (Math.round(Number(n || 0) * 100) / 100).toFixed(2);
  }

  function formatMoney(val) {
    return '$' + toNum(val, 0).toFixed(2);
  }

  if (typeof window.obtenerTop5Combinaciones !== 'function') {
    window.obtenerTop5Combinaciones = function (saldoPendienteMoneda, denominaciones, moneda) {
      if (saldoPendienteMoneda <= 0) return [];

      var baseRedondeo = Math.ceil(saldoPendienteMoneda);
      var candidatos = [
        baseRedondeo,
        Math.ceil(saldoPendienteMoneda / 5) * 5,
        Math.ceil(saldoPendienteMoneda / 10) * 10,
        Math.ceil(saldoPendienteMoneda / 100) * 100,
        Math.ceil(saldoPendienteMoneda / 500) * 500
      ];

      var unicos = [];
      var vistos = new Set();

      candidatos.forEach(function (val) {
        if (val >= saldoPendienteMoneda && !vistos.has(val) && unicos.length < 5) {
          vistos.add(val);
          var cambioEstimado = Math.round((val - saldoPendienteMoneda) * 100) / 100;
          unicos.push({
            etiqueta: fmt2(val) + ' ' + moneda,
            montoEntrega: val,
            detalle: cambioEstimado > 0 ? 'Cambio: ' + fmt2(cambioEstimado) : 'Exacto'
          });
        }
      });

      return unicos.slice(0, 5);
    };
  }

  function allowsDecimals(unitCode) {
    var units = PosStore.getUnits();
    var u = units.find(function (item) {
      return item.code === unitCode;
    });
    return Boolean(u && u.allowDecimals);
  }

  function getUnitPrice(product, qty) {
    var retail = toNum(product.retailPrice, 0);
    var wholesale = product.wholesalePrice != null && product.wholesalePrice !== ''
      ? toNum(product.wholesalePrice, retail)
      : null;
    var minWholesale = toNum(product.minWholesale, 1);

    if (priceMode === 'WHOLESALE' && wholesale != null) {
      return wholesale;
    }
    if (wholesale != null && toNum(qty, 1) >= minWholesale && minWholesale > 1) {
      return wholesale;
    }
    return retail;
  }

  function getAllCategories() {
    var base = PosStore.getCategories() || [];
    return ['ALL'].concat(base);
  }

  function renderCategories() {
    var allCats = getAllCategories();
    var maxOffset = Math.max(0, allCats.length - CAT_PAGE_SIZE);
    if (catOffset > maxOffset) {
      catOffset = maxOffset;
    }
    if (catOffset < 0) {
      catOffset = 0;
    }

    var slice = allCats.slice(catOffset, catOffset + CAT_PAGE_SIZE);

    if (categoryPillsHost) {
      categoryPillsHost.innerHTML = slice
        .map(function (c) {
          var label = c === 'ALL' ? 'Todos' : c;
          var activeClass = selectedCategory === c ? 'active' : '';
          return '<button type="button" class="cat-chip ' + activeClass + '" data-cat="' + c + '">' + label + '</button>';
        })
        .join('');
    }

    if (btnCatPrev) {
      btnCatPrev.disabled = catOffset <= 0;
    }
    if (btnCatNext) {
      btnCatNext.disabled = catOffset >= maxOffset;
    }
  }

  function renderProductsGrid() {
    var q = (searchInput.value || '').trim().toLowerCase();
    var products = PosStore.getProducts().filter(function (p) {
      if (!p.active) return false;
      if (p.type === 'SUPPLY') return false;
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (q && p.name.toLowerCase().indexOf(q) === -1 && String(p.code || '').toLowerCase().indexOf(q) === -1) {
        return false;
      }
      return true;
    });

    if (products.length === 0) {
      productsGrid.innerHTML =
        '<div class="card-box" style="grid-column: 1 / -1; text-align:center; color:var(--muted);">No hay productos disponibles con ese filtro.</div>';
      return;
    }

    productsGrid.innerHTML = products
      .map(function (p) {
        var stock = toNum(p.stock, 0);
        var outOfStock = stock <= 0;
        var unitPrice = getUnitPrice(p, priceMode === 'WHOLESALE' ? (p.minWholesale || 1) : 1);
        var hasWholesaleBadge = p.wholesalePrice != null
          ? '<div class="prod-tile-meta">Mayor: ' + formatMoney(p.wholesalePrice) + ' (mín. ' + (p.minWholesale || 1) + ')</div>'
          : '';

        return (
          '<button type="button" class="prod-tile" data-prod-id="' + p.id + '" ' + (outOfStock ? 'disabled' : '') + '>' +
            '<div>' +
              '<div class="prod-tile-title">' + p.name + '</div>' +
              '<div class="prod-tile-meta">' + p.category + (p.code ? ' · ' + p.code : '') + '</div>' +
              hasWholesaleBadge +
            '</div>' +
            '<div class="prod-tile-bottom">' +
              '<span class="prod-tile-price">' + formatMoney(unitPrice) + '</span>' +
              '<span class="prod-tile-stock">' + (outOfStock ? 'Sin stock' : stock + ' ' + p.unit) + '</span>' +
            '</div>' +
          '</button>'
        );
      })
      .join('');
  }

  function addToCart(productId) {
    var products = PosStore.getProducts();
    var prod = products.find(function (p) {
      return String(p.id) === String(productId);
    });
    if (!prod) return;

    var maxStock = toNum(prod.stock, 0);
    if (maxStock <= 0) {
      alert('Este producto no tiene stock disponible.');
      return;
    }

    var step = allowsDecimals(prod.unit) ? 0.5 : 1;
    var existing = cart.find(function (item) {
      return String(item.productId) === String(prod.id);
    });

    if (existing) {
      var nextQty = Number((existing.qty + step).toFixed(4));
      if (nextQty > maxStock) {
        alert('No hay suficiente stock. Disponible: ' + maxStock + ' ' + prod.unit);
        return;
      }
      existing.qty = nextQty;
    } else {
      var initialQty = Math.min(step, maxStock);
      cart.push({ productId: prod.id, qty: initialQty });
    }

    renderCart();
    renderProductsGrid();
  }

  function updateCartQty(productId, deltaOrExact, isExact) {
    var products = PosStore.getProducts();
    var prod = products.find(function (p) {
      return String(p.id) === String(productId);
    });
    var idx = cart.findIndex(function (item) {
      return String(item.productId) === String(productId);
    });
    if (idx === -1 || !prod) return;

    var maxStock = toNum(prod.stock, 0);
    var nextQty = isExact ? toNum(deltaOrExact, 0) : Number((cart[idx].qty + deltaOrExact).toFixed(4));

    if (nextQty <= 0) {
      cart.splice(idx, 1);
    } else if (nextQty > maxStock) {
      alert('Cantidad superior al stock disponible (' + maxStock + ' ' + prod.unit + ').');
      cart[idx].qty = maxStock;
    } else {
      cart[idx].qty = nextQty;
    }

    renderCart();
  }

  function getCartDetails() {
    var products = PosStore.getProducts();
    var total = 0;
    var lines = [];

    cart.forEach(function (entry) {
      var prod = products.find(function (p) {
        return String(p.id) === String(entry.productId);
      });
      if (!prod) return;
      var unitPrice = getUnitPrice(prod, entry.qty);
      var lineTotal = Number((toNum(entry.qty, 0) * unitPrice).toFixed(2));
      total = Number((total + lineTotal).toFixed(2));

      lines.push({
        productId: prod.id,
        uuid: prod.uuid,
        code: prod.code || '',
        name: prod.name,
        unit: prod.unit,
        allowDecimals: allowsDecimals(prod.unit),
        qty: entry.qty,
        unitPrice: unitPrice,
        lineTotal: lineTotal
      });
    });

    return { lines: lines, total: total };
  }

  function renderCart() {
    var details = getCartDetails();
    var count = details.lines.length;

    cartCountBadge.textContent = count + (count === 1 ? ' ítem' : ' ítems');
    cartTotalEl.textContent = formatMoney(details.total);
    btnOpenCheckout.disabled = count === 0;

    if (count === 0) {
      cartItemsHost.innerHTML =
        '<div style="text-align:center; color:var(--muted); padding:28px 12px; font-size:13px;">Toca un producto para agregarlo a la venta.</div>';
      return;
    }

    cartItemsHost.innerHTML = details.lines
      .map(function (line) {
        var step = line.allowDecimals ? 0.5 : 1;
        return (
          '<div class="cart-row">' +
            '<div class="cart-row-top">' +
              '<div>' +
                '<strong style="font-size:13px;">' + line.name + '</strong>' +
                '<div style="font-size:11px; color:var(--muted);">' + formatMoney(line.unitPrice) + ' / ' + line.unit + '</div>' +
              '</div>' +
              '<button type="button" class="btn btn-sm" data-cart-remove="' + line.productId + '" title="Quitar">✕</button>' +
            '</div>' +
            '<div class="cart-row-controls">' +
              '<div class="qty-stepper">' +
                '<button type="button" class="qty-btn" data-cart-step="' + line.productId + '" data-delta="-' + step + '">−</button>' +
                '<input type="number" class="input-ctrl" style="width:72px; padding:5px 7px; text-align:center;" ' +
                  'step="' + (line.allowDecimals ? '0.01' : '1') + '" min="0" value="' + line.qty + '" data-cart-qty="' + line.productId + '" />' +
                '<button type="button" class="qty-btn" data-cart-step="' + line.productId + '" data-delta="' + step + '">+</button>' +
              '</div>' +
              '<strong style="font-size:14px;">' + formatMoney(line.lineTotal) + '</strong>' +
            '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  // --- Lógica Modal Cobro Multimoneda ---
  function actualizarBotonesMoneda() {
    document.querySelectorAll('[data-curr]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.curr === posState.monedaActual);
    });
  }

  function seleccionarMonedaPOS(moneda) {
    if (!POS_CURRENCIES[moneda]) return;
    posState.monedaActual = moneda;
    actualizarBotonesMoneda();
    refrescarPantallaPOS();
  }

  function agregarEntregaPOS(montoMoneda, moneda) {
    var cant = Math.round(Number(montoMoneda) * 100) / 100;
    if (isNaN(cant) || cant <= 0) return;

    var cfg = POS_CURRENCIES[moneda] || POS_CURRENCIES.MN;
    var tasa = Number(cfg.rate) || 1;
    var importeBase = Math.round(cant * tasa * 100) / 100;

    posState.pagos.push({
      cant: cant,
      moneda: cfg.label,
      tasa: tasa,
      importeBase: importeBase
    });

    refrescarPantallaPOS();
  }

  function agregarEntregaDesdeInputPOS() {
    var monto = parseFloat(txtMontoEntrega.value);
    if (isNaN(monto) || monto <= 0) return;

    agregarEntregaPOS(monto, posState.monedaActual);
    txtMontoEntrega.value = '0.00';
    txtMontoEntrega.focus();
  }

  function quitarEntregaPOS(index) {
    posState.pagos.splice(index, 1);
    refrescarPantallaPOS();
  }

  function renderizarTablaPagosPOS() {
    tbodyPagos.innerHTML = '';
    posState.pagos.forEach(function (p, idx) {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td class="num">' + fmt2(p.cant) + '</td>' +
        '<td>' + p.moneda + '</td>' +
        '<td class="num">' + fmt2(p.importeBase) + '</td>' +
        '<td><button type="button" class="pos-remove-btn" title="Quitar" data-remove-pago="' + idx + '">✕</button></td>';
      tbodyPagos.appendChild(tr);
    });
  }

  function renderizarSidebarCombosPOS(saldoBase) {
    sidebarCombos.innerHTML = '';
    if (saldoBase <= 0) return;

    var cfg = POS_CURRENCIES[posState.monedaActual] || POS_CURRENCIES.MN;
    var tasa = Number(cfg.rate) || 1;
    var saldoEnMoneda = saldoBase / tasa;

    var combos = window.obtenerTop5Combinaciones(
      saldoEnMoneda,
      cfg.denominations,
      cfg.label
    ) || [];

    combos.slice(0, 5).forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pos-combo-item';
      btn.innerHTML =
        '<span class="pos-combo-main">' + item.etiqueta + '</span>' +
        (item.detalle ? '<span class="pos-combo-sub">' + item.detalle + '</span>' : '');
      btn.onclick = function () {
        agregarEntregaPOS(item.montoEntrega, posState.monedaActual);
      };
      sidebarCombos.appendChild(btn);
    });
  }

  function renderizarConversionExtraPOS(saldoBaseActual) {
    var saldoBase = typeof saldoBaseActual === 'number'
      ? saldoBaseActual
      : Math.round((posState.totalBase - posState.pagos.reduce(function (a, b) { return a + b.importeBase; }, 0)) * 100) / 100;

    var monedaDestino = ddlConversion.value;
    var cfgDestino = POS_CURRENCIES[monedaDestino] || POS_CURRENCIES.USD;
    var tasaDestino = Number(cfgDestino.rate) || 1;

    var convertido = saldoBase / tasaDestino;
    txtConversionValor.value = fmt2(convertido);
  }

  function refrescarPantallaPOS() {
    var subtotalBase = Math.round(
      posState.pagos.reduce(function (acc, p) { return acc + p.importeBase; }, 0) * 100
    ) / 100;

    var saldoBase = Math.round((posState.totalBase - subtotalBase) * 100) / 100;
    var cubierto = subtotalBase >= posState.totalBase && posState.totalBase > 0;
    var cambioAbs = saldoBase < 0 ? Math.abs(saldoBase) : 0;

    lblTotalPagar.textContent = '$' + fmt2(posState.totalBase);
    lblSubtotal.textContent = fmt2(subtotalBase);

    if (cubierto) {
      lblEstadoTitulo.textContent = 'CAMBIO';
      lblEstadoMonto.textContent = fmt2(cambioAbs);
      boxBalance.classList.add('is-change');
      btnConfirmarVentaPOS.classList.add('is-visible');
    } else {
      lblEstadoTitulo.textContent = 'PENDIENTE';
      lblEstadoMonto.textContent = fmt2(Math.max(0, saldoBase));
      boxBalance.classList.remove('is-change');
      btnConfirmarVentaPOS.classList.remove('is-visible');
    }

    renderizarTablaPagosPOS();
    renderizarSidebarCombosPOS(saldoBase);
    renderizarConversionExtraPOS(saldoBase);
  }

  function abrirCobroPOS(totalVenta) {
    posState.totalBase = Math.round((Number(totalVenta) || 0) * 100) / 100;
    posState.monedaActual = 'MN';
    posState.pagos = [];

    txtMontoEntrega.value = '0.00';
    posCobroModal.classList.add('is-open');
    actualizarBotonesMoneda();
    refrescarPantallaPOS();
    txtMontoEntrega.focus();
  }

  function cerrarCobroPOS() {
    posCobroModal.classList.remove('is-open');
  }

  function confirmarVentaPOS() {
    var details = getCartDetails();
    if (details.lines.length === 0) return;

    var subtotalBase = Math.round(
      posState.pagos.reduce(function (acc, p) { return acc + p.importeBase; }, 0) * 100
    ) / 100;

    if (subtotalBase < posState.totalBase) return;

    var cambioBase = Math.round(Math.max(0, subtotalBase - posState.totalBase) * 100) / 100;
    var uniqueCurrencies = Array.from(new Set(posState.pagos.map(function (p) { return p.moneda; })));
    var metodoResumen = uniqueCurrencies.length > 1
      ? 'MIXED (' + uniqueCurrencies.join('+') + ')'
      : (uniqueCurrencies[0] || 'MN');

    try {
      var savedSale = PosStore.recordSale({
        priceMode: priceMode,
        customerName: 'Consumidor final',
        paymentMethod: metodoResumen,
        cashReceived: subtotalBase,
        transferAmount: null,
        changeDue: cambioBase,
        multiCurrencyPayments: posState.pagos.slice(),
        items: details.lines
      });

      cart = [];
      cerrarCobroPOS();
      renderProductsGrid();
      renderCart();

      alert(
        'Venta #' + savedSale.id + ' registrada\n' +
        'Total: ' + formatMoney(savedSale.total) +
        (cambioBase > 0 ? '\nCambio: ' + fmt2(cambioBase) + ' MN' : '')
      );
    } catch (err) {
      alert(err && err.message ? err.message : 'No se pudo completar la venta.');
    }
  }

  // Eventos de modo precio y categorías
  modeRetailBtn.addEventListener('click', function () {
    priceMode = 'RETAIL';
    modeRetailBtn.classList.add('active');
    modeWholesaleBtn.classList.remove('active');
    renderProductsGrid();
    renderCart();
  });

  modeWholesaleBtn.addEventListener('click', function () {
    priceMode = 'WHOLESALE';
    modeWholesaleBtn.classList.add('active');
    modeRetailBtn.classList.remove('active');
    renderProductsGrid();
    renderCart();
  });

  searchInput.addEventListener('input', renderProductsGrid);

  if (btnCatPrev) {
    btnCatPrev.addEventListener('click', function () {
      catOffset = Math.max(0, catOffset - CAT_PAGE_SIZE);
      renderCategories();
    });
  }

  if (btnCatNext) {
    btnCatNext.addEventListener('click', function () {
      var allCats = getAllCategories();
      var maxOffset = Math.max(0, allCats.length - CAT_PAGE_SIZE);
      catOffset = Math.min(maxOffset, catOffset + CAT_PAGE_SIZE);
      renderCategories();
    });
  }

  categoryPillsHost.addEventListener('click', function (e) {
    var chip = e.target.closest('.cat-chip');
    if (!chip) return;
    selectedCategory = chip.dataset.cat;
    renderCategories();
    renderProductsGrid();
  });

  productsGrid.addEventListener('click', function (e) {
    var tile = e.target.closest('.prod-tile[data-prod-id]');
    if (!tile || tile.disabled) return;
    addToCart(tile.dataset.prodId);
  });

  // Eventos del carrito
  cartItemsHost.addEventListener('click', function (e) {
    var stepBtn = e.target.closest('button[data-cart-step]');
    if (stepBtn) {
      updateCartQty(stepBtn.dataset.cartStep, toNum(stepBtn.dataset.delta, 0), false);
      return;
    }
    var removeBtn = e.target.closest('button[data-cart-remove]');
    if (removeBtn) {
      updateCartQty(removeBtn.dataset.cartRemove, 0, true);
    }
  });

  cartItemsHost.addEventListener('change', function (e) {
    var input = e.target.closest('input[data-cart-qty]');
    if (!input) return;
    updateCartQty(input.dataset.cartQty, input.value, true);
  });

  btnClearCart.addEventListener('click', function () {
    if (cart.length === 0) return;
    cart = [];
    renderCart();
  });

  // Eventos del modal multimoneda
  btnOpenCheckout.addEventListener('click', function () {
    var details = getCartDetails();
    if (details.lines.length === 0) return;
    abrirCobroPOS(details.total);
  });

  document.querySelectorAll('[data-curr]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      seleccionarMonedaPOS(btn.dataset.curr);
    });
  });

  btnAgregarEntrega.addEventListener('click', agregarEntregaDesdeInputPOS);

  txtMontoEntrega.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      agregarEntregaDesdeInputPOS();
    }
  });

  tbodyPagos.addEventListener('click', function (e) {
    var rm = e.target.closest('button[data-remove-pago]');
    if (!rm) return;
    quitarEntregaPOS(parseInt(rm.dataset.removePago, 10));
  });

  ddlConversion.addEventListener('change', function () {
    renderizarConversionExtraPOS();
  });

  btnConfirmarVentaPOS.addEventListener('click', confirmarVentaPOS);
  btnCloseCobroPOS.addEventListener('click', cerrarCobroPOS);
  btnCancelarCobroPOS.addEventListener('click', cerrarCobroPOS);

  renderCategories();
  renderProductsGrid();
  renderCart();
});