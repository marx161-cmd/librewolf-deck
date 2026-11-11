// Pure logic for the deck; no browser APIs here (unit-tested with node --test).

const SCHEME = /^[a-z][a-z0-9+.-]*:(\/\/|[^\s\d])/i;      // https://, about:x, file://, moz-extension://
const HOSTPORT = /^(localhost|\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:]+\]|[a-z0-9-]+)(:\d+)?(\/\S*)?$/i;
const DOTTED = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?(\/\S*)?$/i;

export function resolveInput(text, searchUrl) {
  const t = text.trim();
  if (!t) return null;
  if (/\s/.test(t)) return searchUrl.replace('%s', encodeURIComponent(t));
  if (SCHEME.test(t)) return t;
  const m = HOSTPORT.exec(t);
  // bare single word without port/path = search ("kokoro"), but localhost/IP always url
  if (m && (m[3] || m[4] || /^(localhost|\d|\[)/i.test(t))) return 'http://' + t;
  if (DOTTED.test(t)) return 'https://' + t;
  return searchUrl.replace('%s', encodeURIComponent(t));
}

export function pickTargetWindow(windows, deckId) {
  const normal = windows.filter(w => w.type === 'normal' && w.id !== deckId);
  if (!normal.length) return null;
  const f = normal.find(w => w.focused);
  if (f) return f.id;
  return normal.reduce((a, b) => ((b.lastFocusedAt || 0) > (a.lastFocusedAt || 0) ? b : a)).id;
}

export function mergeSuggestions(history, bookmarks, tabs, limit = 8) {
  const out = [], seen = new Set();
  const add = (kind, list) => {
    for (const x of list) {
      if (out.length >= limit) return;
      if (!x.url || seen.has(x.url)) continue;
      seen.add(x.url);
      out.push({ kind, title: x.title || x.url, url: x.url });
    }
  };
  add('tab', tabs); add('bookmark', bookmarks); add('history', history);
  return out;
}
