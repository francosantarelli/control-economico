import { describe, it, expect } from 'vitest';
import { loadApp, mockNow } from './helpers/loadApp.js';
import { seedBase } from './helpers/fixtures.js';

function abrir(tab){
  const win = loadApp();
  seedBase(win);
  mockNow(win, '2026-07-15T12:00:00');
  win.STATE.activeTab = tab;
  win.render();
  return win;
}
const click = (win, el) => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));

describe('Aclaraciones con ⓘ', () => {
  it('la explicación general de la pantalla va con un ⓘ al lado del título, en escritorio y en celular', () => {
    const win = abrir('saldos');
    const doc = win.document;
    expect(doc.querySelector('.topbar-titulo .info-tip-btn')).toBeTruthy();
    expect(doc.querySelector('.mobile-topbar h1').textContent).toContain('Saldos');
    expect(doc.querySelector('.mobile-topbar h1 .info-tip-btn')).toBeTruthy();
    // Ya no queda el bloque plegado al final de la página.
    expect(doc.querySelector('details.saldos-como')).toBeNull();
  });

  it('al tocar el ⓘ se abre el globito con el texto, y se cierra al tocar afuera o con Escape', () => {
    const win = abrir('saldos');
    const doc = win.document;
    const btn = doc.querySelector('.topbar-titulo .info-tip-btn');
    click(win, btn);
    const pop = doc.getElementById('info-tip-pop');
    expect(pop).toBeTruthy();
    expect(pop.textContent).toContain('saldo inicial');
    expect(btn.getAttribute('aria-expanded')).toBe('true');

    click(win, doc.querySelector('.topbar-titulo'));
    expect(doc.getElementById('info-tip-pop')).toBeNull();

    click(win, btn);
    doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape' }));
    expect(doc.getElementById('info-tip-pop')).toBeNull();
  });

  it('tocar el ⓘ dentro de una fila clickeable no dispara la acción de la fila', () => {
    const win = abrir('abm');
    win.STATE.abmSubTab = 'categorias';
    win.render();
    win.handleAction('abrir-abm-form', 'categoria');
    const doc = win.document;
    const btn = doc.querySelector('label[for="f-categoria-tipo"] .info-tip-btn');
    click(win, btn);
    expect(doc.getElementById('info-tip-pop').textContent).toContain('Solo control');
    expect(win.STATE.abmFormAbierto).toBe('categoria');
  });

  it('cada pantalla con explicación general la muestra; Movimientos no tiene', () => {
    ['saldos', 'flujo', 'usdt', 'dolares'].forEach(tab => {
      expect(abrir(tab).document.querySelector('.topbar-titulo .info-tip-btn'), tab).toBeTruthy();
    });
    expect(abrir('movimientos').document.querySelector('.topbar-titulo .info-tip-btn')).toBeNull();
  });
});
