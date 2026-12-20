var POS_DB_KEY = 'smartbiz_pos_db_v1';

var DEFAULT_POS_DB = {
  categories: ['Alimentos', 'Bebidas', 'Granos', 'Dulces', 'Limpieza', 'Insumos'],
  units: [
    { code: 'u', label: 'Unidad (u)', allowDecimals: false },
    { code: 'bot', label: 'Botella (bot)', allowDecimals: false },
    { code: 'lb', label: 'Libra (lb)', allowDecimals: true },
    { code: 'kg', label: 'Kilogramo (kg)', allowDecimals: true },
    { code: 'paq', label: 'Paquete (paq)', allowDecimals: false },
    { code: 'lata', label: 'Lata (lata)', allowDecimals: false },
    { code: 'caja', label: 'Caja (caja)', allowDecimals: false }
  ],
  products: [
    { id: 1, uuid: 'prod-1', code: 'ACE01', name: 'Aceite de cocina 1 L', unit: 'bot', category: 'Alimentos', type: 'PRODUCT', cost: 380, retailPrice: 520, wholesalePrice: 480, minWholesale: 1, stock: 195, minStock: 20, active: true },
    { id: 2, uuid: 'prod-2', code: 'AGU01', name: 'Agua mineral 1.5 L', unit: 'bot', category: 'Bebidas', type: 'PRODUCT', cost: 60, retailPrice: 100, wholesalePrice: null, minWholesale: 1, stock: 177, minStock: 25, active: true },
    { id: 3, uuid: 'prod-3', code: 'ARR01', name: 'Arroz', unit: 'lb', category: 'Granos', type: 'PRODUCT', cost: 55, retailPrice: 85, wholesalePrice: 75, minWholesale: 10, stock: 601.5, minStock: 50, active: true },
    { id: 4, uuid: 'prod-4', code: 'CAF01', name: 'Café molido 250 g', unit: 'paq', category: 'Alimentos', type: 'PRODUCT', cost: 290, retailPrice: 420, wholesalePrice: null, minWholesale: 1, stock: 259, minStock: 15, active: true },
    { id: 5, uuid: 'prod-5', code: 'CER01', name: 'Cerveza Cristal', unit: 'lata', category: 'Bebidas', type: 'PRODUCT', cost: 110, retailPrice: 180, wholesalePrice: 160, minWholesale: 24, stock: 286, minStock: 30, active: true }
  ],
  sales: [],
  inventoryMovements: [],
  syncQueue: []
};

function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

var PosStore = {
  getDb: function () {
    var raw = localStorage.getItem(POS_DB_KEY);
    if (!raw) {
      var fresh = cloneData(DEFAULT_POS_DB);
      localStorage.setItem(POS_DB_KEY, JSON.stringify(fresh));
      return fresh;
    }

    try {
      var parsed = JSON.parse(raw) || {};
      return {
        categories: Array.isArray(parsed.categories) && parsed.categories.length
          ? parsed.categories
          : DEFAULT_POS_DB.categories.slice(),
        units: Array.isArray(parsed.units) && parsed.units.length
          ? parsed.units
          : DEFAULT_POS_DB.units.slice(),
        products: Array.isArray(parsed.products) ? parsed.products : [],
        sales: Array.isArray(parsed.sales) ? parsed.sales : [],
        inventoryMovements: Array.isArray(parsed.inventoryMovements) ? parsed.inventoryMovements : [],
        syncQueue: Array.isArray(parsed.syncQueue) ? parsed.syncQueue : []
      };
    } catch (e) {
      var fallbackFresh = cloneData(DEFAULT_POS_DB);
      localStorage.setItem(POS_DB_KEY, JSON.stringify(fallbackFresh));
      return fallbackFresh;
    }
  },

  saveDb: function (db) {
    localStorage.setItem(POS_DB_KEY, JSON.stringify(db));
  },

  generateUuid: function () {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2);
  },

  enqueueSync: function (db, entityType, action, payload) {
    db.syncQueue.push({
      queueId: this.generateUuid(),
      entityType: entityType,
      action: action,
      payload: payload,
      createdAt: new Date().toISOString(),
      syncStatus: 'PENDING'
    });
  },

  getProducts: function () {
    return this.getDb().products;
  },

  getCategories: function () {
    return this.getDb().categories;
  },

  getUnits: function () {
    return this.getDb().units;
  },

  addCategory: function (name) {
    var clean = String(name || '').trim();
    if (!clean) return;
    var db = this.getDb();
    var exists = db.categories.some(function (c) {
      return String(c).toLowerCase() === clean.toLowerCase();
    });
    if (!exists) {
      db.categories.push(clean);
      this.enqueueSync(db, 'CATEGORY', 'UPSERT', { name: clean });
      this.saveDb(db);
    }
  },

  upsertProduct: function (productData) {
    var db = this.getDb();
    var code = String(productData.code || '').trim();

    if (code) {
      var dup = db.products.find(function (p) {
        return String(p.code || '').toLowerCase() === code.toLowerCase() &&
          String(p.id) !== String(productData.id || '');
      });
      if (dup) {
        throw new Error('Ya existe un producto con el código "' + code + '" (' + dup.name + ').');
      }
    }

    var saved;
    if (productData.id) {
      saved = db.products.find(function (p) {
        return String(p.id) === String(productData.id);
      });
      if (!saved) throw new Error('Producto no encontrado.');
      saved.name = String(productData.name || '').trim();
      saved.code = code;
      saved.unit = productData.unit;
      saved.category = productData.category;
      saved.type = productData.type;
      saved.cost = Number.isFinite(Number(productData.cost)) ? Number(productData.cost) : 0;
      saved.retailPrice = Number.isFinite(Number(productData.retailPrice)) ? Number(productData.retailPrice) : 0;
      saved.wholesalePrice = productData.wholesalePrice !== null && productData.wholesalePrice !== undefined && productData.wholesalePrice !== ''
        ? Number(productData.wholesalePrice)
        : null;
      saved.minWholesale = Number.isFinite(Number(productData.minWholesale)) && Number(productData.minWholesale) > 0
        ? Number(productData.minWholesale)
        : 1;
      saved.stock = Number.isFinite(Number(productData.stock)) ? Number(productData.stock) : 0;
      saved.minStock = Number.isFinite(Number(productData.minStock)) ? Number(productData.minStock) : 0;
      saved.updatedAt = new Date().toISOString();
    } else {
      var nextId = db.products.reduce(function (max, p) {
        return Math.max(max, Number(p.id) || 0);
      }, 0) + 1;
      saved = {
        id: nextId,
        uuid: this.generateUuid(),
        name: String(productData.name || '').trim(),
        code: code,
        unit: productData.unit || 'u',
        category: productData.category || (db.categories[0] || 'General'),
        type: productData.type || 'PRODUCT',
        cost: Number.isFinite(Number(productData.cost)) ? Number(productData.cost) : 0,
        retailPrice: Number.isFinite(Number(productData.retailPrice)) ? Number(productData.retailPrice) : 0,
        wholesalePrice: productData.wholesalePrice !== null && productData.wholesalePrice !== undefined && productData.wholesalePrice !== ''
          ? Number(productData.wholesalePrice)
          : null,
        minWholesale: Number.isFinite(Number(productData.minWholesale)) && Number(productData.minWholesale) > 0
          ? Number(productData.minWholesale)
          : 1,
        stock: Number.isFinite(Number(productData.stock)) ? Number(productData.stock) : 0,
        minStock: Number.isFinite(Number(productData.minStock)) ? Number(productData.minStock) : 0,
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.products.push(saved);
    }

    this.enqueueSync(db, 'PRODUCT', 'UPSERT', saved);
    this.saveDb(db);
    return saved;
  },

  toggleProductActive: function (id) {
    var db = this.getDb();
    var prod = db.products.find(function (p) {
      return String(p.id) === String(id);
    });
    if (!prod) return null;
    prod.active = !prod.active;
    prod.updatedAt = new Date().toISOString();
    this.enqueueSync(db, 'PRODUCT', 'TOGGLE_ACTIVE', { id: prod.id, uuid: prod.uuid, active: prod.active });
    this.saveDb(db);
    return prod;
  },

  quickAdjustStock: function (id, newStock, reason) {
    var db = this.getDb();
    var prod = db.products.find(function (p) {
      return String(p.id) === String(id);
    });
    if (!prod) return null;
    var prevStock = Number(prod.stock) || 0;
    var nextStock = Number(newStock) || 0;
    prod.stock = nextStock;
    prod.updatedAt = new Date().toISOString();

    var movement = {
      uuid: this.generateUuid(),
      productId: prod.id,
      type: 'ADJUSTMENT',
      prevStock: prevStock,
      newStock: nextStock,
      diff: Number((nextStock - prevStock).toFixed(4)),
      reason: reason || 'Ajuste rápido desde Productos',
      createdAt: new Date().toISOString()
    };
    db.inventoryMovements.push(movement);
    this.enqueueSync(db, 'INVENTORY_MOVEMENT', 'CREATE', movement);
    this.saveDb(db);
    return prod;
  },

  importProductsFromCsvRows: function (rows) {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('El archivo CSV no contiene filas válidas.');
    }

    var db = this.getDb();
    var addedCategories = 0;
    var createdProducts = 0;
    var updatedProducts = 0;
    var distinctCategories = [];

    rows.forEach(function (r) {
      var cat = String(r.categoria || '').trim();
      if (cat && distinctCategories.indexOf(cat) === -1) {
        distinctCategories.push(cat);
      }
    });

    var self = this;
    distinctCategories.forEach(function (cat) {
      var exists = db.categories.some(function (c) {
        return String(c).toLowerCase() === cat.toLowerCase();
      });
      if (!exists) {
        db.categories.push(cat);
        addedCategories += 1;
        self.enqueueSync(db, 'CATEGORY', 'UPSERT', { name: cat });
      }
    });

    rows.forEach(function (r) {
      var name = String(r.producto || '').trim();
      if (!name) return;

      var sku = String(r.sku || '').trim();
      var category = String(r.categoria || '').trim() || (db.categories[0] || 'General');
      var unit = String(r.um || 'u').trim() || 'u';
      var cost = Number.isFinite(parseFloat(r.pcosto)) ? parseFloat(r.pcosto) : 0;
      var retailPrice = Number.isFinite(parseFloat(r.pventa)) ? parseFloat(r.pventa) : 0;
      var stock = Number.isFinite(parseFloat(r.stock)) ? parseFloat(r.stock) : 0;
      var minStock = Number.isFinite(parseFloat(r.stockmin)) ? parseFloat(r.stockmin) : 0;

      var rawMayor = String(r.mayorista !== undefined && r.mayorista !== null ? r.mayorista : '').trim().toLowerCase();
      var isWholesale = ['1', 'true', 'si', 'sí', 'yes', 'y', 's', 'x'].indexOf(rawMayor) !== -1;
      var parsedWholesalePrice = parseFloat(r.pmayorista);
      var parsedMinWholesale = parseFloat(r.minmayorista);

      var wholesalePrice = isWholesale && Number.isFinite(parsedWholesalePrice) ? parsedWholesalePrice : null;
      var minWholesale = isWholesale && Number.isFinite(parsedMinWholesale) && parsedMinWholesale > 0 ? parsedMinWholesale : 1;

      var existing = sku
        ? db.products.find(function (p) { return String(p.code || '').trim().toLowerCase() === sku.toLowerCase(); })
        : db.products.find(function (p) { return String(p.name || '').trim().toLowerCase() === name.toLowerCase(); });

      if (existing) {
        existing.name = name;
        existing.code = sku || existing.code || '';
        existing.category = category;
        existing.unit = unit;
        existing.cost = cost;
        existing.retailPrice = retailPrice;
        existing.wholesalePrice = wholesalePrice;
        existing.minWholesale = minWholesale;
        existing.stock = stock;
        existing.minStock = minStock;
        existing.active = true;
        existing.updatedAt = new Date().toISOString();
        updatedProducts += 1;
        self.enqueueSync(db, 'PRODUCT', 'UPSERT', existing);
      } else {
        var nextId = db.products.reduce(function (max, p) {
          return Math.max(max, Number(p.id) || 0);
        }, 0) + 1;
        var created = {
          id: nextId,
          uuid: self.generateUuid(),
          name: name,
          code: sku,
          unit: unit,
          category: category,
          type: category.toLowerCase() === 'insumos' ? 'SUPPLY' : 'PRODUCT',
          cost: cost,
          retailPrice: retailPrice,
          wholesalePrice: wholesalePrice,
          minWholesale: minWholesale,
          stock: stock,
          minStock: minStock,
          active: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        db.products.push(created);
        createdProducts += 1;
        self.enqueueSync(db, 'PRODUCT', 'UPSERT', created);
      }
    });

    this.saveDb(db);

    return {
      addedCategories: addedCategories,
      createdProducts: createdProducts,
      updatedProducts: updatedProducts
    };
  },

  recordSale: function (saleData) {
    var db = this.getDb();
    var items = Array.isArray(saleData.items) ? saleData.items : [];
    if (items.length === 0) {
      throw new Error('No hay productos en la venta.');
    }

    var total = items.reduce(function (acc, item) {
      return acc + (Number(item.lineTotal) || 0);
    }, 0);

    var saleRecord = {
      id: db.sales.reduce(function (max, s) {
        return Math.max(max, Number(s.id) || 0);
      }, 0) + 1,
      uuid: this.generateUuid(),
      priceMode: saleData.priceMode || 'RETAIL',
      customerName: String(saleData.customerName || 'Consumidor final').trim(),
      paymentMethod: saleData.paymentMethod || 'CASH',
      cashReceived: saleData.cashReceived !== null && saleData.cashReceived !== undefined ? Number(saleData.cashReceived) : null,
      transferAmount: saleData.transferAmount !== null && saleData.transferAmount !== undefined ? Number(saleData.transferAmount) : null,
      changeDue: saleData.changeDue !== null && saleData.changeDue !== undefined ? Number(saleData.changeDue) : 0,
      total: Number(total.toFixed(2)),
      items: items.map(function (it) {
        return {
          productId: it.productId,
          uuid: it.uuid,
          code: it.code || '',
          name: it.name,
          unit: it.unit,
          qty: Number(it.qty),
          unitPrice: Number(it.unitPrice),
          lineTotal: Number(it.lineTotal)
        };
      }),
      createdAt: new Date().toISOString()
    };

    db.sales.push(saleRecord);

    var self = this;
    items.forEach(function (it) {
      var prod = db.products.find(function (p) {
        return String(p.id) === String(it.productId);
      });
      if (!prod) return;
      var prevStock = Number(prod.stock) || 0;
      var qtySold = Number(it.qty) || 0;
      var nextStock = Math.max(0, Number((prevStock - qtySold).toFixed(4)));
      prod.stock = nextStock;
      prod.updatedAt = new Date().toISOString();

      var movement = {
        uuid: self.generateUuid(),
        productId: prod.id,
        type: 'SALE',
        refSaleUuid: saleRecord.uuid,
        prevStock: prevStock,
        newStock: nextStock,
        diff: Number((nextStock - prevStock).toFixed(4)),
        reason: 'Venta #' + saleRecord.id,
        createdAt: saleRecord.createdAt
      };
      db.inventoryMovements.push(movement);
    });

    this.enqueueSync(db, 'SALE', 'CREATE', saleRecord);
    this.saveDb(db);
    return saleRecord;
  }
};