/**
 * /js/productos.js
 * Gestión de categorías y productos respaldada en SQLite real vía SqliteDb.
 */
(() => {
  const state = {
    categories: [],
    products: [],
    filters: {
      search: '',
      categoryId: 'ALL',
      status: 'ACTIVE'
    }
  };

  const els = {};

  function toNumber(val, fallback = 0) {
    const n = parseFloat(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cacheElements() {
    els.productsCount = document.getElementById('productsCount');
    els.btnManageCategories = document.getElementById('btnManageCategories');
    els.btnImportCsv = document.getElementById('btnImportCsv');
    els.csvFileInput = document.getElementById('csvFileInput');
    els.btnExportCsv = document.getElementById('btnExportCsv');
    els.btnNewProduct = document.getElementById('btnNewProduct');

    els.filterSearch = document.getElementById('filterSearch');
    els.filterCategory = document.getElementById('filterCategory');
    els.filterStatus = document.getElementById('filterStatus');
    els.productsTableBody = document.getElementById('productsTableBody');

    els.productModal = document.getElementById('productModal');
    els.productModalTitle = document.getElementById('productModalTitle');
    els.productForm = document.getElementById('productForm');
    els.prodId = document.getElementById('prodId');
    els.prodName = document.getElementById('prodName');
    els.prodCode = document.getElementById('prodCode');
    els.prodUnit = document.getElementById('prodUnit');
    els.prodCategory = document.getElementById('prodCategory');
    els.prodType = document.getElementById('prodType');
    els.prodCost = document.getElementById('prodCost');
    els.prodRetailPrice = document.getElementById('prodRetailPrice');

    els.prodIsStock = document.getElementById('prodIsStock');
    els.stockFieldsBox = document.getElementById('stockFieldsBox');
    els.prodStock = document.getElementById('prodStock');
    els.prodMinStock = document.getElementById('prodMinStock');
    els.prodVariableWeight = document.getElementById('prodVariableWeight');

    els.prodWholesaleEnabled = document.getElementById('prodWholesaleEnabled');
    els.wholesaleFieldsBox = document.getElementById('wholesaleFieldsBox');
    els.prodWholesalePrice = document.getElementById('prodWholesalePrice');
    els.prodMinWholesale = document.getElementById('prodMinWholesale');

    els.stockModal = document.getElementById('stockModal');
    els.stockForm = document.getElementById('stockForm');
    els.stockProdId = document.getElementById('stockProdId');
    els.stockProdName = document.getElementById('stockProdName');
    els.stockNewValue = document.getElementById('stockNewValue');
    els.stockReason = document.getElementById('stockReason');

    els.categoryModal = document.getElementById('categoryModal');
    els.categoryForm = document.getElementById('categoryForm');
    els.newCategoryName = document.getElementById('newCategoryName');
  }

  function openModal(modalEl) {
    if (modalEl) modalEl.classList.add('open');
  }

  function closeModal(modalEl) {
    if (modalEl) modalEl.classList.remove('open');
  }

  function populateUnitsSelect() {
    if (!els.prodUnit) return;
    const units = [
      { code: 'UND', label: 'Unidad (UND)', allowDecimals: false },
      { code: 'SRV', label: 'Servicio (SRV)', allowDecimals: false },
      { code: 'KG', label: 'Kilogramo (KG)', allowDecimals: true },
      { code: 'G', label: 'Gramo (G)', allowDecimals: true },
      { code: 'LB', label: 'Libra (LB)', allowDecimals: true },
      { code: 'L', label: 'Litro (L)', allowDecimals: true },
      { code: 'ML', label: 'Mililitro (ML)', allowDecimals: true },
      { code: 'PAQ', label: 'Paquete (PAQ)', allowDecimals: false },
      { code: 'CAJA', label: 'Caja (CAJA)', allowDecimals: false }
    ];

    els.prodUnit.innerHTML = units
      .map((u) => `<option value="${u.code}" data-decimals="${u.allowDecimals ? '1' : '0'}">${u.label}</option>`)
      .join('');
  }

  function syncUnitStep() {
    if (!els.prodUnit || !els.prodStock || !els.prodMinStock) return;
    const isVar = els.prodVariableWeight && els.prodVariableWeight.checked;
    const opt = els.prodUnit.options[els.prodUnit.selectedIndex];
    const allowDecimals = isVar || (opt && opt.dataset.decimals === '1');
    const stepVal = allowDecimals ? 'any' : '1';
    els.prodStock.step = stepVal;
    els.prodMinStock.step = stepVal;
  }

  function toggleStockBox() {
    if (!els.stockFieldsBox || !els.prodIsStock) return;
    const hasStock = els.prodIsStock.checked;
    els.stockFieldsBox.style.display = hasStock ? 'grid' : 'none';
    if (!hasStock && els.prodVariableWeight) {
      els.prodVariableWeight.checked = false;
    }
  }

  function toggleWholesaleBox() {
    if (!els.wholesaleFieldsBox || !els.prodWholesaleEnabled) return;
    els.wholesaleFieldsBox.style.display = els.prodWholesaleEnabled.checked ? 'grid' : 'none';
  }

  async function loadCategories() {
    const rows = await SqliteDb.query(
      `SELECT id, nombre, orden, activa
       FROM categorias
       WHERE activa = 1
       ORDER BY orden ASC, nombre ASC`
    );
    state.categories = rows;

    const optionsHtml = rows
      .map((c) => `<option value="${c.id}">${escapeHtml(c.nombre)}</option>`)
      .join('');

    if (els.filterCategory) {
      const prev = state.filters.categoryId || 'ALL';
      els.filterCategory.innerHTML =
        `<option value="ALL">Todas las categorías</option>` +
        `<option value="__NONE__">Sin categoría</option>` +
        optionsHtml;
      els.filterCategory.value = prev;
    }

    if (els.prodCategory) {
      els.prodCategory.innerHTML = `<option value="">Sin categoría</option>${optionsHtml}`;
    }
  }

  async function loadProducts() {
    const conditions = [];
    const params = [];

    if (state.filters.status === 'ACTIVE') {
      conditions.push('p.activo = 1');
    } else if (state.filters.status === 'INACTIVE') {
      conditions.push('p.activo = 0');
    } else if (state.filters.status === 'SUPPLIES') {
      conditions.push(`p.tipo = 'SUPPLY'`);
    }

    if (state.filters.categoryId === '__NONE__') {
      conditions.push('p.id_categoria IS NULL');
    } else if (state.filters.categoryId && state.filters.categoryId !== 'ALL') {
      conditions.push('p.id_categoria = ?');
      params.push(Number(state.filters.categoryId));
    }

    const q = (state.filters.search || '').trim();
    if (q) {
      conditions.push('(p.nombre LIKE ? OR p.codigo LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    state.products = await SqliteDb.query(
      `SELECT
         p.id,
         p.nombre,
         p.codigo,
         p.unidad,
         p.id_categoria,
         c.nombre AS categoria_nombre,
         p.tipo,
         p.isStock,
         p.peso_variable,
         p.costo,
         p.precio_venta,
         p.stock,
         p.stock_minimo,
         p.mayorista_activo,
         p.precio_mayorista,
         p.min_mayorista,
         p.activo
       FROM productos p
       LEFT JOIN categorias c ON c.id = p.id_categoria
       ${whereClause}
       ORDER BY p.nombre ASC, p.id ASC`,
      params
    );

    renderTable();
  }

  function renderTable() {
    if (!els.productsTableBody) return;

    if (els.productsCount) {
      const total = state.products.length;
      els.productsCount.textContent = `${total} ${total === 1 ? 'producto' : 'productos'}`;
    }

    if (!state.products.length) {
      els.productsTableBody.innerHTML =
        `<tr><td colspan="7" style="text-align:center; color:var(--muted); padding:20px;">No hay productos con esos filtros.</td></tr>`;
      return;
    }

    els.productsTableBody.innerHTML = state.products
      .map((p) => {
        const isActive = Number(p.activo) === 1;
        const hasStock = p.isStock == null ? true : Number(p.isStock) === 1;
        const isVariable = hasStock && Number(p.peso_variable) === 1;
        const stock = toNumber(p.stock, 0);
        const minStock = toNumber(p.stock_minimo, 0);
        const unit = escapeHtml(p.unidad || 'UND');

        let stockBadge = `<span class="pill">Servicio</span>`;
        if (hasStock) {
          stockBadge = `<span class="pill">${stock} ${unit}</span>`;
          if (stock <= 0) {
            stockBadge = `<span class="pill pill-danger">Agotado (${stock} ${unit})</span>`;
          } else if (minStock > 0 && stock <= minStock) {
            stockBadge = `<span class="pill pill-warn">Bajo (${stock} ${unit})</span>`;
          }
        }

        const badges = [];
        if (!hasStock) badges.push('<span class="pill">Sin inventario</span>');
        if (isVariable) badges.push('<span class="pill">Peso variable</span>');
        if (p.tipo === 'SUPPLY') badges.push('<span class="pill">Insumo</span>');
        if (Number(p.mayorista_activo) === 1 && p.precio_mayorista != null) {
          badges.push(`<span class="pill">Mayor $${toNumber(p.precio_mayorista, 0).toFixed(2)}</span>`);
        }

        const stockBtnHtml = hasStock
          ? `<button class="btn btn-sm" type="button" data-action="stock" data-id="${p.id}">Stock</button>`
          : '';

        return `
          <tr class="${isActive ? '' : 'row-inactive'}">
            <td>
              <strong>${escapeHtml(p.nombre)}</strong>
              <div style="font-size:11px; color:var(--muted); margin-top:2px;">
                ${p.codigo ? `Cód: ${escapeHtml(p.codigo)}` : 'Sin código'} ${badges.join(' ')}
              </div>
            </td>
            <td>${escapeHtml(p.categoria_nombre || 'Sin categoría')}</td>
            <td>$${toNumber(p.costo, 0).toFixed(2)}</td>
            <td><strong>$${toNumber(p.precio_venta, 0).toFixed(2)}</strong></td>
            <td>${stockBadge}</td>
            <td>${isActive ? 'Activo' : 'Inactivo'}</td>
            <td>
              <div style="display:flex; gap:6px;">
                ${stockBtnHtml}
                <button class="btn btn-sm" type="button" data-action="edit" data-id="${p.id}">Editar</button>
                <button class="btn btn-sm" type="button" data-action="toggle" data-id="${p.id}">
                  ${isActive ? 'Desactivar' : 'Activar'}
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function openProductModal(product) {
    els.productForm.reset();

    if (product) {
      els.productModalTitle.textContent = 'Editar producto';
      els.prodId.value = product.id;
      els.prodName.value = product.nombre || '';
      els.prodCode.value = product.codigo || '';
      els.prodUnit.value = product.unidad || 'UND';
      els.prodCategory.value = product.id_categoria ?? '';
      els.prodType.value = product.tipo || 'PRODUCT';
      els.prodCost.value = toNumber(product.costo, 0);
      els.prodRetailPrice.value = toNumber(product.precio_venta, 0);

      const hasStock = product.isStock == null ? true : Number(product.isStock) === 1;
      els.prodIsStock.checked = hasStock;
      els.prodStock.value = hasStock ? toNumber(product.stock, 0) : 0;
      els.prodMinStock.value = hasStock ? toNumber(product.stock_minimo, 0) : 0;
      els.prodVariableWeight.checked = hasStock && Number(product.peso_variable) === 1;

      const hasWholesale = Number(product.mayorista_activo) === 1;
      els.prodWholesaleEnabled.checked = hasWholesale;
      els.prodWholesalePrice.value = hasWholesale && product.precio_mayorista != null ? product.precio_mayorista : '';
      els.prodMinWholesale.value = product.min_mayorista || 1;
    } else {
      els.productModalTitle.textContent = 'Nuevo producto';
      els.prodId.value = '';
      els.prodUnit.value = 'UND';
      els.prodType.value = 'PRODUCT';
      els.prodCost.value = '0';
      els.prodRetailPrice.value = '0';
      els.prodIsStock.checked = true;
      els.prodStock.value = '0';
      els.prodMinStock.value = '0';
      els.prodVariableWeight.checked = false;
      els.prodWholesaleEnabled.checked = false;
      els.prodWholesalePrice.value = '';
      els.prodMinWholesale.value = '1';
    }

    toggleStockBox();
    toggleWholesaleBox();
    syncUnitStep();
    openModal(els.productModal);
    els.prodName.focus();
  }

  function openStockModal(product) {
    if (Number(product.isStock) === 0) return;
    els.stockProdId.value = product.id;
    els.stockProdName.textContent = `${product.nombre} (${product.unidad || 'UND'})`;
    els.stockNewValue.value = toNumber(product.stock, 0);
    els.stockReason.value = '';
    openModal(els.stockModal);
    els.stockNewValue.focus();
  }

  async function handleProductSubmit(e) {
    e.preventDefault();

    const name = (els.prodName.value || '').trim();
    if (!name) {
      alert('El nombre del producto es obligatorio.');
      return;
    }

    const id = els.prodId.value ? Number(els.prodId.value) : null;
    const code = (els.prodCode.value || '').trim() || null;
    const unit = els.prodUnit.value || 'UND';
    const idCategoria = els.prodCategory.value ? Number(els.prodCategory.value) : null;
    const tipo = els.prodType.value === 'SUPPLY' ? 'SUPPLY' : 'PRODUCT';
    const cost = Math.max(0, toNumber(els.prodCost.value, 0));
    const retailPrice = Math.max(0, toNumber(els.prodRetailPrice.value, 0));

    const isStock = els.prodIsStock.checked ? 1 : 0;
    const stock = isStock ? Math.max(0, toNumber(els.prodStock.value, 0)) : 0;
    const minStock = isStock ? Math.max(0, toNumber(els.prodMinStock.value, 0)) : 0;
    const pesoVariable = isStock && els.prodVariableWeight.checked ? 1 : 0;

    const hasWholesale = els.prodWholesaleEnabled.checked ? 1 : 0;
    const wholesaleRaw = els.prodWholesalePrice.value;
    const wholesaleVal = hasWholesale && wholesaleRaw !== '' ? Math.max(0, toNumber(wholesaleRaw, 0)) : null;
    const minWholesale = hasWholesale ? Math.max(0.001, toNumber(els.prodMinWholesale.value, 1)) : 1;

    if (id) {
      await SqliteDb.run(
        `UPDATE productos
         SET nombre = ?, codigo = ?, unidad = ?, id_categoria = ?, tipo = ?,
             isStock = ?, peso_variable = ?, costo = ?, precio_venta = ?,
             stock = ?, stock_minimo = ?,
             mayorista_activo = ?, precio_mayorista = ?, min_mayorista = ?,
             actualizado_en = datetime('now', 'localtime')
         WHERE id = ?`,
        [
          name, code, unit, idCategoria, tipo,
          isStock, pesoVariable, cost, retailPrice,
          stock, minStock,
          hasWholesale, wholesaleVal, minWholesale, id
        ]
      );
    } else {
      await SqliteDb.run(
        `INSERT INTO productos (
           nombre, codigo, unidad, id_categoria, tipo, isStock, peso_variable,
           costo, precio_venta, stock, stock_minimo,
           mayorista_activo, precio_mayorista, min_mayorista, activo
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          name, code, unit, idCategoria, tipo, isStock, pesoVariable,
          cost, retailPrice, stock, minStock,
          hasWholesale, wholesaleVal, minWholesale
        ]
      );
    }

    closeModal(els.productModal);
    await loadProducts();
  }

  async function handleStockSubmit(e) {
    e.preventDefault();
    const id = Number(els.stockProdId.value);
    const nextVal = toNumber(els.stockNewValue.value, -1);
    if (!id || nextVal < 0) {
      alert('Introduce una cantidad válida.');
      return;
    }

    await SqliteDb.run(
      `UPDATE productos
       SET stock = ?, actualizado_en = datetime('now', 'localtime')
       WHERE id = ? AND isStock = 1`,
      [nextVal, id]
    );

    closeModal(els.stockModal);
    await loadProducts();
  }

  async function handleCategorySubmit(e) {
    e.preventDefault();
    const catName = (els.newCategoryName.value || '').trim();
    if (!catName) return;

    await SqliteDb.run(
      `INSERT INTO categorias (nombre, activa)
       VALUES (?, 1)
       ON CONFLICT(nombre) DO UPDATE SET activa = 1`,
      [catName]
    );

    closeModal(els.categoryModal);
    await loadCategories();
    await loadProducts();
  }

  function detectDelimiter(headerLine) {
    const semicolons = (headerLine.match(/;/g) || []).length;
    const commas = (headerLine.match(/,/g) || []).length;
    return semicolons > commas ? ';' : ',';
  }

  function parseCsvLine(line, delimiter) {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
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
    const cleanText = String(text || '').replace(/^\uFEFF/, '');
    const lines = cleanText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 2) {
      throw new Error('El CSV debe tener cabecera y al menos una fila de datos.');
    }

    const delimiter = detectDelimiter(lines[0]);
    const rawHeaders = parseCsvLine(lines[0], delimiter).map((h) =>
      h.toLowerCase().replace(/\?/g, '').replace(/\s+/g, '')
    );

    const idx = (name) => rawHeaders.indexOf(name);
    const idxSku = idx('barcode') !== -1 ? idx('barcode') : idx('sku');
    const idxProd = idx('descri') !== -1 ? idx('descri') : idx('producto');
    const idxCat = idx('categoria');
    const idxCost = idx('pcosto');
    const idxPrice = idx('pventa');
    const idxUm = idx('um');
    const idxIsStock = idx('isstock');
    const idxStock = idx('saldo') !== -1 ? idx('saldo') : idx('stock');
    const idxMinStock = idx('minstock') !== -1 ? idx('minstock') : idx('stockmin');
    const idxMayor = idx('mayorista');
    const idxPMayor = idx('precio2') !== -1 ? idx('precio2') : idx('pmayorista');
    const idxMinMayor = idx('minmayor') !== -1 ? idx('minmayor') : idx('minmayorista');

    if (idxProd === -1) {
      throw new Error('Falta la columna "descri" o "producto" en la cabecera del CSV.');
    }

    const rows = [];
    for (let i = 1; i < lines.length; i += 1) {
      const cols = parseCsvLine(lines[i], delimiter);
      rows.push({
        sku: idxSku !== -1 ? cols[idxSku] : '',
        producto: idxProd !== -1 ? cols[idxProd] : '',
        categoria: idxCat !== -1 ? cols[idxCat] : '',
        pcosto: idxCost !== -1 ? cols[idxCost] : 0,
        pventa: idxPrice !== -1 ? cols[idxPrice] : 0,
        um: idxUm !== -1 ? cols[idxUm] : 'UND',
        isStock: idxIsStock !== -1 ? cols[idxIsStock] : '1',
        stock: idxStock !== -1 ? cols[idxStock] : 0,
        stockmin: idxMinStock !== -1 ? cols[idxMinStock] : 0,
        mayorista: idxMayor !== -1 ? cols[idxMayor] : '',
        pmayorista: idxPMayor !== -1 ? cols[idxPMayor] : '',
        minmayorista: idxMinMayor !== -1 ? cols[idxMinMayor] : 1
      });
    }
    return rows;
  }

  async function handleCsvImport(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;

    const text = await file.text();
    const parsedRows = parseProductsCsv(text);
    const catMap = new Map(
      state.categories.map((c) => [c.nombre.trim().toLowerCase(), Number(c.id)])
    );

    const statements = [];
    for (const r of parsedRows) {
      const nombre = String(r.producto || '').trim();
      if (!nombre) continue;

      const catName = String(r.categoria || '').trim();
      let idCat = catName ? catMap.get(catName.toLowerCase()) || null : null;
      if (catName && !idCat) {
        await SqliteDb.run(
          `INSERT INTO categorias (nombre, activa)
           VALUES (?, 1)
           ON CONFLICT(nombre) DO UPDATE SET activa = 1`,
          [catName]
        );
        const created = await SqliteDb.query(
          `SELECT id FROM categorias WHERE lower(nombre) = lower(?) LIMIT 1`,
          [catName]
        );
        if (created[0]) {
          idCat = Number(created[0].id);
          catMap.set(catName.toLowerCase(), idCat);
        }
      }

      const isStockRaw = String(r.isStock ?? '1').trim().toLowerCase();
      const isStock = isStockRaw === '0' || isStockRaw === 'no' || isStockRaw === 'false' ? 0 : 1;

      const mayorRaw = String(r.mayorista || '').trim().toLowerCase();
      const mayoristaActivo = mayorRaw === 'si' || mayorRaw === '1' || mayorRaw === 'true' ? 1 : 0;
      const pMayor = mayoristaActivo && r.pmayorista !== '' ? Math.max(0, toNumber(r.pmayorista, 0)) : null;
      const minMayor = Math.max(0.001, toNumber(r.minmayorista, 1));

      statements.push({
        sql: `INSERT INTO productos (
                nombre, codigo, unidad, id_categoria, tipo, isStock, peso_variable,
                costo, precio_venta, stock, stock_minimo,
                mayorista_activo, precio_mayorista, min_mayorista, activo
              ) VALUES (?, ?, ?, ?, 'PRODUCT', ?, 0, ?, ?, ?, ?, ?, ?, ?, 1)`,
        params: [
          nombre,
          String(r.sku || '').trim() || null,
          String(r.um || 'UND').trim().toUpperCase() || 'UND',
          idCat,
          isStock,
          Math.max(0, toNumber(r.pcosto, 0)),
          Math.max(0, toNumber(r.pventa, 0)),
          isStock ? Math.max(0, toNumber(r.stock, 0)) : 0,
          isStock ? Math.max(0, toNumber(r.stockmin, 0)) : 0,
          mayoristaActivo,
          pMayor,
          minMayor
        ]
      });
    }

    if (statements.length) {
      await SqliteDb.executeBatch(statements);
      await loadCategories();
      await loadProducts();
    }
  }

  function exportCsv() {
    const rows = [
      ['sku', 'producto', 'categoria', 'pcosto', 'pventa', 'um', 'isStock', 'stock', 'stockmin', 'peso_variable', 'mayorista?', 'pmayorista', 'minmayorista']
    ];

    state.products.forEach((p) => {
      const hasStock = p.isStock == null ? 1 : (Number(p.isStock) === 1 ? 1 : 0);
      const hasMayor = Number(p.mayorista_activo) === 1 && p.precio_mayorista != null;
      rows.push([
        p.codigo || '',
        p.nombre,
        p.categoria_nombre || '',
        toNumber(p.costo, 0),
        toNumber(p.precio_venta, 0),
        p.unidad || 'UND',
        hasStock,
        hasStock ? toNumber(p.stock, 0) : 0,
        hasStock ? toNumber(p.stock_minimo, 0) : 0,
        hasStock && Number(p.peso_variable) === 1 ? '1' : '0',
        hasMayor ? 'si' : 'no',
        hasMayor ? toNumber(p.precio_mayorista, 0) : '',
        hasMayor ? toNumber(p.min_mayorista, 1) : ''
      ]);
    });

    const csv = rows
      .map((r) => r.map((v) => `"${String(v).split('"').join('""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `productos_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  }

  function bindEvents() {
    if (els.filterSearch) {
      els.filterSearch.addEventListener('input', () => {
        state.filters.search = els.filterSearch.value;
        loadProducts().catch((err) => console.error('Error filtrando búsqueda:', err));
      });
    }

    if (els.filterCategory) {
      els.filterCategory.addEventListener('change', () => {
        state.filters.categoryId = els.filterCategory.value;
        loadProducts().catch((err) => console.error('Error filtrando categoría:', err));
      });
    }

    if (els.filterStatus) {
      els.filterStatus.addEventListener('change', () => {
        state.filters.status = els.filterStatus.value;
        loadProducts().catch((err) => console.error('Error filtrando estado:', err));
      });
    }

    if (els.btnNewProduct) {
      els.btnNewProduct.addEventListener('click', () => openProductModal(null));
    }

    if (els.btnManageCategories) {
      els.btnManageCategories.addEventListener('click', () => {
        if (els.newCategoryName) els.newCategoryName.value = '';
        openModal(els.categoryModal);
      });
    }

    if (els.btnExportCsv) {
      els.btnExportCsv.addEventListener('click', exportCsv);
    }

    if (els.btnImportCsv && els.csvFileInput) {
      els.btnImportCsv.addEventListener('click', () => {
        els.csvFileInput.value = '';
        els.csvFileInput.click();
      });
      els.csvFileInput.addEventListener('change', (e) => {
        handleCsvImport(e).catch((err) => alert(err && err.message ? err.message : 'Error al importar CSV.'));
      });
    }

    if (els.productsTableBody) {
      els.productsTableBody.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const action = btn.dataset.action;
        const product = state.products.find((p) => Number(p.id) === id);
        if (!product) return;

        if (action === 'edit') openProductModal(product);
        if (action === 'stock') openStockModal(product);
        if (action === 'toggle') {
          const nextActive = Number(product.activo) === 1 ? 0 : 1;
          await SqliteDb.run(
            `UPDATE productos
             SET activo = ?, actualizado_en = datetime('now', 'localtime')
             WHERE id = ?`,
            [nextActive, id]
          );
          await loadProducts();
        }
      });
    }

    if (els.prodUnit) els.prodUnit.addEventListener('change', syncUnitStep);
    if (els.prodIsStock) els.prodIsStock.addEventListener('change', toggleStockBox);
    if (els.prodVariableWeight) els.prodVariableWeight.addEventListener('change', syncUnitStep);
    if (els.prodWholesaleEnabled) els.prodWholesaleEnabled.addEventListener('change', toggleWholesaleBox);

    if (els.productForm) {
      els.productForm.addEventListener('submit', (e) => {
        handleProductSubmit(e).catch((err) => alert(err && err.message ? err.message : 'Error al guardar.'));
      });
    }

    if (els.stockForm) {
      els.stockForm.addEventListener('submit', (e) => {
        handleStockSubmit(e).catch((err) => alert(err && err.message ? err.message : 'Error al actualizar stock.'));
      });
    }

    if (els.categoryForm) {
      els.categoryForm.addEventListener('submit', (e) => {
        handleCategorySubmit(e).catch((err) => alert(err && err.message ? err.message : 'Error al crear categoría.'));
      });
    }

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.closeModal);
        closeModal(target);
      });
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (typeof renderSidebar === 'function') {
      renderSidebar('productos');
    }

    cacheElements();
    populateUnitsSelect();
    bindEvents();

    try {
      await SqliteDb.init();
      await loadCategories();
      await loadProducts();
    } catch (err) {
      console.error('Error inicializando SQLite en Productos:', err);
    }
  });
})();