// Business Game's controller mapping: moves between the buttons on screen, pans and zooms the 3D town.
// pad.js reads the controllers; arrow keys and Enter use the same movement, so the game plays with no mouse.
(function () {
  if (!window.Pad) return;
  const shown = (e) => e && e.getClientRects().length > 0;
  const modal = () => [...document.querySelectorAll('[aria-modal="true"]')].filter(shown).pop();
  const esc = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  const tab = (step) => {
    const tabs = [...document.querySelectorAll('.page-tab')].filter(shown); if (!tabs.length) return;
    const at = Math.max(0, tabs.findIndex((t) => t.getAttribute('aria-current') === 'page')), t = tabs[(at + step + tabs.length) % tabs.length];
    t.click(); Pad.nav.clear();
  };
  Pad.init({
    covered: true,
    menu: () => { const c = document.querySelector('.mp-consent'); return modal() || (shown(c) ? c : document.querySelector('.stage')); },
    first: ['.name-input', '.is-new-day', '.page-content button', '.dialog-sheet button', '.blabel:not(.is-locked) .blabel-card', '.gold-btn', '.btn'],
    onback() { if (modal()) esc(); },
    onstart() { if (modal()) esc(); else { const m = document.querySelector('[aria-label="Main menu"]'); if (m) m.click(); } },
    rows: [['Move between buttons', 'Left stick or d-pad', 'Arrow keys'], ['Choose', '{ok}', 'Enter'], ['Back, close', '{back}', 'Esc'], ['Look around the town', 'Right stick', 'Drag'], ['Zoom', '{6} / {7}', 'Mouse wheel'], ['Previous / next section of a page', '{4} / {5}', 'Arrow keys to the tab'], ['Main menu', '{9}', 'Tab to Menu'], ['This list', '{8}', 'F2']],
    frame(list, dt) {
      let x = 0, y = 0, z = 0;
      for (const p of list) { x += p.rx; y += p.ry; z += (p.held[6] ? 1 : 0) - (p.held[7] ? 1 : 0); if (p.hit[4]) tab(-1); if (p.hit[5]) tab(1); }
      if ((x || y || z) && !modal()) window.dispatchEvent(new CustomEvent('biz:pan', { detail: { x: x * 34 * dt, z: y * 34 * dt, zoom: Math.exp(z * 1.1 * dt) } }));
    },
  });
})();
