// node scripts/looks.mjs [k/n] [id ...]    a picture of every "What do you notice?" moment, without the buttons in front of it, and the details that are supposed to be there (dev build)
// -> .work/looks/<id>.jpg and .work/looks/list-<k>.txt. Then somebody compares them: can you really see it, or did somebody just say it?
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import puppeteer from 'puppeteer-core';
import { parseScene } from './scene-format.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, '.work/looks'), A = process.argv.slice(2), part = /^\d+\/\d+$/.test(A[0] || '') ? A.shift().split('/').map(Number) : [1, 1]; fs.mkdirSync(out, { recursive: true });
const D = path.join(root, 'content/scenes'), all = fs.readdirSync(D).filter(f => f.endsWith('.txt') && f[0] !== '.').map(f => parseScene(fs.readFileSync(path.join(D, f), 'utf8'), f).scene).filter(s => /"k":"look"/.test(JSON.stringify(s.beats)));
const ids = (A.length ? all.filter(s => A.includes(s.id)) : all.filter((_, i) => i % part[1] === part[0] - 1)), prof = fs.mkdtempSync(path.join(process.env.TMP_PROFILE || path.join(root, '.work'), 'looks-'));
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: prof, protocolTimeout: 120000, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', '--window-size=1280,800'] });
const list = []; let miss = 0;
try {
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 }); p.on('pageerror', e => console.log('ERROR', e.message.slice(0, 160)));
  await p.goto(pathToFileURL(path.join(root, process.env.PAGE || 'dist/dev.html')).href); await p.waitForFunction('window.ready===true', { timeout: 90000 });
  for (const s of ids) {
    let got = null;
    for (let turn = 0; turn < 5 && !got; turn++) {
      got = await p.evaluate(async id => {
        const sleep = ms => new Promise(r => setTimeout(r, ms)), q = x => [...document.querySelectorAll('.pan ' + x)], rnd = L => L[Math.floor(Math.random() * L.length)];
        S.seen = { intro: true, adult: true, open: true, tips: { cam: 9, turn: 9, keys: true }, news: '4.0' }; Object.assign(S.set, { answer: 'lines', clock: false, notes: 'end', voice: false, text: 0.4 }); clock.k = 0.06; app.hub(); await sleep(300);
        for (let k = 0; k < 40 && document.body.dataset.page !== 'play'; k++) { void app.play(id); await sleep(150); }
        for (const t0 = Date.now(); Date.now() - t0 < 45000; await sleep(60)) {
          if (q('button.eye').length) { clock.k = 1; await sleep(2600); return { ask: document.querySelector('.pan .ask')?.textContent, details: q('button.eye').map(x => x.textContent.trim()), said: document.querySelector('.cap')?.textContent.trim().slice(0, 200) }; }
          if (document.body.dataset.page !== 'play') return null; const c = q('.cue'), g = q('.gutbtn'), h = q('.holdring')[0], i = q('input')[0];
          if (c.length) rnd(c).click(); else if (g.length) rnd(g).click(); else if (h) { h.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, isPrimary: true })); await sleep(900); } else if (i) { i.value = '10'; (q('.say')[0] || q('button')[0])?.click(); }
        } return null;
      }, s.id).catch(e => (console.log(s.id, e.message.slice(0, 120)), null));
    }
    if (!got) { miss++; console.log('NOT REACHED', s.id); continue; }
    await p.addStyleTag({ content: '.nolook .pan,.nolook .cap,.nolook .scenebar,.nolook .nudge,.nolook .tags{opacity:0!important}' }); await p.evaluate(() => document.body.classList.add('nolook')); await new Promise(r => setTimeout(r, 250));
    await p.screenshot({ path: path.join(out, s.id + '.jpg'), type: 'jpeg', quality: 80 }); await p.evaluate(() => document.body.classList.remove('nolook')); list.push(`## ${s.id}\n${got.said}\n**${got.ask}**\n${got.details.map(d => '- ' + d).join('\n')}\n`); console.log(s.id);
  }
} finally { fs.writeFileSync(path.join(out, `list-${part[0]}.txt`), list.join('\n')); await b.close().catch(() => {}); fs.rmSync(prof, { recursive: true, force: true }); }
console.log(`${list.length} pictures, ${miss} not reached`);
