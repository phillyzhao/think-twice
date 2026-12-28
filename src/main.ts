import { loadAll } from './core/assets';
import { $, h, wait } from './core/dom';
import { load, onlyReal, S, save } from './core/state';
import { engine } from './three/engine';
import { app } from './ui/app';
import { initShell, modalOpen, pageName, toast } from './ui/shell';
import * as A from './core/audio';
import { GAME } from './name';
import { drill } from './drills';
import { findIds, getReady } from './ui/find';
declare const __DEV__: boolean;
const LOST = 'game.lost', RESUME = 'game.resume';
(async () => {
  await load(); initShell();
  const fx = document.getElementById('fx')!, bar = h('div.loading', h('b', GAME.toUpperCase()), h('span', h('i'))) as HTMLElement; fx.appendChild(bar);
  await document.fonts.ready; await Promise.all([document.fonts.load('900 40px Anybody'), document.fonts.load('600 16px Atkinson')]).catch(() => { });
  try { await loadAll(p => ((bar.querySelector('i') as HTMLElement).style.width = p * 100 + '%')); onlyReal(id => !!drill(id)); engine.init(document.getElementById('gl') as HTMLCanvasElement); }
  catch (e: any) {
    const gl = /WebGL/i.test(String(e?.message)); bar.remove(); console.error(e);
    $('#ui').replaceChildren(h('div.fatal.sheet', h('h1', "It won't start"), h('p', gl ? "This browser can't draw 3D right now. Turn on hardware acceleration in its settings, or open the file in Chrome." : 'Something went wrong while loading. Reload the page. If it keeps happening, open the file in Chrome.'))); return;
  }
  // Right-clicking never opens a menu with "Reload" in it. Text boxes keep theirs, for copy and paste.
  addEventListener('contextmenu', e => { if (!(e.target as HTMLElement).closest?.('input,textarea')) e.preventDefault(); });
  // The Mac took the graphics away (it happens when memory runs out). Start over quietly and pick up at the same line. If it keeps happening, say so.
  addEventListener('gpu-lost', () => {
    const n = +(sessionStorage.getItem(LOST) || 0) + 1; sessionStorage.setItem(LOST, String(n));
    sessionStorage.setItem(RESUME, JSON.stringify(app.where()));
    app.keepSpot();
    save(true);
    if (n < 4) { setTimeout(() => location.reload(), 300); return; }
    sessionStorage.removeItem(LOST); $('#ui').replaceChildren(h('div.fatal.sheet', h('h1', 'The picture keeps stopping'), h('p', "This usually means the computer is out of memory. Close a few other apps, then try again. You'll be back where you were."), h('button.btn', { onclick: () => location.reload() }, 'Try again')));
  });
  setTimeout(() => sessionStorage.removeItem(LOST), 120000);
  const q = S.set.quality; engine.auto = q === 'auto'; engine.quality = q === 'auto' ? 'medium' : q;
  addEventListener('rankup', (e: any) => setTimeout(() => toast(`You're now ${e.detail.name.toLowerCase()}. ${e.detail.line}`), 1200));
  // Cmd + and Cmd - change the size of the text.
  addEventListener('keydown', e => { if (!(e.metaKey || e.ctrlKey) || !['=', '+', '-', '0'].includes(e.key)) return; e.preventDefault(); const L = [0.9, 1, 1.15, 1.3], k = L.indexOf(L.reduce((a, b) => (Math.abs(b - S.set.size) < Math.abs(a - S.set.size) ? b : a))); app.size(e.key === '0' ? 1 : L[Math.max(0, Math.min(3, k + (e.key === '-' ? -1 : 1)))]); });
  addEventListener('pointerdown', () => A.unlock(), { once: true });
  /** Going somewhere else is fine here: nothing that's going on would get lost, and the first screens are done. */
  const free = () =>
    S.seen.intro && !modalOpen() && !['front', 'play', 'drill', 'who', 'people', 'begin2', 'begin3'].includes(pageName);
  // "?" shows the keys and "/" goes looking for something, wherever that can't get in the way of anything.
  addEventListener('keydown', e => {
    const typing = (e.target as HTMLElement).closest?.('input,textarea,select');
    if (e.metaKey || e.ctrlKey || e.altKey || modalOpen() || typing) return;
    if (e.key === '?') {
      e.preventDefault();
      app.keys();
    } else if (e.key === '/' && free()) {
      e.preventDefault();
      app.find();
    }
  });
  // "Settings" in the menu bar of the Mac app (app/Game.swift). In a simulation it pauses: the settings you'd want in there are on that card.
  addEventListener('menu', (e: any) => {
    if (e.detail !== 'settings') return;
    if (free()) app.settings();
    else if (pageName === 'play' && !modalOpen()) dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  });
  if (__DEV__) { const d = await import('./dev'); const hs = location.hash.slice(1); Object.assign(window as any, { app, engine, S, sheet: d.sheet, unlock: A.unlock, findIds }); if (hs.startsWith('sheet') || hs === 'none') { bar.remove(); if (hs !== 'none') d.sheet(hs.split('/')[1]); (window as any).ready = true; return; } }
  await Promise.race([Promise.all([...document.fonts].map(f => f.load().catch(() => null))), wait(2500)]); bar.classList.add('out'); setTimeout(() => bar.remove(), 500); app.size();
  // Back to the page they were on, if the graphics stopped. A drill starts over, and says so.
  const back = sessionStorage.getItem(RESUME);
  let where: any = null;
  sessionStorage.removeItem(RESUME);
  try {
    where = back ? JSON.parse(back) : null;
  } catch {
    /* an older version wrote something else there */
  }
  if (Array.isArray(where) && S.seen.adult) {
    app.reopen(where as any);
    if (where[0] === 'drill') toast('The picture stopped for a second, so this drill starts over.');
  } else app.front();
  await wait(30); (window as any).ready = true; getReady();
})();
