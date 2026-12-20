document.addEventListener('DOMContentLoaded', function () {
  if (typeof renderSidebar === 'function') {
    renderSidebar('productos');
  }

  var searchInput = document.getElementById('filterSearch');
  var categorySelect = document.getElementById('filterCategory');
  var statusSelect = document.getElementById('filterStatus');
  var tableBody = document.getElementById('productsTableBody');
  var countLabel = document.getElementById('productsCount');

  var productModal = document.getElementById('productModal');
  var stockModal = document.getElementById('stockModal');
  var categoryModal = document.getElementById('categoryModal');

  var productForm = document.getElementById('productForm');
  var wholesaleCheck = document.getElementById('prodWholesaleEnabled');
  var wholesaleBox = document.getElementById('wholesaleFieldsBox');
  var unitSelect = document.getElementById('prodUnit');
  var stockInput = document.getElementById('prodStock');
  var minStockInput = document.getElementById('prodMinStock');
  var btnImportCsv = document.getElementById('btnImportCsv');
  var csvFileInput = document.getElementById('csvFileInput');

  function toNumber(val, fallback) {
    var n = parseFloat(val);
    return Number.isFinite(n) ? n : (fallback !== undefined ? fallback : 0);
  }

  function populateSelects() {
    var categories = PosStore.getCategories();
    var units = PosStore.getUnits();

    var currentCatFilter = categorySelect.value || 'ALL';
    categorySelect.innerHTML =
      '<option value="ALL">Todas las categorías</option>' +
      categories.map(function (c) {
        return '<option value="' + c + '">' + c + '</option>';
      }).join('');
    categorySelect.value = categories.indexOf(currentCatFilter) !== -1 ? currentCatFilter : 'ALL';

    document.getElementById('prodCategory').innerHTML = categories
      .map(function (c) {
        return '<option value="' + c + '">' + c + '</option>';
      })
      .join('');

    unitSelect.innerHTML = units
      .map(function (u) {
        return '<option value="' + u.code + '" data-decimals="' + (u.allowDecimals ? '1' : '0') + '">' + u.label + '</option>';
      })
      .join('');
  }

  function syncUnitStep() {
    var selected = unitSelect.options[unitSelect.selectedIndex];
    var allowDecimals = selected && selected.dataset.decimals === '1';
    var stepVal = allowDecimals ? '0.01' : '1';
    stockInput.step = stepVal;
    minStockInput.step = stepVal;
  }

  function renderTable() {
    var q = (searchInput.value || '').trim().toLowerCase();
    var cat = categorySelect.value || 'ALL';
    var status = statusSelect.value || 'ACTIVE';

    var filtered = PosStore.getProducts().filter(function (p) {
      if (status === 'ACTIVE' && !p.active) return false;
      if (status === 'INACTIVE' && p.active) return false;
      if (status === 'SUPPLIES' && p.type !== 'SUPPLY') return false;
      if (cat !== 'ALL' && p.category !== cat) return false;
      if (q && p.name.toLowerCase().indexOf(q) === -1 && (p.code || '').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    if (countLabel) {
      countLabel.textContent = filtered.length + (filtered.length === 1 ? ' producto' : ' productos');
    }

    if (filtered.length === 0) {
      tableBody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:var(--muted); padding:20px;">No hay productos con esos filtros.</td></tr>';
      return;
    }

    tableBody.innerHTML = filtered
      .map(function (p) {
        var stockBadge = '<span class="pill">' + p.stock + ' ' + p.unit + '</span>';
        if (p.stock <= 0) {
          stockBadge = '<span class="pill pill-danger">Agotado (' + p.stock + ' ' + p.unit + ')</span>';
        } else if (p.minStock > 0 && p.stock <= p.minStock) {
          stockBadge = '<span class="pill pill-warn">Bajo (' + p.stock + ' ' + p.unit + ')</span>';
        }

        var badges = [];
        if (p.type === 'SUPPLY') badges.push('<span class="pill">Insumo</span>');
        if (p.wholesalePrice != null) {
          badges.push('<span class="pill">Mayor $' + toNumber(p.wholesalePrice, 0).toFixed(2) + '</span>');
        }

        return (
          '<tr class="' + (p.active ? '' : 'row-inactive') + '">' +
            '<td>' +
              '<strong>' + p.name + '</strong>' +
              '<div style="font-size:11px; color:var(--muted); margin-top:2px;">' +
                (p.code ? 'Cód: ' + p.code : 'Sin código') + ' ' + badges.join(' ') +
              '</div>' +
            '</td>' +
            '<td>' + p.category + '</td>' +
            '<td>$' + toNumber(p.cost, 0).toFixed(2) + '</td>' +
            '<td><strong>$' + toNumber(p.retailPrice, 0).toFixed(2) + '</strong></td>' +
            '<td>' + stockBadge + '</td>' +
            '<td>' + (p.active ? 'Activo' : 'Inactivo') + '</td>' +
            '<td>' +
              '<div style="display:flex; gap:6px;">' +
                '<button class="btn btn-sm" type="button" data-action="stock" data-id="' + p.id + '">Stock</button>' +
                '<button class="btn btn-sm" type="button" data-action="edit" data-id="' + p.id + '">Editar</button>' +
                '<button class="btn btn-sm" type="button" data-action="toggle" data-id="' + p.id + '">' +
                  (p.active ? 'Desactivar' : 'Activar') +
                '</button>' +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      })
      .join('');
  }

  function openProductModal(product) {
    populateSelects();
    productForm.reset();

    if (product) {
      document.getElementById('productModalTitle').textContent = 'Editar producto';
      document.getElementById('prodId').value = product.id;
      document.getElementById('prodName').value = product.name;
      document.getElementById('prodCode').value = product.code || '';
      unitSelect.value = product.unit || 'u';
      document.getElementById('prodCategory').value = product.category || 'Alimentos';
      document.getElementById('prodType').value = product.type || 'PRODUCT';
      document.getElementById('prodCost').value = product.cost !== undefined ? product.cost : 0;
      document.getElementById('prodRetailPrice').value = product.retailPrice !== undefined ? product.retailPrice : 0;
      stockInput.value = product.stock !== undefined ? product.stock : 0;
      minStockInput.value = product.minStock !== undefined ? product.minStock : 0;

      var hasWholesale = product.wholesalePrice != null;
      wholesaleCheck.checked = hasWholesale;
      wholesaleBox.style.display = hasWholesale ? 'grid' : 'none';
      document.getElementById('prodWholesalePrice').value = hasWholesale ? product.wholesalePrice : '';
      document.getElementById('prodMinWholesale').value = product.minWholesale || 1;
    } else {
      document.getElementById('productModalTitle').textContent = 'Nuevo producto';
      document.getElementById('prodId').value = '';
      document.getElementById('prodCost').value = '0';
      document.getElementById('prodRetailPrice').value = '0';
      stockInput.value = '0';
      minStockInput.value = '0';
      wholesaleCheck.checked = false;
      wholesaleBox.style.display = 'none';
      document.getElementById('prodWholesalePrice').value = '';
      document.getElementById('prodMinWholesale').value = '1';
    }

    syncUnitStep();
    productModal.classList.add('open');
    document.getElementById('prodName').focus();
  }

  function openStockModal(product) {
    document.getElementById('stockProdId').value = product.id;
    document.getElementById('stockProdName').textContent = product.name + ' (' + product.unit + ')';
    document.getElementById('stockNewValue').value = product.stock;
    document.getElementById('stockReason').value = '';
    stockModal.classList.add('open');
    document.getElementById('stockNewValue').focus();
  }

  function detectDelimiter(headerLine) {
    var semicolons = (headerLine.match(/;/g) || []).length;
    var commas = (headerLine.match(/,/g) || []).length;
    return semicolons > commas ? ';' : ',';
  }

  function parseCsvLine(line, delimiter) {
    var result = [];
    var current = '';
    var inQuotes = false;

    for (var i = 0; i < line.length; i += 1) {
      var ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  }

  function parseProductsCsv(text) {
    var cleanText = String(text || '').replace(/^\uFEFF/, '');
    var lines = cleanText
      .split(/\r?\n/)
      .map(function (l) { return l.trim(); })
      .filter(function (l) { return l.length > 0; });

    if (lines.length < 2) {
      throw new Error('El CSV debe tener cabecera y al menos una fila de datos.');
    }

    var delimiter = detectDelimiter(lines[0]);
    var rawHeaders = parseCsvLine(lines[0], delimiter).map(function (h) {
      return h.toLowerCase().replace(/\?/g, '').replace(/\s+/g, '');
    });

    function colIndex(name) {
      return rawHeaders.indexOf(name);
    }

   const idxSku = colIndex('barcode');
    const idxProd = colIndex('descri');
    const idxCat = colIndex('categoria');
    const idxCost = colIndex('pcosto');
    const idxPrice = colIndex('pventa');
    const idxUm = colIndex('um');
    const idxStock = colIndex('saldo');
    const idxMinStock = colIndex('minstock');
    const idxMayor = colIndex('mayorista');
    const idxPMayor = colIndex('precio2');
    const idxMinMayor = colIndex('minmayor');

    if (idxProd === -1) {
      throw new Error('Falta la columna obligatoria "producto" en la cabecera del CSV.');
    }

    var rows = [];
    for (var i = 1; i < lines.length; i += 1) {
      var cols = parseCsvLine(lines[i], delimiter);
      rows.push({
        sku: idxSku !== -1 ? cols[idxSku] : '',
        producto: idxProd !== -1 ? cols[idxProd] : '',
        categoria: idxCat !== -1 ? cols[idxCat] : '',
        pcosto: idxCost !== -1 ? cols[idxCost] : 0,
        pventa: idxPrice !== -1 ? cols[idxPrice] : 0,
        um: idxUm !== -1 ? cols[idxUm] : 'u',
        stock: idxStock !== -1 ? cols[idxStock] : 0,
        stockmin: idxMinStock !== -1 ? cols[idxMinStock] : 0,
        mayorista: idxMayor !== -1 ? cols[idxMayor] : '',
        pmayorista: idxPMayor !== -1 ? cols[idxPMayor] : '',
        minmayorista: idxMinMayor !== -1 ? cols[idxMinMayor] : 1
      });
    }

    return rows;
  }

  searchInput.addEventListener('input', renderTable);
  categorySelect.addEventListener('change', renderTable);
  statusSelect.addEventListener('change', renderTable);

  document.getElementById('btnNewProduct').addEventListener('click', function () {
    openProductModal(null);
  });

  document.getElementById('btnManageCategories').addEventListener('click', function () {
    document.getElementById('newCategoryName').value = '';
    categoryModal.classList.add('open');
  });

  document.getElementById('btnExportCsv').addEventListener('click', function () {
    var rows = [['sku', 'producto', 'categoria', 'pcosto', 'pventa', 'um', 'stock', 'stockmin', 'mayorista?', 'pmayorista', 'minmayorista']];
    PosStore.getProducts().forEach(function (p) {
      rows.push([
        p.code || '',
        p.name,
        p.category,
        p.cost,
        p.retailPrice,
        p.unit,
        p.stock,
        p.minStock,
        p.wholesalePrice != null ? 'si' : 'no',
        p.wholesalePrice != null ? p.wholesalePrice : '',
        p.minWholesale != null ? p.minWholesale : ''
      ]);
    });
    var csv = rows
      .map(function (r) {
        return r
          .map(function (v) {
            return '"' + String(v).split('"').join('""') + '"';
          })
          .join(',');
      })
      .join('\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'productos_' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
  });

  if (btnImportCsv && csvFileInput) {
    btnImportCsv.addEventListener('click', function () {
      csvFileInput.value = '';
      csvFileInput.click();
    });

    csvFileInput.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;

      var reader = new FileReader();
      reader.onload = function (ev) {
        try {
          var parsedRows = parseProductsCsv(String(ev.target.result || ''));
          var summary = PosStore.importProductsFromCsvRows(parsedRows);
          populateSelects();
          renderTable();
          alert(
            'Importación completada:\n' +
            '- Nuevas categorías: ' + summary.addedCategories + '\n' +
            '- Productos creados: ' + summary.createdProducts + '\n' +
            '- Productos actualizados: ' + summary.updatedProducts
          );
        } catch (err) {
          alert(err && err.message ? err.message : 'Error al importar el CSV.');
        }
      };
      reader.readAsText(file, 'utf-8');
    });
  }

  tableBody.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-action]');
    if (!btn) return;
    var id = btn.dataset.id;
    var action = btn.dataset.action;
    var product = PosStore.getProducts().find(function (p) {
      return String(p.id) === String(id);
    });
    if (!product) return;

    if (action === 'edit') openProductModal(product);
    if (action === 'stock') openStockModal(product);
    if (action === 'toggle') {
      PosStore.toggleProductActive(id);
      renderTable();
    }
  });

  unitSelect.addEventListener('change', syncUnitStep);
  wholesaleCheck.addEventListener('change', function () {
    wholesaleBox.style.display = wholesaleCheck.checked ? 'grid' : 'none';
  });

  productForm.addEventListener('submit', function (e) {
    e.preventDefault();

    var name = (document.getElementById('prodName').value || '').trim();
    if (!name) {
      alert('El nombre del producto es obligatorio.');
      return;
    }

    var selectedUnit = unitSelect.options[unitSelect.selectedIndex];
    var allowDecimals = selectedUnit && selectedUnit.dataset.decimals === '1';
    var rawStock = toNumber(stockInput.value, 0);

    if (!allowDecimals && !Number.isInteger(rawStock)) {
      alert('Para esta unidad solo se admiten números enteros en el stock.');
      return;
    }

    var hasWholesale = wholesaleCheck.checked;
    var wholesaleRaw = document.getElementById('prodWholesalePrice').value;
    var wholesaleVal = hasWholesale && wholesaleRaw !== '' ? toNumber(wholesaleRaw, NaN) : null;

    try {
      PosStore.upsertProduct({
        id: document.getElementById('prodId').value || null,
        name: name,
        code: (document.getElementById('prodCode').value || '').trim(),
        unit: unitSelect.value,
        category: document.getElementById('prodCategory').value,
        type: document.getElementById('prodType').value,
        cost: toNumber(document.getElementById('prodCost').value, 0),
        retailPrice: toNumber(document.getElementById('prodRetailPrice').value, 0),
        stock: rawStock,
        minStock: toNumber(minStockInput.value, 0),
        wholesalePrice: hasWholesale && Number.isFinite(wholesaleVal) ? wholesaleVal : null,
        minWholesale: hasWholesale ? toNumber(document.getElementById('prodMinWholesale').value, 1) : 1
      });

      productModal.classList.remove('open');
      renderTable();
    } catch (err) {
      alert(err && err.message ? err.message : 'No se pudo guardar el producto.');
    }
  });

  document.getElementById('stockForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = document.getElementById('stockProdId').value;
    var nextVal = toNumber(document.getElementById('stockNewValue').value, -1);
    var reason = (document.getElementById('stockReason').value || '').trim() || 'Ajuste rápido de stock';
    if (nextVal < 0) {
      alert('Introduce una cantidad válida.');
      return;
    }
    PosStore.quickAdjustStock(id, nextVal, reason);
    stockModal.classList.remove('open');
    renderTable();
  });

  document.getElementById('categoryForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var catName = (document.getElementById('newCategoryName').value || '').trim();
    if (!catName) return;
    PosStore.addCategory(catName);
    populateSelects();
    categoryModal.classList.remove('open');
    renderTable();
  });

  document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = document.getElementById(btn.dataset.closeModal);
      if (target) target.classList.remove('open');
    });
  });

  populateSelects();
  renderTable();
});





