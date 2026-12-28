// node scripts/keyboard.mjs [chrome|webkit|both] [pages,day,drills]   plays with only the keyboard (dev build): every page, day one from the first screen on, and every drill.
// Looks for controls Tab never gets to, buttons without a name, and moments when the keyboard isn't anywhere. WebKit is the engine the Mac app uses.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFile, execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  which = process.argv[2] || 'both',
  want = (process.argv[3] || 'pages,day,drills').split(','),
  [w, h] = (process.env.SIZE || '1280x800').split('x').map(Number);
const dir = fs.mkdtempSync(path.join(process.env.TMP_PROFILE || process.env.TMPDIR || root, 'keys-')),
  file = path.join(root, process.env.PAGE || 'dist/dev.html'),
  body = fs.readFileSync(path.join(root, 'scripts/extra/keys-only.js'), 'utf8');
const parts = want.flatMap(p => (p === 'drills' ? [0, 1, 2].map(i => `drills:${i}/3`) : [p]));
let bad = 0;
const setup = `${process.env.TEXT ? `S.set.size=${+process.env.TEXT};app.size();` : ''}engine.auto=false;engine.setQuality('low');engine.r.render=()=>{};engine.build=()=>{engine.comp=null};engine.comp=null;engine.r.compileAsync=undefined;`;
const tell = (where, part, text) => {
  let r;
  try {
    r = JSON.parse(text.trim().split('\n').pop());
  } catch {
    r = { wrong: ['no answer: ' + text.slice(-300)], notes: [] };
  }
  bad += r.wrong.length;
  console.log(
    `${where} ${part}: ${r.wrong.length ? r.wrong.length + ' WRONG\n    ' + r.wrong.slice(0, 14).join('\n    ') : 'ok'}\n    ${r.notes.join(', ').slice(0, 400)}`,
  );
};

if (which !== 'webkit') {
  const b = await puppeteer.launch({
    protocolTimeout: 200000,
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    userDataDir: path.join(dir, 'chrome'),
    args: [
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--mute-audio',
      '--no-first-run',
      '--autoplay-policy=no-user-gesture-required',
      '--allow-file-access-from-files',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
    ],
  });
  await Promise.all(
    parts.map(async part => {
      const c = await b.createBrowserContext(),
        p = await c.newPage();
      await p.setViewport({ width: w, height: h });
      p.on('pageerror', e => {
        bad++;
        console.log('ERROR ' + e.message.slice(0, 200));
      });
      await p.exposeFunction('press', k => p.keyboard.press(k === ' ' ? 'Space' : k));
      await p.exposeFunction('hold', async (k, ms) => {
        const q = k === ' ' ? 'Space' : k;
        await p.keyboard.down(q);
        await new Promise(r => setTimeout(r, ms));
        await p.keyboard.up(q);
      });
      await p.goto('file://' + encodeURI(file));
      await p.waitForFunction('window.ready===true', { timeout: 60000 });
      await p.evaluate(setup);
      tell(
        'chrome',
        part,
        await p.evaluate(`(async()=>{const PART=${JSON.stringify(part)};${body}})()`).catch(e => 'FAILED ' + e.message),
      );
      await c.close();
    }),
  );
  await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]);
  b.process()?.kill('SIGKILL');
}
if (which !== 'chrome') {
  const bin = path.join(dir, 'webkit');
  execFileSync('swiftc', ['-O', '-suppress-warnings', '-o', bin, path.join(root, 'scripts/extra/webkit.swift')], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const native =
    "const press=k=>webkit.messageHandlers.keys.postMessage({key:k}),hold=(k,ms)=>webkit.messageHandlers.keys.postMessage({key:k,ms});for(let i=0;i<900&&window.ready!==true;i++)await new Promise(r=>setTimeout(r,60));if(window.ready!==true)return JSON.stringify({wrong:['the game never started'],notes:[]});";
  await Promise.all(
    parts.map(
      (part, i) =>
        new Promise(res => {
          const js = path.join(dir, i + '.js');
          fs.writeFileSync(js, `const PART=${JSON.stringify(part)};${native}${setup}${body}`);
          execFile(bin, [file, root, js, String(w), String(h)], { maxBuffer: 1e7 }, (e, out) => {
            tell('webkit', part, out || String(e));
            res();
          });
        }),
    ),
  );
}
fs.rmSync(dir, { recursive: true, force: true });
console.log(bad ? `${bad} WRONG` : 'all good');
process.exit(bad ? 1 : 0);
