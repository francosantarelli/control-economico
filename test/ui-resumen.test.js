import { describe, it, expect } from 'vitest';
import { loadApp, mockNow } from './helpers/loadApp.js';
import { seedBase } from './helpers/fixtures.js';

describe('Resumen: pantalla', () => {
  function abrir(){
    const win = loadApp();
    seedBase(win);
    mockNow(win, '2026-07-15T12:00:00');
    win.STATE.movimientos = [
      { id: 'm1', fecha: '2026-07-10', centroId: 'c-ef', categoriaId: 'cat-super', proveedor: 'Coto', ingreso: 0, egreso: 100 }
    ];
    win.STATE.resumenFiltros = { centro: [], categoria: [], mes: [], vista: 'categoria' };
    win.STATE.activeTab = 'resumen';
    win.render();
    return win;
  }

  it('la torta va dentro de "Total por Categoría" y cada barra lleva el color de su porción', () => {
    const win = abrir();
    const grid = win.document.querySelector('.resumen-total-grid');
    expect(grid.querySelector('.resumen-donut svg')).toBeTruthy();
    const fila = grid.querySelector('.bar-row-link');
    expect(fila.textContent).toContain('Supermercado');
    expect(fila.querySelector('.bar-color')).toBeTruthy();
  });

  it('los datos de "Estado actual" llevan a su pestaña', () => {
    const win = abrir();
    const destinos = [...win.document.querySelectorAll('.estado-actual-item')].map(b => b.getAttribute('data-id'));
    expect(destinos).toEqual(expect.arrayContaining(['saldos', 'usdt', 'flujo']));
  });
});
