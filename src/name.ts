/** The name of the game, in one place. It comes from "productName" in package.json, and so do the Mac app, its folder and the web page. */
declare const __NAME__: string;
export const GAME = __NAME__; export const SLUG = GAME.toLowerCase().replace(/[^a-z0-9]+/g, '-');
