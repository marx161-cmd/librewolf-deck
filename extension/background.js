// LibreWolf Deck — background: tracks the target (last-focused normal) window,
// owns the single deck popup window, relays target changes to the deck.
import { pickTargetWindow } from './lib/model.js';

const DECK_URL = browser.runtime.getURL('deck.html');
const lastFocusedAt = new Map();
let deckId = null;

async function findDeckWindows() {
  const wins = await browser.windows.getAll({ populate: true, windowTypes: ['popup'] });
  return wins.filter(w => w.tabs.some(t => t.url === DECK_URL));
}

async function openDeck() {
  if (deckId !== null) {
    try { await browser.windows.update(deckId, { focused: true }); return deckId; } catch { deckId = null; }
  }
  const existing = await findDeckWindows();
  if (existing.length) {
    deckId = existing[0].id;
    for (const w of existing.slice(1)) browser.windows.remove(w.id);  // session restore dupes
    return deckId;
  }
  const w = await browser.windows.create({ type: 'popup', url: DECK_URL, width: 1080, height: 760 });
  deckId = w.id;
  return deckId;
}

async function targetId() {
  const wins = await browser.windows.getAll({ windowTypes: ['normal'] });
  return pickTargetWindow(
    wins.map(w => ({ id: w.id, type: w.type, focused: w.focused, lastFocusedAt: lastFocusedAt.get(w.id) || 0 })),
    deckId);
}

browser.windows.onFocusChanged.addListener(async id => {
  if (id === browser.windows.WINDOW_ID_NONE || id === deckId) return;
  try {
    const w = await browser.windows.get(id);
    if (w.type !== 'normal') return;
  } catch { return; }
  lastFocusedAt.set(id, Date.now());
  browser.runtime.sendMessage({ op: 'targetChanged', id }).catch(() => {});
});
browser.windows.onRemoved.addListener(id => {
  lastFocusedAt.delete(id);
  if (id === deckId) deckId = null;
  else browser.runtime.sendMessage({ op: 'targetChanged' }).catch(() => {});
});

browser.runtime.onMessage.addListener(msg => {
  if (msg.op === 'target') return targetId();
  if (msg.op === 'deckId') return Promise.resolve(deckId);
  if (msg.op === 'openDeck') return openDeck();
});
browser.commands.onCommand.addListener(c => { if (c === 'open-deck') openDeck(); });
browser.browserAction.onClicked.addListener(() => openDeck());

openDeck();
