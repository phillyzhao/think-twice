/** What the Mac app can do and a browser can't: listen, keep copies of the save, remind, and run the practice partner (app/Bridge.swift). In a browser all of these are false. */
interface Facts { ears: boolean; partner: boolean; /** The practice model is on this Mac, or on a drive that was plugged in at the start. */ model: boolean; copies: boolean; reminders: boolean }
export const mac: Facts = { ears: false, partner: false, model: false, copies: false, reminders: false, ...(window as any).__app };

const listeners = new Set<(x: any) => void>();
(window as any).__mac = (x: any) => { for (const f of [...listeners]) f(x); };

/** Ask the app for something. Does nothing in a browser. */
export const askMac = (what: { do: string; [k: string]: unknown }) => { (window as any).webkit?.messageHandlers?.game?.postMessage(what); };
/** Hear what the app has to say. Returns the way to stop. */
export const onMac = (f: (x: any) => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
