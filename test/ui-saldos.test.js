import { describe, it, expect, beforeEach } from 'vitest';
import { loadApp } from './helpers/loadApp.js';
import { seedBase } from './helpers/fixtures.js';
import { mockSb } from './helpers/mockSb.js';

// Pestaña Saldos: patrimonio arriba (pesos + dólares + USDT pasados a pesos), columnas por titular
// con una fila por cuenta, y aviso aparte para lo que no tiene Centro de Costo.
describe('Saldos', () => {
  let win;
  const app = () => win.document.getElementById('app');
  const mov = (id, centroId, ingreso, egreso) => ({ id, fecha: '2026-01-05', centroId, categoriaId: 'cat-super', subcategoriaId: '', proveedor: 'X', detalle: '', ingreso, egreso });

  beforeEach(() => {
    win = loadApp();
    seedBase(win);
    win.sb = mockSb().client;
    win.STATE.centros.push({ id: 'c-da', codigo: 'DA', nombre: 'Dólares Ana', moneda: 'USD' });
    win.STATE.centros.push({ id: 'c-ox', codigo: 'OX', nombre: 'Cuenta vieja' });
    win.STATE.movimientos = [mov('m1', 'c-ef', 100000, 0), mov('m2', 'c-ea', 50000, 0)];
    win.STATE.movimientosUsd = [{ id: 'u1', fecha: '2026-01-05', centroId: 'c-da', ingreso: 100, egreso: 0, moneda: 'USD' }];
    win.STATE.usdtMovimientos = [{ id: 't1', tipo: 'ingreso', fecha: '2026-01-05', cantidad: 10 }];
    win.STATE.dolarBlueCompra = 1000;
    win.STATE.usdtCotizacionBid = 1200;
    win.STATE.saldosDirty = true;
    win.STATE.activeTab = 'saldos';
  });

  it('el patrimonio suma pesos, dólares al blue y USDT, y muestra cómo se reparte por titular', () => {
    win.render();
    const hero = app().querySelector('.saldos-kpi-hero');
    expect(hero.querySelector('.value').textContent).toBe('262.000,00');
    // Franco 100.000 · Ana 50.000 + US$100 al blue + 10 USDT a 1.200 (la billetera USDT es de Ana) · Otros 0
    expect(hero.textContent).toContain('Franco 38%');
    expect(hero.textContent).toContain('Ana 62%');
    expect(hero.textContent).toContain('Otros 0%');
    const titulos = [...app().querySelectorAll('.saldos-col-titulo')].map(e => e.textContent);
    expect(titulos).toEqual(['Franco', 'Ana', 'Otros']);
  });

  it('si falta la cotización del blue, el patrimonio no cuenta los dólares y lo avisa', () => {
    win.STATE.dolarBlueCompra = null;
    win.render();
    const hero = app().querySelector('.saldos-kpi-hero');
    expect(hero.querySelector('.value').textContent).toBe('162.000,00');
    expect(hero.textContent).toContain('Sin contar dólares');
  });

  it('saldo negativo en rojo y cuentas en cero plegadas en "Sin saldo"', () => {
    win.STATE.movimientos.push(mov('m3', 'c-ef', 0, 130000));
    win.render();
    const filaEf = app().querySelector('.saldo-fila[data-id="c-ef"]');
    expect(filaEf.querySelector('.saldo-fila-monto').classList.contains('egreso')).toBe(true);
    const ceros = app().querySelector('details.saldos-ceros');
    expect(ceros.querySelector('.saldo-fila[data-id="c-ox"]')).not.toBeNull();
    expect(ceros.querySelector('summary').textContent).toBe('Sin saldo (1)');
  });

  it('avisa de los movimientos sin Centro de Costo y "Ver y asignar" los lista en Movimientos', () => {
    win.STATE.movimientos.push(mov('m-sin', '', 0, 45000));
    win.STATE.filtros.mes = ['2025-12'];
    win.render();
    const aviso = app().querySelector('.saldos-aviso');
    expect(aviso.textContent).toContain('1 movimiento sin Centro de Costo suma -45.000,00');
    aviso.querySelector('[data-action="ir-a-movimientos-centro"]').click();
    expect(win.STATE.activeTab).toBe('movimientos');
    expect(win.STATE.filtros.centro).toEqual(['__vacio__']);
    expect(win.STATE.filtros.mes).toEqual([]);
    expect(app().querySelector('.chk-select-mov[data-mov-id="m-sin"]')).not.toBeNull();
    expect(app().querySelector('.chk-select-mov[data-mov-id="m1"]')).toBeNull();
  });

  it('las filas de dólares y USDT llevan a su pestaña', () => {
    win.render();
    const filaUsdt = app().querySelector('.saldo-fila[data-action="ir-a-pestana"][data-id="usdt"]');
    expect(filaUsdt.closest('.saldos-col').querySelector('.saldos-col-titulo').textContent).toBe('Ana');
    filaUsdt.click();
    expect(win.STATE.activeTab).toBe('usdt');
  });
});
