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

  // Modal de cobro
  var checkoutModal = document.getElementById('checkoutModal');
  var checkoutForm = document.getElementById('checkoutForm');
  var checkoutTotalLabel = document.getElementById('checkoutTotalLabel');
  var cashFields = document.getElementById('cashFields');
  var transferFields = document.getElementById('transferFields');
  var cashReceivedInput = document.getElementById('cashReceivedInput');
  var transferAmountInput = document.getElementById('transferAmountInput');
  var changeDueLabel = document.getElementById('changeDueLabel');
  var customerNameInput = document.getElementById('customerNameInput');

  var selectedCategory = 'ALL';
  var priceMode = 'RETAIL'; // 'RETAIL' | 'WHOLESALE'
  var paymentMethod = 'CASH'; // 'CASH' | 'TRANSFER' | 'MIXED'
  var cart = []; // { productId, qty }

  function toNum(val, fallback) {
    var n = parseFloat(val);
    return Number.isFinite(n) ? n : (fallback !== undefined ? fallback : 0);
  }

  function formatMoney(val) {
    return '$' + toNum(val, 0).toFixed(2);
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

  function updatePaymentUI() {
    var details = getCartDetails();
    var total = details.total;
    checkoutTotalLabel.textContent = formatMoney(total);

    document.querySelectorAll('.pay-method-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.method === paymentMethod);
    });

    cashFields.style.display = (paymentMethod === 'CASH' || paymentMethod === 'MIXED') ? 'flex' : 'none';
    transferFields.style.display = (paymentMethod === 'TRANSFER' || paymentMethod === 'MIXED') ? 'flex' : 'none';

    if (paymentMethod === 'CASH') {
      if (!cashReceivedInput.value || toNum(cashReceivedInput.value, 0) < total) {
        cashReceivedInput.value = total.toFixed(2);
      }
    } else if (paymentMethod === 'TRANSFER') {
      transferAmountInput.value = total.toFixed(2);
    } else if (paymentMethod === 'MIXED') {
      var tr = Math.min(total, toNum(transferAmountInput.value, 0));
      transferAmountInput.value = tr.toFixed(2);
      var rem = Math.max(0, Number((total - tr).toFixed(2)));
      cashReceivedInput.value = rem.toFixed(2);
    }

    recalculateChange();
  }

  function recalculateChange() {
    var total = getCartDetails().total;
    var cash = toNum(cashReceivedInput.value, 0);
    var transfer = toNum(transferAmountInput.value, 0);

    var change = 0;
    if (paymentMethod === 'CASH') {
      change = Math.max(0, Number((cash - total).toFixed(2)));
    } else if (paymentMethod === 'MIXED') {
      change = Math.max(0, Number(((cash + transfer) - total).toFixed(2)));
    }
    changeDueLabel.textContent = formatMoney(change);
    return change;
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

  // Cobro
  btnOpenCheckout.addEventListener('click', function () {
    if (cart.length === 0) return;
    paymentMethod = 'CASH';
    customerNameInput.value = '';
    cashReceivedInput.value = '';
    transferAmountInput.value = '';
    updatePaymentUI();
    checkoutModal.classList.add('open');
    cashReceivedInput.focus();
  });

  document.querySelectorAll('.pay-method-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      paymentMethod = btn.dataset.method;
      updatePaymentUI();
    });
  });

  cashReceivedInput.addEventListener('input', recalculateChange);
  transferAmountInput.addEventListener('input', recalculateChange);

  checkoutForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var details = getCartDetails();
    if (details.lines.length === 0) return;

    var total = details.total;
    var cash = toNum(cashReceivedInput.value, 0);
    var transfer = toNum(transferAmountInput.value, 0);

    if (paymentMethod === 'CASH' && cash < total) {
      alert('El efectivo recibido es menor al total de la venta.');
      return;
    }
    if (paymentMethod === 'TRANSFER' && transfer < total) {
      alert('El monto de transferencia debe cubrir el total de la venta.');
      return;
    }
    if (paymentMethod === 'MIXED' && (cash + transfer) < total) {
      alert('La suma de efectivo y transferencia es menor al total.');
      return;
    }

    var changeDue = recalculateChange();

    try {
      var savedSale = PosStore.recordSale({
        priceMode: priceMode,
        customerName: customerNameInput.value || 'Consumidor final',
        paymentMethod: paymentMethod,
        cashReceived: (paymentMethod === 'CASH' || paymentMethod === 'MIXED') ? cash : null,
        transferAmount: (paymentMethod === 'TRANSFER' || paymentMethod === 'MIXED') ? transfer : null,
        changeDue: changeDue,
        items: details.lines
      });

      cart = [];
      checkoutModal.classList.remove('open');
      renderProductsGrid();
      renderCart();

      alert(
        'Venta #' + savedSale.id + ' registrada\n' +
        'Total: ' + formatMoney(savedSale.total) +
        (changeDue > 0 ? '\nCambio / Vuelto: ' + formatMoney(changeDue) : '')
      );
    } catch (err) {
      alert(err && err.message ? err.message : 'No se pudo completar la venta.');
    }
  });

  document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = document.getElementById(btn.dataset.closeModal);
      if (target) target.classList.remove('open');
    });
  });

  renderCategories();
  renderProductsGrid();
  renderCart();
});