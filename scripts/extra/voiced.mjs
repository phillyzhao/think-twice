// With the voices on, in the running game, in real time (nothing is sped up). Needs the voices in dist/voice.
//   node scripts/extra/voiced.mjs time [id ...]    how long the quick simulations take, from Start to the summary, for somebody who listens to every line, reads every answer (240 words a minute)
//                                                  and thinks for two seconds. Each one is played twice: with the best answers, and with answers picked by luck.
//   node scripts/extra/voiced.mjs again [id]       hears a line again (key and button) at every speed, and measures if it's the same line, how long it takes, and if the voice stays as high as it was
// PAGE is the page to test (dist/dev.html), AT_ONCE how many play at the same time (5)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import puppeteer from 'puppeteer-core';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), [what = 'time', ...ids] = process.argv.slice(2), page = 'file://' + encodeURI(path.join(root, process.env.PAGE || 'dist/dev.html')), prof = fs.mkdtempSync(path.join(process.env.TMP_PROFILE || process.env.TMPDIR || path.join(root, '.work'), 'voiced-'));
const quick = fs.readdirSync(path.join(root, 'content/scenes')).filter(f => /^quick-.*\.txt$/.test(f)).map(f => f.replace('.txt', ''));
const b = await puppeteer.launch({ protocolTimeout: 600000, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: prof, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
const errs = [];
/** A window of its own for one player. */
async function tab(id) {
  const c = await b.createBrowserContext(), p = await c.newPage(); await p.setViewport({ width: 1280, height: 800 }); p.on('pageerror', e => errs.push(id + ': ' + e.message.slice(0, 200))); await p.goto(page); await p.waitForFunction('window.ready===true', { timeout: 90000 });
  await p.evaluate(id => {
    (window.__A.voices ||= {})[id] ||= 'test'; S.seen = { intro: true, adult: true, open: true, tips: { cam: 9, turn: 9, keys: true }, news: '4.0' }; Object.assign(S.set, { voice: true, motion: true, answer: 'lines', timers: false }); engine.auto = false; engine.setQuality('low'); engine.r.render = () => {}; engine.build = () => { engine.comp = null; }; engine.comp = null; engine.r.compileAsync = undefined;
    window.$q = s => [...document.querySelectorAll(s)].filter(e => !e.closest('.leaving,.out')); window.btn = t => $q('button').find(x => x.textContent.trim().startsWith(t)); window.sleep = ms => new Promise(r => setTimeout(r, ms)); window.said = [];
    const go = AudioBufferSourceNode.prototype.start; /* a spoken line is either a piece of the simulation's recording, or, faster or slower, a buffer of its own that starts right at its beginning */ AudioBufferSourceNode.prototype.start = function (t, from, secs) { const B = this.buffer; if (B && AU.speaking() && (B === window.PACK || (arguments.length === 1 && B.duration > 0.4 && !this.loop))) said.push({ at: performance.now(), from: from || 0, secs: secs || B.duration, buf: B }); return go.apply(this, arguments); }; AU.unlock();
  }, id);
  return { p, c };
}
async function time(id, luck) {
  const { p, c } = await tab(id);
  const r = await p.evaluate(async (id, luck) => {
    void app.scene(id); for (let i = 0; i < 100 && !btn('Start'); i++) await sleep(100); window.PACK = (await AU.loadVoice(id))?.buf; let seed = luck * 7919 + id.length, rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const words = e => e.textContent.trim().split(/\s+/).length; const t0 = performance.now(); let reading = 0, picks = 0; btn('Start').click();
    const sc = getContent().scenes.find(s => s.id === id), pts = new Map(); const walk = S => { for (const s of S || []) { if (s.k === 'choice') for (const o of s.opts) pts.set(o.text.toLowerCase().replace(/\{\w+\}|[^a-z]/g, '').slice(0, 40), o); for (const k of ['steps']) if (Array.isArray(s[k])) walk(s[k]); } }; for (const n of Object.values(sc.nodes || sc.beats || {})) walk(Array.isArray(n) ? n : n.steps);
    const wait = async n => { const ms = (n / 240) * 60000 + 2000; reading += ms; await sleep(ms); };
    while (performance.now() - t0 < 420000) {
      if (document.body.dataset.page === 'report') return { secs: (performance.now() - t0) / 1000, reading: reading / 1000, picks, lines: said.length, talk: said.reduce((a, x) => a + x.secs, 0) };
      const cues = $q('.cues .cue'), g = $q('.gutbtn'), n = $q('.num input')[0], e = $q('button.eye'), pk = $q('.peek')[0], go = $q('.choice .btn')[0];
      if (g.length) { await wait(4); (g[Math.floor(rnd() * g.length)] || g[0]).click(); }
      else if (cues.length) { await wait(words($q('.choice')[0] || cues[0].parentNode)); picks++; const q = $q('.cues .cue'); if (!q.length) continue; const val = c => { const t = c.textContent.toLowerCase().replace(/[^a-z]/g, ''); for (const [k, o] of pts) if (k.length > 3 && t.includes(k.slice(0, 24))) return Object.values(o.score || {}).reduce((a, x) => a + x, 0); return -1; }; q.sort ? q.sort((x, y) => val(y) - val(x)) : 0; (luck ? q[Math.floor(rnd() * q.length)] : q[0]).click(); }
      else if (n) { await wait(12); n.value = '40'; $q('.num .say')[0].click(); } else if (e.length && go?.disabled) { await wait(6); e[0].click(); } else if (go && !go.disabled) { await wait(6); go.click(); } else if (pk) { await wait(3); pk.click(); }
      await sleep(60);
    }
    return { secs: 420, late: true };
  }, id, luck);
  await c.close(); return { id, luck, ...r };
}
if (what === 'time') {
  const list = (ids.length ? ids : quick).flatMap(id => [[id, 0], [id, 1]]), out = [], t0 = Date.now(); await Promise.all(Array.from({ length: +(process.env.AT_ONCE || 5) }, async () => { while (list.length) { const [id, luck] = list.shift(); try { out.push(await time(id, luck)); } catch (e) { errs.push(id + ': ' + e.message.slice(0, 200)); } } }));
  out.sort((x, y) => y.secs - x.secs); for (const r of out) console.log(`${(r.secs / 60).toFixed(2)} min  ${r.luck ? 'by luck' : 'best   '}  ${r.id}   ${r.lines} lines, ${Math.round(r.talk)} s of talking, ${Math.round(r.reading)} s of reading and thinking, ${r.picks} decisions${r.late ? '   NEVER FINISHED' : ''}`);
  const over = out.filter(r => r.secs > 120); console.log(`${out.length} runs, ${over.length} over two minutes, ${(out.reduce((a, r) => a + r.secs, 0) / out.length / 60).toFixed(2)} minutes on average (${((Date.now() - t0) / 60000).toFixed(1)} min for the test)`);
} else {
  const id = ids[0] || 'quick-bad-time', { p, c } = await tab(id);
  const r = await p.evaluate(async id => {
    /** How high a voice is: the middle of what a simple pitch finder says about all the voiced bits. */
    const pitch = (d, sr) => { const L = [], n = Math.round(sr * 0.04); for (let i = 0; i + n * 2 < d.length; i += Math.round(sr * 0.02)) { let e = 0; for (let k = 0; k < n; k += 2) e += d[i + k] ** 2; if (e / (n / 2) < 4e-4) continue; let best = 0, at = 0, zero = 0; for (let k = 0; k < n; k += 2) zero += d[i + k] ** 2; for (let lag = Math.round(sr / 420); lag < sr / 65; lag++) { let s = 0, q = 0; for (let k = 0; k < n; k += 2) { s += d[i + k] * d[i + k + lag]; q += d[i + k + lag] ** 2; } const v = s / Math.sqrt(zero * q + 1e-9); if (v > best + 0.02) { best = v; at = lag; } } if (best > 0.6) L.push(sr / at); } L.sort((a, b) => a - b); return L.length ? L[L.length >> 1] : 0; };
    void app.scene(id); for (let i = 0; i < 100 && !btn('Start'); i++) await sleep(100); window.PACK = (await AU.loadVoice(id))?.buf; btn('Start').click(); for (let i = 0; i < 900 && !$q('.cues .cue').length; i++) await sleep(100); await sleep(500); while (AU.speaking()) await sleep(100);
    const out = { before: said.length, first: null, tries: [] }, last = said.at(-1); out.first = { secs: last.secs, pitch: pitch(last.buf.getChannelData(0).subarray(Math.floor(last.from * last.buf.sampleRate), Math.floor((last.from + last.secs) * last.buf.sampleRate)), last.buf.sampleRate) };
    const button = $q('button').find(x => /again/i.test(x.title + ' ' + (x.getAttribute('aria-label') || '') + ' ' + x.textContent)); out.button = button ? (button.title || button.getAttribute('aria-label') || button.textContent) : null;
    for (const [how, speed] of [['key', 1], ['button', 1], ['key', 0.8], ['key', 1.2], ['key', 1.4]]) { S.set.speed = speed; const n = said.length; if (how === 'key') dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })); else button?.click(); for (let i = 0; i < 40 && said.length === n; i++) await sleep(50); const s = said.length > n ? said.at(-1) : null; const t0 = performance.now(); while (AU.speaking()) await sleep(20); const took = (performance.now() - t0) / 1000; if (!s) { out.tries.push({ how, speed, nothing: true }); continue; } const d = s.buf.getChannelData(0), sr = s.buf.sampleRate, cutOut = speed === 1 ? d.subarray(Math.floor(s.from * sr), Math.floor((s.from + s.secs) * sr)) : d; out.tries.push({ how, speed, same: speed === 1 ? s.from === last.from && s.secs === last.secs : null, secs: s.secs, took, pitch: pitch(cutOut, sr) }); await sleep(200); }
    S.set.speed = 1; return out;
  }, id);
  console.log(`${id}: the line takes ${r.first.secs.toFixed(2)} s, the voice is at ${r.first.pitch.toFixed(0)} Hz. Button: ${r.button}`); for (const t of r.tries) console.log(t.nothing ? `  WRONG  ${t.how} at ${t.speed}: nothing was said` : `  ${(t.same === false || Math.abs(t.secs - r.first.secs / t.speed) > 0.06 || Math.abs(t.pitch / r.first.pitch - 1) > 0.03 ? 'WRONG' : 'ok')}  ${t.how} at ${t.speed}: ${t.secs.toFixed(2)} s (it took ${t.took.toFixed(2)}), ${t.pitch.toFixed(0)} Hz (${(100 * (t.pitch / r.first.pitch - 1)).toFixed(1)}%)${t.same ? ', the same recording' : ''}`); await c.close();
}
if (errs.length) console.log('ERRORS\n' + [...new Set(errs)].slice(0, 12).join('\n')); const pr = b.process(); await b.close().catch(() => {}); pr?.kill('SIGKILL'); for (let i = 0; i < 20 && fs.existsSync(prof); i++) { try { fs.rmSync(prof, { recursive: true, force: true }); } catch { await new Promise(r => setTimeout(r, 100)); } } process.exit(0);
