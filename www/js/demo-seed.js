/**
 * /js/demoSeed.js
 * Concentra toda la data demo del POS.
 * En producción: omitir del HTML o invocar solo desde un botón "Cargar demo".
 */
(() => {
  const DEMO_DATA = {
    categorias: [
      { id: 1, codigo: 'LIQ', nombre: 'Liquidos', descripcion: '', sinComision: 0, comisionTipo: 'PCT', comisionValor: 3, activo: 1 },
      { id: 2, codigo: 'BEB', nombre: 'Bebidas', descripcion: '', sinComision: 0, comisionTipo: 'PCT', comisionValor: 5, activo: 1 },
      { id: 3, codigo: 'MER', nombre: 'Mercado', descripcion: '', sinComision: 0, comisionTipo: '', comisionValor: 0, activo: 1 },
      { id: 4, codigo: 'ASE', nombre: 'Aseo', descripcion: '', sinComision: 1, comisionTipo: '', comisionValor: 0, activo: 1 },
      { id: 5, codigo: 'CON', nombre: 'Confituras', descripcion: '', sinComision: 0, comisionTipo: 'MONTO', comisionValor: 0.25, activo: 1 },
      { id: 6, codigo: 'CNG', nombre: 'Congelados', descripcion: '', sinComision: 0, comisionTipo: 'PCT', comisionValor: 4, activo: 1 }
    ],
    tipo_clientes: [
      { id: 1, nombre: 'Minorista', activo: 1 },
      { id: 2, nombre: 'Mayorista', activo: 1 },
      { id: 3, nombre: 'VIP / Crédito', activo: 1 }
    ],
    clientes: [
      { id: 1, nombre: 'Consumidor Final', tipo_cliente: 'Minorista', telefono: '', email: '', direccion: 'Venta en mostrador', debito: 0, allowCredit: 0, activo: 1 },
      { id: 2, nombre: 'Distribuidora El Sol', tipo_cliente: 'Mayorista', telefono: '555-0102', email: 'compras@elsol.example', direccion: 'Av. Central #45', debito: 1250.0, allowCredit: 1, activo: 1 },
      { id: 3, nombre: 'Cafetería Central', tipo_cliente: 'VIP / Crédito', telefono: '555-0198', email: 'admin@cafecentral.example', direccion: 'Calle 12 y Parque', debito: 480.5, allowCredit: 1, activo: 1 },
      { id: 4, nombre: 'Elena Vargas', tipo_cliente: 'Minorista', telefono: '555-0144', email: '', direccion: '', debito: 0, allowCredit: 0, activo: 0 }
    ],
    monedas: [
      { id: 1, codigo: 'USD', nombre: 'Dólar estadounidense', simbolo: '$', tasaCambio: 1, esBase: 1, permiteEfectivo: 1, denominaciones: [100, 50, 20, 10, 5, 1, 0.25, 0.1, 0.05, 0.01], activo: 1 },
      { id: 2, codigo: 'MN', nombre: 'Moneda Nacional', simbolo: '$MN', tasaCambio: 120, esBase: 0, permiteEfectivo: 1, denominaciones: [1000, 500, 200, 100, 50, 20, 10, 5, 1], activo: 1 },
      { id: 3, codigo: 'TX', nombre: 'Transferencia / Tarjeta', simbolo: 'TX', tasaCambio: 1, esBase: 0, permiteEfectivo: 0, denominaciones: [], activo: 1 },
      { id: 4, codigo: 'ZELLE', nombre: 'Zelle USD', simbolo: 'ZL$', tasaCambio: 1, esBase: 0, permiteEfectivo: 0, denominaciones: [], activo: 0 }
    ],
    unidades: [
      { id: 1, nombre: 'Unidad', abreviatura: 'und', activo: 1 },
      { id: 2, nombre: 'Kilogramo', abreviatura: 'kg', activo: 1 },
      { id: 3, nombre: 'Litro', abreviatura: 'lt', activo: 1 }
    ],
    usuarios: [
      { id: 1, nombre: 'Carlos Mendoza', usuario: 'admin', rol: 'Admin', roleCode: 'ADMIN', pin: '1111', telefono: '555-0201', activo: 1 },
      { id: 2, nombre: 'Laura Gómez', usuario: 'lgomez', rol: 'Manager', roleCode: 'MANAGER', pin: '2222', telefono: '555-0202', activo: 1 },
      { id: 3, nombre: 'Sofía Pérez', usuario: 'cajero_x1', rol: 'Cajero', roleCode: 'X', pin: '3333', telefono: '555-0203', activo: 1 },
      { id: 4, nombre: 'Diego Ruiz', usuario: 'cajero_x2', rol: 'Cajero', roleCode: 'X', pin: '4444', telefono: '555-0204', activo: 1 }
    ],
    productos: [
      // Bebidas (5)
      { id: 1, sku: 'BEB-001', nombre: 'Café Americano', categoria: 'Bebidas', unidad: 'und', precio: 2.5, costo: 0.8, precioMayorista: 1.95, stock: 45, activo: 1 },
      { id: 2, sku: 'BEB-002', nombre: 'Agua Mineral 1L', categoria: 'Bebidas', unidad: 'lt', precio: 1.5, costo: 0.55, precioMayorista: 1.15, stock: 80, activo: 1 },
      { id: 3, sku: 'BEB-003', nombre: 'Jugo Naranja Natural', categoria: 'Bebidas', unidad: 'lt', precio: 3.6, costo: 1.4, precioMayorista: 2.9, stock: 30, activo: 1 },
      { id: 4, sku: 'BEB-004', nombre: 'Refresco Cola 2L', categoria: 'Bebidas', unidad: 'und', precio: 3.2, costo: 1.65, precioMayorista: 2.65, stock: 52, activo: 1 },
      { id: 5, sku: 'BEB-005', nombre: 'Té Helado Limón', categoria: 'Bebidas', unidad: 'und', precio: 2.25, costo: 0.9, precioMayorista: 1.75, stock: 38, activo: 1 },

      // Mercado (5)
      { id: 6, sku: 'MER-001', nombre: 'Arroz Blanco 1kg', categoria: 'Mercado', unidad: 'kg', precio: 2.1, costo: 1.25, precioMayorista: 1.75, stock: 95, activo: 1 },
      { id: 7, sku: 'MER-002', nombre: 'Aceite Girasol 1L', categoria: 'Mercado', unidad: 'lt', precio: 4.25, costo: 2.9, precioMayorista: 3.65, stock: 18, activo: 1 },
      { id: 8, sku: 'MER-003', nombre: 'Azúcar Refinada 1kg', categoria: 'Mercado', unidad: 'kg', precio: 1.9, costo: 1.1, precioMayorista: 1.55, stock: 64, activo: 1 },
      { id: 9, sku: 'MER-004', nombre: 'Harina de Trigo 1kg', categoria: 'Mercado', unidad: 'kg', precio: 1.8, costo: 0.95, precioMayorista: 1.45, stock: 70, activo: 1 },
      { id: 10, sku: 'MER-005', nombre: 'Pasta Espagueti 500g', categoria: 'Mercado', unidad: 'und', precio: 1.65, costo: 0.85, precioMayorista: 1.3, stock: 55, activo: 1 },

      // Aseo (5)
      { id: 11, sku: 'ASE-001', nombre: 'Detergente Líquido 1L', categoria: 'Aseo', unidad: 'lt', precio: 5.4, costo: 3.1, precioMayorista: 4.4, stock: 32, activo: 1 },
      { id: 12, sku: 'ASE-002', nombre: 'Jabón de Manos Barra', categoria: 'Aseo', unidad: 'und', precio: 1.4, costo: 0.65, precioMayorista: 1.05, stock: 110, activo: 1 },
      { id: 13, sku: 'ASE-003', nombre: 'Cloro Desinfectante 1L', categoria: 'Aseo', unidad: 'lt', precio: 2.0, costo: 0.95, precioMayorista: 1.55, stock: 60, activo: 1 },
      { id: 14, sku: 'ASE-004', nombre: 'Lavavajillas Concentrado', categoria: 'Aseo', unidad: 'und', precio: 3.1, costo: 1.6, precioMayorista: 2.5, stock: 40, activo: 1 },
      { id: 15, sku: 'ASE-005', nombre: 'Esponja Multiuso Pack', categoria: 'Aseo', unidad: 'und', precio: 1.75, costo: 0.75, precioMayorista: 1.3, stock: 75, activo: 1 }
    ],
    parameter: [
      { id: 1, variable: 'COMISION_GENERICA_TIPO', tipo: 'string', valor: 'PCT', descripcion: 'Tipo de comisión genérica si producto y categoría no definen una (PCT o MONTO)', roles_accesos: ['Admin', 'Manager'] },
      { id: 2, variable: 'COMISION_GENERICA_VALOR', tipo: 'number', valor: '0', descripcion: 'Valor de la comisión genérica (% si es PCT o monto fijo si es MONTO)', roles_accesos: ['Admin', 'Manager'] },
      { id: 3, variable: 'COMISION_CALCULAR_EN_CIERRE', tipo: 'boolean', valor: 'true', descripcion: 'Calcula y desglosa comisiones de trabajadores al cerrar turno', roles_accesos: ['Admin', 'Manager', 'Jefe de turno'] },
      { id: 4, variable: 'NEGOCIO_NOMBRE', tipo: 'string', valor: 'SmartBiz POS', descripcion: 'Nombre comercial del negocio mostrado en pantallas y tickets', roles_accesos: ['Admin', 'Manager', 'Jefe de turno', 'Cajero'] },
      { id: 5, variable: 'NEGOCIO_TELEFONO', tipo: 'string', valor: '340989038', descripcion: 'Teléfono de contacto del establecimiento', roles_accesos: ['Admin', 'Manager'] },
      { id: 6, variable: 'NEGOCIO_DIRECCION', tipo: 'string', valor: 'Paseo de Extremadura #312/ 2B', descripcion: 'Dirección del local para encabezados o comprobantes', roles_accesos: ['Admin', 'Manager'] },
      { id: 7, variable: 'MONEDA_BASE_CODIGO', tipo: 'string', valor: 'USD', descripcion: 'Código de moneda base de referencia del sistema', roles_accesos: ['Admin', 'Manager'] },
      { id: 8, variable: 'PERMITE_CREDITO_GLOBAL', tipo: 'boolean', valor: 'true', descripcion: 'Habilita ventas a crédito cuando el tipo de cliente lo permita', roles_accesos: ['Admin', 'Manager', 'Jefe de turno'] },
      { id: 9, variable: 'IMPRESORA_ANCHO_MM', tipo: 'number', valor: '58', descripcion: 'Ancho de papel térmico en milímetros (58 o 80)', roles_accesos: ['Admin', 'Manager', 'Jefe de turno'] },
      { id: 10, variable: 'IMPRESORA_AUTO_TICKET', tipo: 'boolean', valor: 'true', descripcion: 'Genera o envía ticket automáticamente al confirmar una venta', roles_accesos: ['Admin', 'Manager', 'Jefe de turno', 'Cajero'] },
      { id: 11, variable: 'SYNC_NUBE_HABILITADA', tipo: 'boolean', valor: 'false', descripcion: 'Activa la sincronización periódica de datos con el servidor/nube', roles_accesos: ['Admin'] },
      { id: 12, variable: 'SYNC_NUBE_ENDPOINT', tipo: 'string', valor: '', descripcion: 'URL base del endpoint de sincronización o API', roles_accesos: ['Admin'] },
      { id: 13, variable: 'SYNC_NUBE_INTERVALO_SEG', tipo: 'number', valor: '300', descripcion: 'Intervalo de sincronización automática en segundos', roles_accesos: ['Admin'] },
      { id: 14, variable: 'SYNC_NUBE_API_KEY', tipo: 'string', valor: '', descripcion: 'Clave o token de sincronización (pendiente de cifrar en backend)', roles_accesos: ['Admin'] },
      { id: 15, variable: 'LICENCIA_CLAVE', tipo: 'string', valor: '', descripcion: 'Clave de activación del software (pendiente de cifrar)', roles_accesos: ['Admin'] },
      { id: 16, variable: 'ID_LOCALIDAD', tipo: 'string', valor: '10-001', descripcion: 'Identificador o número de la localidad/sucursal del POS', roles_accesos: ['Admin', 'Manager', 'Jefe de turno'] }
    ]
  };

  function clone(items) {
    return items.map((x) => ({
      ...x,
      denominaciones: Array.isArray(x.denominaciones) ? x.denominaciones.slice() : x.denominaciones,
      roles_accesos: Array.isArray(x.roles_accesos) ? x.roles_accesos.slice() : x.roles_accesos
    }));
  }

  async function seedCollections(keys = Object.keys(DEMO_DATA), overwrite = false) {
    if (!window.DataService) return;
    const store = await DataService.getStore();
    let changed = false;

    for (const key of keys) {
      if (!DEMO_DATA[key]) continue;
      const current = store[key];
      const isEmpty = !Array.isArray(current) || current.length === 0;
      if (overwrite || isEmpty) {
        store[key] = clone(DEMO_DATA[key]);
        changed = true;
      }
    }

    if (changed) {
      await DataService.setStore(store);
    }
  }

  async function clearDemo(keys = Object.keys(DEMO_DATA)) {
    if (!window.DataService) return;
    const store = await DataService.getStore();
    for (const key of keys) {
      store[key] = [];
    }
    await DataService.setStore(store);
  }

  window.DemoSeed = {
    DATA: DEMO_DATA,
    seedIfEmpty: (keys) => seedCollections(keys, false),
    seedAll: (keys) => seedCollections(keys, true),
    clearDemo
  };
})();