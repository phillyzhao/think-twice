/**
 * The language model that runs next to the game in the Mac app (app/Partner.swift). It plays the other person in "Practice your own", and it can read
 * what the player types in a normal simulation (listen.ts). Nothing leaves the computer.
 */
import { askMac, onMac } from '../core/mac';
import { Ask, AskSure, Odds, request } from './talk';

/** 'asleep' until somebody needs it. 'no model': the big file isn't on this Mac or on a drive that's plugged in. */
export type Partner = 'asleep' | 'waking' | 'ready' | 'no model' | 'no memory' | 'broken';
export const partner = { state: 'asleep' as Partner, why: '' };
const watchers = new Set<() => void>();
/** Calls back whenever the model wakes up, goes to sleep or can't. Returns the way to stop. */
export const onPartner = (f: () => void) => {
  watchers.add(f);
  return () => {
    watchers.delete(f);
  };
};

const waiting = new Map<number, { yes: (t: string, odds?: Odds) => void; no: (e: Error) => void }>();
let count = 0;
onMac(x => {
  if (x.partner) {
    partner.state = x.partner;
    partner.why = x.why || '';
    if (!['waking', 'ready'].includes(x.partner)) {
      for (const w of waiting.values()) w.no(new Error(x.partner));
      waiting.clear();
    }
    watchers.forEach(f => f());
  }
  if (x.reply !== undefined) {
    const w = waiting.get(x.reply);
    waiting.delete(x.reply);
    if (x.text !== undefined) w?.yes(x.text, x.odds);
    else w?.no(new Error(x.error));
  }
});

export const wake = () => askMac({ do: 'wake' });
export const rest = () => askMac({ do: 'rest' });
const send = (body: object, yes: (t: string, odds?: Odds) => void, no: (e: Error) => void) => {
  const id = ++count;
  waiting.set(id, { yes, no });
  askMac({ do: 'ask', id, body });
};
export const ask: Ask = (messages, schema, how) => new Promise((yes, no) => send(request(messages, schema, how), t => yes(t), no));
/** The same, and it also says how sure it was about every word. */
export const askSure: AskSure = (messages, schema, how) =>
  new Promise((yes, no) => send({ ...request(messages, schema, how), logprobs: true, top_logprobs: 8 }, (text, odds) => yes({ text, odds: odds || [] }), no));
