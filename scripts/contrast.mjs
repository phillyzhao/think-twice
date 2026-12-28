// node scripts/contrast.mjs  visits every page of a dev build and lists text that is hard to read
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const root = process.cwd(),
  prof = fs.mkdtempSync(
    path.join(process.env.TMP_PROFILE || process.env.TMPDIR || path.join(root, '.work'), 'contrast-'),
  );
const b = await puppeteer.launch({
  protocolTimeout: 900000,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  userDataDir: prof,
  args: [
    '--use-angle=metal',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--mute-audio',
    '--allow-file-access-from-files',
  ],
});
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 860 });
p.on('pageerror', e => console.log('PAGE', e.message, (e.stack || '').split(String.fromCharCode(10)).slice(1, 5).join(' | ')));
await p.goto('file://' + encodeURI(path.join(root, process.env.PAGE || 'dist/dev.html')));
await p.waitForFunction('window.ready===true', { timeout: 60000 });
const W = ms => new Promise(r => setTimeout(r, ms));
const all = new Set();
const chk = async (n, ms = 900) => { await W(ms); const r = await p.evaluate(`window.contrast(${JSON.stringify(n)})`); r.forEach(x => all.add(x)); };
await chk('front');
await p.evaluate('S.seen.intro=S.seen.open=S.seen.adult=true;S.set.voice=false;unlock();app.hub();1');
await chk('hub day1', 1800);
for (const c of ['app.who(true)', 'app.people(true)', 'app.begin2()', 'app.begin3()']) {
  await p.evaluate(c + ';1');
  await chk(c);
}
await p.evaluate('seedSave(41);app.hub();1');
await chk('hub', 1500);
const R = await p.evaluate('window.getContent().scenes.map(s=>s.region).filter((r,i,a)=>a.indexOf(r)===i)');
for (const r of R) { await p.evaluate(`app.hub(${JSON.stringify(r)});1`); await chk('stage ' + r, 1300); }
for (const w of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) { await p.evaluate(`S.day=${w * 7 + 2};S.today=null;app.hub();1`); await chk('hub week ' + (w + 1), 900); await p.evaluate('app.dayNotes();1'); await chk('notes week ' + (w + 1), 700); }
for (const [n, js] of [
  ['find', "app.find('my dad')"],
  ['find, help', "app.find('i want to die')"],
  ['find, start', "app.find('')"],
  ['keys', 'app.keys()'],
  ['news', "document.querySelector('.modal .x').click();app.news()"],
  ['a skill', "document.querySelector('.modal .x').click();app.progress();app.skill('calm')"],
  [
    'settings, open',
    "document.querySelector('.modal .x').click();app.settings();document.querySelectorAll('details').forEach(d=>d.open=true)",
  ],
  ['copies', 'app.copies()'],
]) {
  await p.evaluate(js + ';1');
  await chk(n, 700);
}
await p.evaluate("document.querySelector('.modal .x')?.click();1");
for (const c of ['program', 'company', 'progress', 'journal', 'settings', 'sources', 'weekNotes']) { await p.evaluate(`app.${c}();1`); await chk(c, 1100); }
await p.evaluate(`app.person('dot');1`);
await chk('person', 700);
await p.keyboard.press('Escape');
for (const r of R) { const id = await p.evaluate(`window.getContent().scenes.find(s=>s.region===${JSON.stringify(r)}).id`); await p.evaluate(`app.scene(${JSON.stringify(id)});1`); await chk('bill ' + id, 900); await p.evaluate(`demoReport(${JSON.stringify(id)});1`); await chk('report ' + id, 900); }
console.log(all.size, 'low-contrast items');
for (const x of [...all].sort()) console.log(x);
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]);
b.process()?.kill('SIGKILL');
fs.rmSync(prof, { recursive: true, force: true });
