// The two bigger parts of scripts/layout.mjs: everything a simulation can put on the screen, and everything the drills ever show.

/** Runs in the page: clicks through a simulation until `stop` is true. */
function helpers() {
  window.$q = s => [...document.querySelectorAll(s)].filter(e => !e.closest('.leaving'));
  window.sleep = ms => new Promise(r => setTimeout(r, ms));
  window.drive = async (stop, ms = 20000) => {
    clock.k = 0.02;
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (stop()) {
        clock.k = 1;
        return true;
      }
      const g = $q('.gutbtn')[0],
        c = $q('.cues .cue')[0],
        e = $q('button.eye'),
        n = $q('.num input')[0],
        pk = $q('.peek')[0],
        go = $q('.choice .btn')[0];
      if (g) g.click();
      else if (c) c.click();
      else if (n) {
        n.value = '40';
        $q('.num .say')[0].click();
      } else if (e.length && go?.disabled) e[0].click();
      else if (go) go.click();
      else if (pk) pk.click();
      else dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
      await sleep(12);
    }
    clock.k = 1;
    return false;
  };
}
/**
 * Everything a simulation can put on the screen: the first instinct, a choice, "what do you notice", press and hold, a number, the note, pause, "What's going on?" and the summary.
 * The texts of every choice in the game get measured in the same panel, and the ones that need the most room get a close look.
 */
export async function scenes({ all, run, tab, check, zz, problems }) {
  const jobs = all.flatMap(c => [
    [...c, 0],
    [...c, 1],
  ]);
  await run(
    jobs,
    async (w, h, z, half) => {
      const p = await tab(w, h, z),
        tag = `${w}x${h}@${z}`,
        ev = (f, ...a) => p.evaluate(f, ...a),
        miss = name => (problems[name] ||= []).push([tag, ['NEVER GOT THERE']]);
      /** Goes on until this is on the screen, and then looks. */
      const at = async (sel, name) => {
        if (await ev(s => drive(() => $q(s).length > 0), sel)) {
          await zz(120);
          await check(p, tag, name);
          return true;
        }
        miss(name);
        return false;
      };
      const leave = async () => {
        await p.keyboard.press('Escape');
        await zz(200);
        await ev(() =>
          $q('.modal .btn')
            .find(b => b.textContent === 'Leave')
            ?.click(),
        );
        await ev(() => drive(() => document.body.dataset.page !== 'play', 4000));
      };
      await ev(helpers);
      if (half) {
        await ev(() => {
          S.set.answer = 'lines';
          S.scenes = {};
        });
        for (const [id, sel, name] of [
          ['public-comment', '.holdring', 'press and hold'],
          ['shes-fine', 'button.eye', 'what do you notice'],
          ['forty-dollars-over', '.num input', 'a number'],
        ]) {
          await ev(id => {
            void app.play(id, 0);
          }, id);
          await at(sel, name);
          await leave();
        }
        return p.done();
      }
      await ev(() => {
        S.set.answer = 'both';
        S.scenes = {};
        void app.play('the-call', 0);
      });
      await at('.gutbtn', 'first instinct');
      if (await ev(() => drive(() => $q('.choice .own input').length > 0))) {
        await ev(() => $q('.peek')[0]?.click());
        await zz(150);
        await check(p, tag, 'a choice');
        const bad = await ev(() => {
          const F = t => t.replace(/\{(\w+)\}/g, 'her'),
            L = [],
            walk = (id, steps) => {
              for (const s of steps) {
                if (s.k === 'choice') L.push([id, F(s.prompt), s.opts.map(o => F(o.text))]);
                for (const o of s.opts || []) walk(id, o.steps || []);
                for (const k of ['held', 'left', 'right', 'wrong']) walk(id, s[k]?.steps || []);
              }
            };
          for (const s of getContent().scenes) for (const b of s.order) walk(s.id, s.beats[b]);
          const box = $q('.cues')[0],
            ask = $q('.ask')[0],
            tpl = box.children[0].cloneNode(true),
            panel = $q('.choice')[0],
            sized = [],
            out = [];
          let scrolled = 0;
          const put = ([, q, o]) => {
            ask.textContent = q;
            while (box.children.length < o.length) box.appendChild(tpl.cloneNode(true));
            while (box.children.length > o.length) box.lastChild.remove();
            o.forEach((t, i) => {
              box.children[i].querySelector('b').textContent = i + 1;
              box.children[i].querySelector('span').textContent = '\u201c' + t + '\u201d';
            });
          };
          for (const x of L) {
            put(x);
            if (panel.scrollHeight > panel.clientHeight + 2) scrolled++;
            sized.push([panel.scrollHeight, x]);
          }
          for (const [, x] of sized.sort((a, b) => b[0] - a[0]).slice(0, 14)) {
            put(x);
            panel.scrollTop = 0;
            const r = look($q('.low')[0]);
            if (r.length) out.push([x[0], r[0]]);
          }
          return { all: L.length, out, scrolled };
        });
        if (bad.out.length)
          (problems[`choices (${bad.all})`] ||= []).push([tag, bad.out.map(([id, x]) => `${id}: ${x}`)]);
        if (bad.scrolled)
          console.log(`${tag}: ${bad.scrolled} of ${bad.all} choices are longer than the window and scroll`);
      } else miss('a choice');
      await p.keyboard.press('Escape');
      await zz(200);
      await at('.modal', 'paused');
      await ev(() => $q('.modal .btn')[0].click());
      await zz(250);
      await ev(() => document.activeElement.blur());
      await p.keyboard.press('r');
      await zz(200);
      await at('.modal .record', "what's going on");
      await ev(() => $q('.modal .btn')[0].click());
      await zz(250);
      await ev(() => {
        S.set.answer = 'lines';
        S.set.notes = 'quiet';
        $q('.cues .cue')[0].click();
      });
      await at('.nudge', 'feedback, a few words');
      await ev(() => {
        S.set.notes = 'live';
        document.querySelectorAll('.nudge').forEach(x => x.remove());
      });
      // The card only comes when there's something to say, and the answers are in a different order every time. So it may take another simulation.
      for (const next of ['the-dishes', 'the-check', '']) {
        await ev(() => drive(() => $q('.slip:not(.out)').length > 0 || document.body.dataset.page !== 'play'));
        if (!next || (await ev(() => $q('.slip:not(.out)').length))) break;
        await ev(id => void app.play(id, 0), next);
        await zz(150);
      }
      await at('.slip:not(.out)', 'feedback, a whole card');
      if (await at('.report', 'summary')) {
        await ev(() => $q('details').forEach(d => (d.open = true)));
        await zz(200);
        await check(p, tag, 'summary, all open');
      }
      await p.done();
    },
    5,
  );
}

/** Plays every drill. At every new kind of screen it stops, tries every window size and text size, and goes on. */
export async function drills({ all, run, tab, zz, problems }) {
  const first = await tab(1440, 860, 1),
    ids = await first.evaluate(() => DRILLS.map(d => d.id));
  await first.done();
  let screens = 0;
  const one = async id => {
    const p = await tab(1440, 860, 1),
      seen = new Set();
    try {
      await p.evaluate(id => {
        const D = DRILLS.find(d => d.id === id),
          rt = performance.now.bind(performance);
        S.drills[id] = { lvl: Math.max(1, D.max * 0.7), best: 0, plays: 0, hist: [] };
        // Time runs fast between screens and stands still while one is being looked at.
        let base = rt(),
          kept = rt(),
          k = 14;
        performance.now = () => kept + (rt() - base) * k;
        window.speed = x => {
          kept = performance.now();
          base = rt();
          k = x;
          clock.k = x ? 0.03 : 1;
        };
        speed(14);
        void app.drill(id);
        /** Goes on until there's something on the screen that looks different, and says what kind of screen it is. */
        window.go = async known => {
          const t = rt();
          let same = 0,
            was = '';
          while (rt() - t < 2600) {
            if (document.body.dataset.page === 'dres') return 'result';
            await new Promise(r => setTimeout(r, 16));
            const h = [...document.querySelectorAll('.page:not(.leaving) .dhost')].pop();
            if (!h) continue;
            const kinds = [...new Set([...h.querySelectorAll('*')].map(e => e.classList[0] || e.tagName))]
                .sort()
                .join(),
              key = kinds + '|' + Math.round((h.innerText || '').length / 130),
              sig = h.innerText.slice(0, 200);
            same = sig === was ? same + 1 : 0;
            was = sig;
            if (same > 2) {
              if (!known.includes(key)) return key;
              same = 0;
              drillStep(h, id);
            }
          }
          return null;
        };
      }, id);
      for (let n = 0; n < 7; n++) {
        const key = await p.evaluate(known => go(known), [...seen]);
        if (!key) break;
        seen.add(key);
        screens++;
        await p.evaluate(() => speed(0));
        for (const [w, h, z] of all) {
          await p.setViewport({ width: w, height: h });
          await p.evaluate(z => app.size(z), z);
          await zz(90);
          const r = await p.evaluate(() => look(top1()));
          if (r.length) (problems['drill ' + id] ||= []).push([`${w}x${h}@${z}`, r]);
        }
        await p.setViewport({ width: 1440, height: 860 });
        await p.evaluate(() => {
          app.size(1);
          speed(14);
        });
        if (key === 'result') break;
        await p.evaluate(id => {
          const h = [...document.querySelectorAll('.page:not(.leaving) .dhost')].pop();
          if (h) drillStep(h, id);
        }, id);
      }
    } catch (e) {
      (problems['drill ' + id] ||= []).push(['', ['BROKE: ' + e.message.slice(0, 140)]]);
    }
    await p.done();
  };
  await run(
    ids.filter(id => !process.env.DRILL || process.env.DRILL.split(',').includes(id)).map(id => [id]),
    one,
    6,
  );
  console.log(`${screens} screens from the drills, each at ${all.length} sizes`);
}
