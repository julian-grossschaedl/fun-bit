// Used by the page itself (server) and by lang.ts (browser).
/** Where this device remembers its language. */
export const KEY = 'funbit-lang';

/** Runs before the first paint: the page is built in English, so someone with German must not see it flash by. */
export const EARLY = `try{var l=localStorage.getItem('${KEY}')||navigator.language;if(/^de/i.test(l))document.documentElement.dataset.wait=''}catch(e){}`;
