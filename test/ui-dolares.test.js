import { describe, it, expect, beforeEach } from 'vitest';
import { loadApp } from './helpers/loadApp.js';
import { seedBase } from './helpers/fixtures.js';
import { mockSb } from './helpers/mockSb.js';

// Módulo Dólares: los movimientos en USD van a la misma tabla "movimientos" (moneda 'USD') pero
// viven en STATE.movimientosUsd, así ningún informe en pesos los suma. Una compra/venta son dos
// movimientos unidos por cambio_id: el de USD y el de pesos (que sí cuenta en Saldos).
function seedDolares(win) {
  seedBase(win);
  win.STATE.centros.find(c => c.id === 'c-ef').moneda = 'AMBAS'; // Franco: misma cuenta, pesos y dólares
  win.STATE.centros.push({ id: 'c-da', codigo: 'DA', nombre: 'Dólares Ana', moneda: 'USD' }); // Ana: CC solo en USD
  win.STATE.categorias.push({ id: 'cat-inv', nombre: 'Ahorro', tipo: 'inversion' });
  win.STATE.movimientosUsd = [];
}
function setVal(win, id, value) { win.document.getElementById(id).value = value; }

describe('Dólares', () => {
  let win, sbMock;
  beforeEach(() => {
    win = loadApp();
    seedDolares(win);
    sbMock = mockSb();
    win.sb = sbMock.client;
    win.STATE.activeTab = 'dolares';
    win.render();
    win.handleAction('abrir-dolares', 'compra'); // el formulario se abre en un modal con "+ Compra"
  });

  it('una compra crea el movimiento en USD y el egreso en pesos vinculado', async () => {
    setVal(win, 'f-usd-fecha', '2026-10-01');
    setVal(win, 'f-usd-cantidad', '100');
    setVal(win, 'f-usd-centro', 'c-da');
    setVal(win, 'f-usd-monto-ars', '130000');
    setVal(win, 'f-usd-centro-ars', 'c-ef');
    setVal(win, 'f-usd-categoria', 'cat-inv');
    await win.handleAction('save-dolares', '');

    expect(win.STATE.dolaresFormMsg).toBeNull();
    expect(win.STATE.movimientosUsd).toHaveLength(1);
    const usd = win.STATE.movimientosUsd[0];
    expect(usd).toMatchObject({ moneda: 'USD', centroId: 'c-da', ingreso: 100, egreso: 0 });
    expect(win.STATE.movimientos).toHaveLength(1);
    const ars = win.STATE.movimientos[0];
    expect(ars).toMatchObject({ moneda: 'ARS', centroId: 'c-ef', egreso: 130000, cambioId: usd.cambioId });
    expect(usd.cambioId).toBeTruthy();

    const inserts = sbMock.calls.filter(c => c.op === 'insert');
    expect(inserts.map(c => c.rows.moneda)).toEqual(['USD', undefined]);

    expect(win.calcularSaldosUsd().totalAna).toBe(100);
    expect(win.calcularSaldos().totalFranco).toBe(-130000); // los pesos sí salen del CC en pesos
  });

  it('pide pesos, CC en pesos y categoría para una compra', async () => {
    setVal(win, 'f-usd-fecha', '2026-10-01');
    setVal(win, 'f-usd-cantidad', '100');
    setVal(win, 'f-usd-centro', 'c-da');
    await win.handleAction('save-dolares', '');
    expect(win.STATE.dolaresFormMsg).toMatch(/pesos/);
    expect(sbMock.calls).toHaveLength(0);
  });

  it('un gasto en dólares no crea nada en pesos', async () => {
    setVal(win, 'f-usd-tipo', 'egreso');
    win.STATE.dolaresDraft = Object.assign(win.getDolaresFormValues(), { tipo: 'egreso' });
    win.render();
    setVal(win, 'f-usd-fecha', '2026-10-02');
    setVal(win, 'f-usd-cantidad', '20');
    setVal(win, 'f-usd-centro', 'c-ef');
    await win.handleAction('save-dolares', '');
    expect(win.STATE.movimientosUsd[0]).toMatchObject({ egreso: 20, cambioId: '' });
    expect(win.STATE.movimientos).toHaveLength(0);
    expect(win.calcularSaldosUsd().totalFranco).toBe(-20);
  });

  it('una TEC en dólares con CC destino crea el espejo en USD, sin nada en pesos', async () => {
    win.STATE.dolaresDraft = { tipo: 'egreso', fecha: '2026-10-03', cantidad: '50', centroId: 'c-ef', montoArs: '', centroArsId: '', categoriaId: 'cat-tec', subcategoriaId: '', detalle: '', centroDestinoId: '' };
    win.render();
    expect(win.document.getElementById('f-usd-centro-destino')).toBeTruthy();
    setVal(win, 'f-usd-centro-destino', 'c-da');
    await win.handleAction('save-dolares', '');

    expect(win.STATE.dolaresFormMsg).toBeNull();
    expect(win.STATE.movimientosUsd).toHaveLength(2);
    expect(win.STATE.movimientosUsd[1]).toMatchObject({ centroId: 'c-da', ingreso: 50, egreso: 0, categoriaId: 'cat-tec', moneda: 'USD' });
    expect(win.STATE.movimientos).toHaveLength(0);
    expect(win.calcularSaldosUsd().totalFranco).toBe(-50);
    expect(win.calcularSaldosUsd().totalAna).toBe(50);
  });

  it('el tipo Transferencia entre cuentas crea gasto en origen e ingreso en destino con la categoría TEC', async () => {
    win.STATE.dolaresDraft = { tipo: 'transferencia', fecha: '2026-10-04', cantidad: '30', centroId: 'c-ef', montoArs: '', centroArsId: '', categoriaId: '', subcategoriaId: '', detalle: '', centroDestinoId: '' };
    win.render();
    expect(win.document.getElementById('f-usd-categoria')).toBeNull();
    await win.handleAction('save-dolares', '');
    expect(win.STATE.dolaresFormMsg).toMatch(/destino/);
    expect(sbMock.calls).toHaveLength(0);

    setVal(win, 'f-usd-centro-destino', 'c-da');
    await win.handleAction('save-dolares', '');
    expect(win.STATE.dolaresFormMsg).toBeNull();
    expect(win.STATE.movimientosUsd).toEqual([
      expect.objectContaining({ centroId: 'c-ef', egreso: 30, ingreso: 0, categoriaId: 'cat-tec' }),
      expect.objectContaining({ centroId: 'c-da', ingreso: 30, egreso: 0, categoriaId: 'cat-tec' })
    ]);
    expect(win.STATE.movimientos).toHaveLength(0);
  });

  it('editar una compra a ingreso borra la contraparte en pesos y limpia cambio_id', async () => {
    win.STATE.movimientosUsd = [{ id: 'u1', fecha: '2026-10-01', centroId: 'c-da', categoriaId: 'cat-inv', subcategoriaId: '', proveedor: 'Compra USD', detalle: '', ingreso: 100, egreso: 0, moneda: 'USD', cambioId: 'k1' }];
    win.STATE.movimientos = [{ id: 'a1', fecha: '2026-10-01', centroId: 'c-ef', categoriaId: 'cat-inv', subcategoriaId: '', proveedor: 'Compra USD', detalle: '', ingreso: 0, egreso: 130000, moneda: 'ARS', cambioId: 'k1' }];
    await win.handleAction('edit-dolares', 'u1');
    expect(win.document.getElementById('f-usd-monto-ars').value).toBe('130000');
    win.STATE.dolaresDraft = Object.assign(win.getDolaresFormValues(), { tipo: 'ingreso' });
    win.render();
    await win.handleAction('save-dolares', 'u1');

    expect(win.STATE.movimientos).toHaveLength(0);
    expect(win.STATE.movimientosUsd[0].cambioId).toBe('');
    const upd = sbMock.calls.find(c => c.op === 'update' && c.val === 'u1');
    expect(upd.fields.cambio_id).toBeNull();
    expect(sbMock.calls).toContainEqual(expect.objectContaining({ op: 'delete', val: 'a1' }));
  });

  it('borrar una compra borra también el movimiento en pesos', async () => {
    win.STATE.movimientosUsd = [{ id: 'u1', fecha: '2026-10-01', centroId: 'c-da', ingreso: 100, egreso: 0, moneda: 'USD', cambioId: 'k1' }];
    win.STATE.movimientos = [{ id: 'a1', fecha: '2026-10-01', centroId: 'c-ef', ingreso: 0, egreso: 130000, moneda: 'ARS', cambioId: 'k1' }];
    await win.handleAction('del-dolares', 'u1');
    expect(win.STATE.confirmState.message).toMatch(/pesos vinculado/);
    await win.handleAction('confirm-yes');
    expect(win.STATE.movimientosUsd).toHaveLength(0);
    expect(win.STATE.movimientos).toHaveLength(0);
  });

  it('los CC solo en dólares no aparecen en los combos ni en los Saldos en pesos', () => {
    expect(win.centrosOrdenados().map(c => c.id)).not.toContain('c-da');
    expect(win.centrosDolaresOrdenados().map(c => c.id).sort()).toEqual(['c-da', 'c-ef']);
    expect(win.calcularSaldos().filas.map(f => f.id)).not.toContain('c-da');
  });

  it('Saldos y Resumen muestran la tenencia en dólares aparte', () => {
    win.STATE.movimientosUsd = [{ id: 'u1', fecha: '2026-10-01', centroId: 'c-da', ingreso: 250, egreso: 0, moneda: 'USD', cambioId: '' }];
    win.STATE.activeTab = 'saldos';
    win.render();
    expect(win.document.getElementById('app').innerHTML).toContain('En dólares');
    win.STATE.activeTab = 'resumen';
    win.render();
    expect(win.document.getElementById('app').innerHTML).toContain('Tenencia dólares');
  });
});

describe('ABM: moneda del Centro de Costo', () => {
  it('guarda la moneda elegida', async () => {
    const win = loadApp();
    seedBase(win);
    const sbMock = mockSb();
    win.sb = sbMock.client;
    win.STATE.activeTab = 'abm';
    win.STATE.abmSubTab = 'centros';
    win.render();
    win.handleAction('abrir-abm-form', 'centro');
    setVal(win, 'f-centro-codigo', 'da');
    setVal(win, 'f-centro-nombre', 'Dólares Ana');
    setVal(win, 'f-centro-moneda', 'USD');
    await win.handleAction('save-centro', '');
    expect(win.STATE.centros.find(c => c.codigo === 'DA').moneda).toBe('USD');
    expect(sbMock.calls[0].rows.moneda).toBe('USD');
  });
});

describe('Dólares: costo promedio, resultado y pantalla', () => {
  let win;
  const usd = (id, centroId, ingreso, egreso, cambioId = '', fecha = '2026-01-10') => ({ id, fecha, centroId, categoriaId: cambioId ? 'cat-inv' : '', subcategoriaId: '', proveedor: '', detalle: '', ingreso, egreso, moneda: 'USD', cambioId });
  const ars = (id, ingreso, egreso, cambioId, fecha = '2026-01-10') => ({ id, fecha, centroId: 'c-ef', categoriaId: 'cat-inv', subcategoriaId: '', proveedor: '', detalle: '', ingreso, egreso, moneda: 'ARS', cambioId });
  beforeEach(() => {
    win = loadApp();
    seedDolares(win);
    win.sb = mockSb().client;
  });

  it('costo promedio de lo que tenés: las compras lo recalculan, las ventas salen al promedio', () => {
    win.STATE.movimientosUsd = [
      usd('u0', 'c-da', 800, 0, '', '2026-01-01'),        // saldo inicial, sin costo
      usd('u1', 'c-da', 500, 0, 'k1', '2026-01-10'),      // compra 500 a 1.225
      usd('u2', 'c-da', 300, 0, 'k2', '2026-01-15'),      // compra 300 a 1.220
      usd('u3', 'c-da', 0, 100, 'k3', '2026-01-20')       // venta 100 a 1.210
    ];
    win.STATE.movimientos = [ars('a1', 0, 612500, 'k1'), ars('a2', 0, 366000, 'k2'), ars('a3', 121000, 0, 'k3')];
    const c = win.calcularCostoUsd();
    expect(c.promedio).toBeCloseTo(1223.125, 6);
    // la venta sale mitad del pozo con costo y mitad del que no tiene (había 800 y 800)
    expect(c.conCosto).toBeCloseTo(750, 6);
    expect(c.sinCosto).toBeCloseTo(750, 6);
    expect(c.realizado).toBeCloseTo(60500 - 50 * 1223.125, 6);
  });

  it('comprar, vender todo y volver a comprar: el promedio es el de la última compra', () => {
    win.STATE.movimientosUsd = [usd('u1', 'c-da', 1000, 0, 'k1', '2026-01-01'), usd('u2', 'c-da', 0, 1000, 'k2', '2026-01-05'), usd('u3', 'c-da', 100, 0, 'k3', '2026-01-09')];
    win.STATE.movimientos = [ars('a1', 0, 1000000, 'k1'), ars('a2', 1100000, 0, 'k2'), ars('a3', 0, 150000, 'k3')];
    const c = win.calcularCostoUsd();
    expect(c.promedio).toBe(1500);
    expect(c.realizado).toBe(100000);
  });

  it('las transferencias entre cuentas no cambian el costo', () => {
    win.STATE.movimientosUsd = [usd('u1', 'c-da', 100, 0, 'k1'),
      Object.assign(usd('t1', 'c-da', 0, 40), { categoriaId: 'cat-tec' }), Object.assign(usd('t2', 'c-ef', 40, 0), { categoriaId: 'cat-tec' })];
    win.STATE.movimientos = [ars('a1', 0, 120000, 'k1')];
    const c = win.calcularCostoUsd();
    expect(c.promedio).toBe(1200);
    expect(c.conCosto).toBe(100);
    expect(c.sinCosto).toBe(0);
  });

  it('muestra costo promedio y resultado contra el blue', () => {
    win.STATE.movimientosUsd = [usd('u1', 'c-da', 100, 0, 'k1')];
    win.STATE.movimientos = [ars('a1', 0, 120000, 'k1')];
    win.STATE.dolarBlueCompra = 1300; win.STATE.dolarBlueVenta = 1320;
    win.STATE.activeTab = 'dolares';
    win.render();
    const texto = win.document.getElementById('app').textContent;
    expect(texto).toContain('Costo promedio');
    expect(texto).toContain('1.200,00');
    expect(texto).toContain('+10.000,00'); // 100 × (1.300 − 1.200)
  });

  it('"+ Venta" abre el formulario en un modal con el tipo elegido, y Cancelar lo cierra', () => {
    win.STATE.activeTab = 'dolares';
    win.render();
    expect(win.document.getElementById('f-usd-tipo')).toBeNull();
    win.document.querySelector('[data-action="abrir-dolares"][data-id="venta"]').click();
    expect(win.document.querySelector('.modal-card h2').textContent).toBe('Vender dólares');
    expect(win.document.getElementById('f-usd-tipo').value).toBe('venta');
    win.document.querySelector('.modal-card [data-action="cancel-edit"]').click();
    expect(win.document.getElementById('f-usd-tipo')).toBeNull();
  });

  it('clic en una cuenta filtra la tabla, y el filtro de tipo también', () => {
    win.STATE.movimientosUsd = [usd('u1', 'c-da', 100, 0, 'k1'), usd('u2', 'c-ef', 50, 0), usd('u3', 'c-da', 0, 10)];
    win.STATE.movimientos = [ars('a1', 0, 120000, 'k1')];
    win.STATE.activeTab = 'dolares';
    win.render();
    const filasTabla = () => win.document.querySelectorAll('#app table tbody tr').length;
    expect(filasTabla()).toBe(3);
    win.document.querySelector('.saldo-fila[data-action="filtrar-dolares-centro"][data-id="c-da"]').click();
    expect(filasTabla()).toBe(2);
    const selTipo = win.document.getElementById('usd-filtro-tipo');
    selTipo.value = 'compra';
    selTipo.dispatchEvent(new win.Event('change', { bubbles: true }));
    expect(filasTabla()).toBe(1);
    win.document.querySelector('[data-action="limpiar-filtros-dolares"]').click();
    expect(filasTabla()).toBe(3);
  });
});
