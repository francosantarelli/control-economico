import { describe, it, expect, beforeEach } from 'vitest';
import { loadApp, mockNow } from './helpers/loadApp.js';
import { seedBase } from './helpers/fixtures.js';
import { mockSb } from './helpers/mockSb.js';

describe('Vencimientos', () => {
  let win, sbMock;
  beforeEach(() => {
    win = loadApp();
    seedBase(win);
    sbMock = mockSb();
    win.sb = sbMock.client;
    win.STATE.activeTab = 'vencimientos';
    win.render();
    win.handleAction('abrir-venc'); // el alta se abre en un modal con "+ Vencimiento"
  });

  it('valida concepto y fecha obligatorios', async () => {
    win.document.getElementById('f-venc-concepto').value = '';
    win.document.getElementById('f-venc-fecha').value = '';
    await win.handleAction('save-venc', '');
    expect(win.STATE.vencFormMsg).toMatch(/completá/i);
    expect(win.STATE.vencimientos).toHaveLength(0);
  });

  it('agrega un vencimiento nuevo, con estado "pendiente" por defecto', async () => {
    win.document.getElementById('f-venc-concepto').value = 'Tarjeta Visa';
    win.document.getElementById('f-venc-fecha').value = '2026-08-20';
    win.document.getElementById('f-venc-monto').value = '150000';
    win.document.getElementById('f-venc-centro').value = 'c-ef';
    await win.handleAction('save-venc', '');
    expect(win.STATE.vencimientos).toHaveLength(1);
    expect(win.STATE.vencimientos[0]).toMatchObject({ concepto: 'Tarjeta Visa', monto: 150000, estado: 'pendiente' });
  });

  it('"marcar pagado" / "marcar pendiente" alternan el estado y persisten via update', async () => {
    win.STATE.vencimientos = [{ id: 'v1', concepto: 'Luz', fecha: '2026-08-20', monto: 5000, centroId: 'c-ef', estado: 'pendiente' }];
    win.render();
    await win.handleAction('toggle-venc-estado', 'v1');
    expect(win.STATE.vencimientos[0].estado).toBe('pagado');
    expect(sbMock.calls[0]).toMatchObject({ op: 'update', table: 'vencimientos', val: 'v1' });
    await win.handleAction('toggle-venc-estado', 'v1');
    expect(win.STATE.vencimientos[0].estado).toBe('pendiente');
  });

  it('"cargar como movimiento" crea un egreso a partir del vencimiento', async () => {
    win.STATE.vencimientos = [{ id: 'v1', concepto: 'Luz', fecha: '2026-08-20', monto: 5000, centroId: 'c-ef', estado: 'pendiente' }];
    win.render();
    await win.handleAction('venc-a-movimiento', 'v1');
    expect(win.STATE.movimientos).toHaveLength(1);
    expect(win.STATE.movimientos[0]).toMatchObject({ proveedor: 'Luz', egreso: 5000, centroId: 'c-ef' });
  });

  it('"marcar pagado" abre un modal para elegir si también se carga como movimiento', async () => {
    win.STATE.vencimientos = [{ id: 'v1', concepto: 'Luz', fecha: '2026-08-20', monto: 5000, centroId: 'c-ef', estado: 'pendiente' }];
    win.render();
    await win.handleAction('pagar-venc', 'v1');
    expect(win.STATE.vencPagarState).toMatchObject({ id: 'v1' });
  });

  it('pagar-venc-sin-mov marca pagado sin crear movimiento y cierra el modal', async () => {
    win.STATE.vencimientos = [{ id: 'v1', concepto: 'Luz', fecha: '2026-08-20', monto: 5000, centroId: 'c-ef', estado: 'pendiente' }];
    win.render();
    await win.handleAction('pagar-venc', 'v1');
    await win.handleAction('pagar-venc-sin-mov', 'v1');
    expect(win.STATE.vencimientos[0].estado).toBe('pagado');
    expect(win.STATE.movimientos).toHaveLength(0);
    expect(win.STATE.vencPagarState).toBeNull();
  });

  it('pagar-venc-con-mov marca pagado y crea el movimiento', async () => {
    win.STATE.vencimientos = [{ id: 'v1', concepto: 'Luz', fecha: '2026-08-20', monto: 5000, centroId: 'c-ef', estado: 'pendiente' }];
    win.render();
    await win.handleAction('pagar-venc', 'v1');
    await win.handleAction('pagar-venc-con-mov', 'v1');
    expect(win.STATE.vencimientos[0].estado).toBe('pagado');
    expect(win.STATE.movimientos).toHaveLength(1);
    expect(win.STATE.movimientos[0]).toMatchObject({ proveedor: 'Luz', egreso: 5000, centroId: 'c-ef' });
    expect(win.STATE.vencPagarState).toBeNull();
  });

  it('un vencimiento pagado no aparece más en la tabla principal de Vencimientos', () => {
    win.STATE.vencimientos = [
      { id: 'v1', concepto: 'Luz pendiente', fecha: '2026-08-20', monto: 5000, centroId: 'c-ef', estado: 'pendiente' },
      { id: 'v2', concepto: 'Gas ya pagado', fecha: '2026-08-10', monto: 3000, centroId: 'c-ef', estado: 'pagado' }
    ];
    win.render();
    const html = win.document.getElementById('app').innerHTML;
    expect(html).toContain('Luz pendiente');
    expect(html).toContain('Gas ya pagado'); // sigue disponible en la sección colapsable de pagados
    expect(html).toContain('Vencimientos pagados');
  });

  it('editar un vencimiento y marcarlo pagado con "cargar también como movimiento" crea el movimiento', async () => {
    win.STATE.vencimientos = [{ id: 'v1', concepto: 'Luz', fecha: '2026-08-20', monto: 5000, centroId: 'c-ef', estado: 'pendiente' }];
    win.render();
    win.handleAction('edit-venc', 'v1');
    win.render();
    win.document.getElementById('f-venc-concepto').value = 'Luz';
    win.document.getElementById('f-venc-fecha').value = '2026-08-20';
    win.document.getElementById('f-venc-monto').value = '5000';
    win.document.getElementById('f-venc-estado').value = 'pagado';
    win.document.getElementById('f-venc-crear-mov').checked = true;
    await win.handleAction('save-venc', 'v1');
    expect(win.STATE.vencimientos[0].estado).toBe('pagado');
    expect(win.STATE.movimientos).toHaveLength(1);
    expect(win.STATE.movimientos[0]).toMatchObject({ proveedor: 'Luz', egreso: 5000 });
  });

  it('alta de un vencimiento marcado como Gasto fijo: se lista en la sección propia', async () => {
    win.document.getElementById('f-venc-concepto').value = 'Club';
    win.document.getElementById('f-venc-fecha').value = '2026-08-10';
    win.document.getElementById('f-venc-monto').value = '20000';
    win.document.getElementById('f-venc-gasto-fijo').checked = true;
    await win.handleAction('save-venc', '');
    expect(win.STATE.vencimientos[0]).toMatchObject({ concepto: 'Club', gastoFijo: true });
    expect(sbMock.calls[0].rows).toMatchObject({ gasto_fijo: true });
    const seccion = win.document.getElementById('venc-gastos-fijos');
    expect(seccion).not.toBeNull();
    expect(seccion.textContent).toContain('Club');
  });

  it('los vencimientos comunes no aparecen en la sección de Gastos fijos', () => {
    win.STATE.vencimientos = [
      { id: 'v1', concepto: 'Club', fecha: '2026-08-10', monto: 20000, centroId: 'c-ef', estado: 'pendiente', gastoFijo: true },
      { id: 'v2', concepto: 'Patente', fecha: '2026-08-15', monto: 9000, centroId: 'c-ef', estado: 'pendiente' }
    ];
    win.render();
    const seccion = win.document.getElementById('venc-gastos-fijos');
    expect(seccion.textContent).toContain('Club');
    expect(seccion.textContent).not.toContain('Patente');
  });

  it('pagar un gasto fijo crea el vencimiento del mes siguiente (una sola vez)', async () => {
    win.STATE.vencimientos = [{ id: 'v1', concepto: 'Club', fecha: '2026-08-10', monto: 20000, centroId: 'c-ef', estado: 'pendiente', gastoFijo: true }];
    win.render();
    await win.handleAction('pagar-venc', 'v1');
    await win.handleAction('pagar-venc-sin-mov', 'v1');
    expect(win.STATE.vencimientos).toHaveLength(2);
    expect(win.STATE.vencimientos[1]).toMatchObject({ concepto: 'Club', fecha: '2026-09-10', monto: 20000, centroId: 'c-ef', estado: 'pendiente', gastoFijo: true });
    // desmarcar y volver a marcar pagado no duplica el del mes siguiente
    await win.handleAction('toggle-venc-estado', 'v1');
    await win.handleAction('toggle-venc-estado', 'v1');
    expect(win.STATE.vencimientos).toHaveLength(2);
  });

  it('un gasto fijo de un mes posterior al actual se ve con otro color y no suma al total del mes', () => {
    const restore = mockNow(win, '2026-11-06T12:00:00');
    win.STATE.vencimientos = [
      { id: 'v1', concepto: 'Luz', fecha: '2026-11-20', monto: 5000, centroId: 'c-ef', estado: 'pendiente', gastoFijo: true },
      { id: 'v2', concepto: 'Club', fecha: '2026-12-05', monto: 20000, centroId: 'c-ef', estado: 'pendiente', gastoFijo: true }
    ];
    win.render();
    const filas = [...win.document.querySelectorAll('#venc-gastos-fijos tbody tr')];
    const luz = filas.find(tr => tr.textContent.includes('Luz'));
    const club = filas.find(tr => tr.textContent.includes('Club'));
    expect(luz.classList.contains('venc-mes-siguiente')).toBe(false);
    expect(club.classList.contains('venc-mes-siguiente')).toBe(true);
    expect(club.textContent).toContain('Dic 26');
    const h3 = win.document.querySelector('#venc-gastos-fijos h3').textContent;
    expect(h3).toContain('5.000,00');
    expect(h3).toMatch(/próximos meses: 20\.000,00/);
    restore();
  });

  it('pagar un vencimiento común no crea otro', async () => {
    win.STATE.vencimientos = [{ id: 'v1', concepto: 'Patente', fecha: '2026-08-15', monto: 9000, centroId: 'c-ef', estado: 'pendiente' }];
    win.render();
    await win.handleAction('pagar-venc-con-mov', 'v1');
    expect(win.STATE.vencimientos).toHaveLength(1);
  });

  it('borra un vencimiento', async () => {
    win.STATE.vencimientos = [{ id: 'v1', concepto: 'Luz', fecha: '2026-08-20', monto: 5000, centroId: 'c-ef', estado: 'pendiente' }];
    win.render();
    win.handleAction('del-venc', 'v1');
    await win.handleAction('confirm-yes');
    expect(win.STATE.vencimientos).toHaveLength(0);
  });

  it('un movimiento con fecha futura aparece en la lista de pendientes de Vencimientos', () => {
    const restore = mockNow(win, '2026-07-31T12:00:00');
    win.STATE.movimientos = [
      { id: 'm1', fecha: '2026-09-01', centroId: 'c-ef', categoriaId: 'cat-super', proveedor: 'Cuota 2/3 Heladera', ingreso: 0, egreso: 30000, tarjeta: true },
      { id: 'm2', fecha: '2026-06-01', centroId: 'c-ef', categoriaId: 'cat-super', proveedor: 'Ya pasó', ingreso: 0, egreso: 100 }
    ];
    win.render();
    const html = win.document.getElementById('app').innerHTML;
    expect(html).toContain('Cuota 2/3 Heladera');
    expect(html).not.toContain('Ya pasó');
    restore();
  });
});

describe('Aviso de vencimientos próximos', () => {
  it('se ve en Movimientos y en Resumen (que ya no tiene la tarjeta "Próximo vencimiento")', () => {
    const win = loadApp();
    seedBase(win);
    const restoreNow = mockNow(win, new win.Date(2026, 7, 9)); // hoy = 2026-08-09
    win.STATE.vencimientos = [{ id: 'v1', concepto: 'Expensas', fecha: '2026-08-10', monto: 50000, centroId: 'c-ef', estado: 'pendiente' }];
    for (const tab of ['movimientos', 'resumen']) {
      win.STATE.activeTab = tab;
      win.render();
      const html = win.document.getElementById('app').innerHTML;
      expect(html, tab).toContain('Vencimientos próximos');
      expect(html, tab).toContain('Expensas');
    }
    expect(win.document.getElementById('app').innerHTML).not.toContain('Próximo vencimiento');
    restoreNow();
  });
});

describe('Vencimientos: indicadores y estado', () => {
  let win, restore;
  beforeEach(() => {
    win = loadApp();
    restore = mockNow(win, '2026-11-06T12:00:00');
    seedBase(win);
    win.sb = mockSb().client;
    win.STATE.activeTab = 'vencimientos';
    win.STATE.vencimientos = [
      { id: 'v1', concepto: 'ABL', fecha: '2026-11-01', monto: 25000, centroId: 'c-ef', estado: 'pendiente' },   // vencido
      { id: 'v2', concepto: 'Luz', fecha: '2026-11-10', monto: 70000, centroId: 'c-ef', estado: 'pendiente' },   // en la semana
      { id: 'v3', concepto: 'Colegio', fecha: '2026-11-28', monto: 400000, centroId: 'c-ea', estado: 'pendiente' }, // este mes
      { id: 'v4', concepto: 'Seguro', fecha: '2026-12-15', monto: 90000, centroId: 'c-ef', estado: 'pendiente' }, // mes que viene
      { id: 'v5', concepto: 'Gas', fecha: '2026-11-02', monto: 30000, centroId: 'c-ef', estado: 'pagado' }        // pagado: no cuenta
    ];
  });

  it('muestra lo vencido, lo de la semana y lo que falta pagar del mes', () => {
    win.render();
    const tarjetas = [...win.document.querySelectorAll('.saldos-kpis .summary-card')].map(c => c.textContent);
    expect(tarjetas[0]).toContain('Vencido');
    expect(tarjetas[0]).toContain('25.000,00');
    expect(tarjetas[1]).toContain('70.000,00');
    expect(tarjetas[2]).toContain('495.000,00'); // 25.000 + 70.000 + 400.000
    restore();
  });

  it('el estado es una etiqueta de color según cuánto falta', () => {
    win.render();
    const badge = (concepto) => [...win.document.querySelectorAll('#app tbody tr')].find(tr => tr.textContent.includes(concepto)).querySelector('.venc-badge');
    expect(badge('ABL').classList.contains('vencido')).toBe(true);
    expect(badge('ABL').textContent).toBe('Vencido hace 5 días');
    expect(badge('Luz').classList.contains('pronto')).toBe(true);
    expect(badge('Colegio').className).toBe('venc-badge');
    restore();
  });

  it('sin movimientos con fecha futura no muestra esa tarjeta vacía', () => {
    win.render();
    expect(win.document.getElementById('app').textContent).not.toContain('con fecha futura');
    restore();
  });
});
