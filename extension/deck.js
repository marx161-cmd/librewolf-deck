// LibreWolf Deck — the control window. Drives the target (last-focused normal) window.
import { resolveInput, mergeSuggestions } from './lib/model.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const ZWSP = '​';           // titlePreface marker -> userChrome.css reveals the real toolbar
const chromeShown = new Set();

let target = null, activeTab = null, sugg = [], suggIdx = -1, dragId = null;

const status = (msg, bad) => { const s = $('#status'); s.textContent = msg || ''; s.classList.toggle('bad', !!bad); };
const safe = fn => async (...a) => { try { return await fn(...a); } catch (e) { status(String(e.message || e), true); } };
const focusMain = () => target != null && browser.windows.update(target, { focused: true }).catch(() => {});
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// ---------- tabs ----------
async function refresh() {
  target = await browser.runtime.sendMessage({ op: 'target' });
  const list = $('#tabs');
  if (target == null) { list.replaceChildren(el('li', 'empty', 'No browser window — “+ win” opens one')); activeTab = null; updateUrl(); return; }
  const tabs = await browser.tabs.query({ windowId: target });
  activeTab = tabs.find(t => t.active) || null;
  const q = $('#filter').value.trim().toLowerCase();
  const rows = tabs.filter(t => !q || (t.title + ' ' + t.url).toLowerCase().includes(q)).map(tabRow);
  list.replaceChildren(...rows);
  updateUrl();
  $('#chromebtn').classList.toggle('on', chromeShown.has(target));
  if (activeTab) $('#zoom').textContent = Math.round((await browser.tabs.getZoom(activeTab.id)) * 100) + '%';
}
const refreshSoon = debounce(safe(refresh), 60);

function host(u) { try { const x = new URL(u); return x.host || x.protocol; } catch { return ''; } }

function tabRow(t) {
  const li = el('li', 'trow');
  li.dataset.id = t.id;
  li.draggable = true;
  li.classList.toggle('active', t.active);
  li.classList.toggle('pinned', t.pinned);
  li.classList.toggle('loading', t.status === 'loading');
  li.classList.toggle('discarded', !!t.discarded);
  const ic = el('img', 'fav'); ic.alt = '';
  if (t.favIconUrl && !t.favIconUrl.startsWith('chrome:')) ic.src = t.favIconUrl;
  const txt = el('div', 'txt');
  txt.append(el('span', 'title', t.title || t.url), el('span', 'host', host(t.url)));
  li.append(ic, txt);
  if (t.audible || t.mutedInfo?.muted) {
    const a = el('button', 'audio', t.mutedInfo?.muted ? '🔇' : '🔊'); a.title = 'Mute/unmute';
    a.onclick = safe(async e => { e.stopPropagation(); await browser.tabs.update(t.id, { muted: !t.mutedInfo?.muted }); });
    li.append(a);
  }
  const x = el('button', 'close', '×'); x.title = 'Close tab';
  x.onclick = safe(async e => { e.stopPropagation(); await browser.tabs.remove(t.id); });
  li.append(x);
  li.onclick = safe(async () => { await browser.tabs.update(t.id, { active: true }); focusMain(); });
  li.onauxclick = safe(async e => { if (e.button === 1) await browser.tabs.remove(t.id); });
  li.ondragstart = () => { dragId = t.id; li.classList.add('drag'); };
  li.ondragend = () => li.classList.remove('drag');
  li.ondragover = e => { e.preventDefault(); li.classList.add('over'); };
  li.ondragleave = () => li.classList.remove('over');
  li.ondrop = safe(async e => { e.preventDefault(); li.classList.remove('over'); if (dragId != null && dragId !== t.id) await browser.tabs.move(dragId, { index: t.index }); dragId = null; });
  return li;
}

for (const ev of ['onCreated', 'onRemoved', 'onActivated', 'onMoved', 'onAttached', 'onDetached'])
  browser.tabs[ev].addListener(refreshSoon);
browser.tabs.onUpdated.addListener(refreshSoon, { properties: ['title', 'status', 'favIconUrl', 'url', 'audible', 'mutedInfo', 'pinned', 'discarded'] });
browser.tabs.onZoomChange.addListener(refreshSoon);
browser.runtime.onMessage.addListener(m => { if (m.op === 'targetChanged') refreshSoon(); });
$('#filter').oninput = refreshSoon;

// ---------- url bar ----------
function updateUrl() {
  const u = $('#url');
  if (document.activeElement !== u) u.value = activeTab ? (activeTab.url.startsWith('about:newtab') || activeTab.url === 'about:home' ? '' : activeTab.url) : '';
  const r = $('#reload');
  const loading = activeTab?.status === 'loading';
  r.textContent = loading ? '✕' : '⟳'; r.dataset.act = loading ? 'stop' : 'reload';
  document.body.classList.toggle('loading', loading);
}

const suggest = debounce(safe(async () => {
  const text = $('#url').value.trim();
  const box = $('#suggest');
  if (!text) { box.hidden = true; sugg = []; return; }
  const lc = text.toLowerCase();
  const [hist, bms, tabs] = await Promise.all([
    browser.history.search({ text, maxResults: 12, startTime: 0 }),
    browser.bookmarks.search(text).then(b => b.filter(x => x.url)),
    browser.tabs.query({}).then(ts => ts.filter(t => !t.url.startsWith('moz-extension:') && (t.title + ' ' + t.url).toLowerCase().includes(lc))),
  ]);
  sugg = mergeSuggestions(hist, bms, tabs, 8);
  sugg.forEach(s => { if (s.kind === 'tab') { const t = tabs.find(x => x.url === s.url); s.tabId = t.id; s.windowId = t.windowId; } });
  suggIdx = -1;
  box.replaceChildren(...sugg.map((s, i) => {
    const li = el('li', 'sg ' + s.kind);
    li.append(el('span', 'kind', { tab: '⇥', bookmark: '★', history: '◷' }[s.kind]), el('span', 'title', s.title), el('span', 'host', host(s.url)));
    li.onmousedown = e => { e.preventDefault(); go(i, e.altKey || e.button === 1); };
    return li;
  }));
  box.hidden = !sugg.length;
}), 70);

function markSugg() { [...$('#suggest').children].forEach((li, i) => li.classList.toggle('sel', i === suggIdx)); }

const go = safe(async (idx, newTab) => {
  const s = idx >= 0 ? sugg[idx] : null;
  const box = $('#suggest'); box.hidden = true;
  if (s?.kind === 'tab') {
    await browser.tabs.update(s.tabId, { active: true });
    await browser.windows.update(s.windowId, { focused: true });
    $('#url').blur(); return;
  }
  const url = s ? s.url : resolveInput($('#url').value, 'search:%s');
  if (!url) return;
  if (target == null) await browser.windows.create({});
  await refresh();
  let tabId = activeTab?.id;
  if (newTab || tabId == null) tabId = (await browser.tabs.create({ windowId: target, active: true })).id;
  if (url.startsWith('search:')) await browser.search.query({ text: decodeURIComponent(url.slice(7)), tabId });
  else await browser.tabs.update(tabId, { url });
  $('#url').blur();
  focusMain();
});

const urlIn = $('#url');
urlIn.onfocus = () => urlIn.select();
urlIn.onblur = () => { setTimeout(() => { $('#suggest').hidden = true; updateUrl(); }, 120); };
urlIn.oninput = suggest;
urlIn.onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!sugg.length) return;
    if (e.key === 'ArrowDown') suggIdx = suggIdx + 1 >= sugg.length ? -1 : suggIdx + 1;
    else suggIdx = suggIdx - 1 < -1 ? sugg.length - 1 : suggIdx - 1;
    markSugg();
  } else if (e.key === 'Enter') { e.preventDefault(); go(suggIdx, e.altKey); }
  else if (e.key === 'Escape') { $('#suggest').hidden = true; urlIn.blur(); }
};

// ---------- actions ----------
const acts = {
  back: () => activeTab && browser.tabs.goBack(activeTab.id),
  forward: () => activeTab && browser.tabs.goForward(activeTab.id),
  reload: () => activeTab && browser.tabs.reload(activeTab.id),
  stop: () => activeTab && browser.tabs.executeScript(activeTab.id, { code: 'window.stop()' }),
  zoomIn: async () => activeTab && browser.tabs.setZoom(activeTab.id, Math.min(5, (await browser.tabs.getZoom(activeTab.id)) + 0.1)),
  zoomOut: async () => activeTab && browser.tabs.setZoom(activeTab.id, Math.max(0.3, (await browser.tabs.getZoom(activeTab.id)) - 0.1)),
  zoomReset: () => activeTab && browser.tabs.setZoom(activeTab.id, 0),
  shot: async () => {
    if (target == null) return;
    const data = await browser.tabs.captureVisibleTab(target, { format: 'png' });
    const blob = await (await fetch(data)).blob();
    const url = URL.createObjectURL(blob);
    const d = new Date(), z = n => String(n).padStart(2, '0');
    const name = `screenshot-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}.png`;
    await browser.downloads.download({ url, filename: name, saveAs: false });
    status('Saved ' + name);
  },
  chrome: async () => {
    if (target == null) return;
    const on = !chromeShown.has(target);
    await browser.windows.update(target, { titlePreface: on ? ZWSP : '' });
    on ? chromeShown.add(target) : chromeShown.delete(target);
    $('#chromebtn').classList.toggle('on', on);
    if (on) focusMain();
  },
  newTab: async () => { if (target == null) return acts.newWindow(); await browser.tabs.create({ windowId: target, active: true }); urlIn.focus(); },
  newWindow: async () => { await browser.windows.create({}); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && acts[b.dataset.act]) safe(acts[b.dataset.act])();
  const p = e.target.closest('[data-panel]');
  if (p) showPanel(p.dataset.panel);
});

// ---------- panels ----------
function showPanel(name) {
  for (const s of document.querySelectorAll('.panel')) s.hidden = s.id !== 'p-' + name;
  for (const b of document.querySelectorAll('[data-panel]')) b.classList.toggle('on', b.dataset.panel === name);
  ({ downloads: safe(loadDownloads), bookmarks: safe(loadBookmarks), extensions: safe(loadExtensions), tabs: refreshSoon })[name]();
}

async function loadDownloads() {
  const ds = await browser.downloads.search({ orderBy: ['-startTime'], limit: 15 });
  $('#downloads').replaceChildren(...(ds.length ? ds.map(d => {
    const li = el('li', 'row ' + d.state);
    const name = d.filename.split('/').pop();
    const pct = d.totalBytes > 0 ? Math.round(100 * d.bytesReceived / d.totalBytes) + '%' : '';
    li.append(el('span', 'title', name), el('span', 'host', d.state === 'in_progress' ? pct : d.state === 'complete' ? host(d.url) : d.state));
    const open = el('button', '', 'open'); open.onclick = safe(() => browser.downloads.open(d.id));
    const show = el('button', '', 'folder'); show.onclick = safe(() => browser.downloads.show(d.id));
    li.append(open, show);
    return li;
  }) : [el('li', 'empty', 'No downloads')]));
}
browser.downloads.onChanged.addListener(debounce(() => { if (!$('#p-downloads').hidden) safe(loadDownloads)(); }, 200));

async function loadBookmarks() {
  const q = $('#bmq').value.trim();
  const bs = (q ? await browser.bookmarks.search(q) : await browser.bookmarks.getRecent(30)).filter(b => b.url).slice(0, 40);
  $('#bookmarks').replaceChildren(...(bs.length ? bs.map(b => {
    const li = el('li', 'row');
    li.append(el('span', 'title', b.title || b.url), el('span', 'host', host(b.url)));
    li.onclick = safe(async e => { await openUrl(b.url, e.ctrlKey); });
    li.onauxclick = safe(async e => { if (e.button === 1) await openUrl(b.url, true); });
    return li;
  }) : [el('li', 'empty', 'Nothing found')]));
}
$('#bmq').oninput = debounce(safe(loadBookmarks), 120);

async function openUrl(url, newTab) {
  if (target == null) { await browser.windows.create({ url }); return; }
  if (newTab || !activeTab) await browser.tabs.create({ windowId: target, url, active: true });
  else await browser.tabs.update(activeTab.id, { url });
  focusMain();
}

// Known popup pages of other extensions (relative to their moz-extension origin).
const POPUPS = { 'uBlock0@raymondhill.net': 'popup-fenix.html?tabId=%t' };

async function loadExtensions() {
  const me = browser.runtime.id;
  const all = (await browser.management.getAll()).filter(x => x.type === 'extension' && x.enabled && x.id !== me && !x.id.endsWith('@mozilla.org') && !x.id.endsWith('@mozilla.com'));
  all.sort((a, b) => a.name.localeCompare(b.name));
  $('#extensions').replaceChildren(...all.map(x => {
    const li = el('li', 'row');
    li.append(el('span', 'title', x.name));
    const origin = x.optionsUrl ? new URL(x.optionsUrl).origin : null;
    if (origin && POPUPS[x.id] && activeTab) {
      const b = el('button', '', 'panel');
      b.onclick = safe(() => browser.windows.create({ type: 'popup', url: origin + '/' + POPUPS[x.id].replace('%t', activeTab.id), width: 420, height: 640 }));
      li.append(b);
    }
    if (x.optionsUrl) {
      const b = el('button', '', 'options');
      b.onclick = safe(() => openUrl(x.optionsUrl, true));
      li.append(b);
    }
    return li;
  }));
}

// ---------- keys ----------
document.addEventListener('keydown', e => {
  if (e.ctrlKey && e.key === 'l') { e.preventDefault(); urlIn.focus(); }
  else if (e.ctrlKey && e.key === 't') { e.preventDefault(); safe(acts.newTab)(); }
  else if (e.ctrlKey && e.key === 'w') { e.preventDefault(); activeTab && browser.tabs.remove(activeTab.id); }
  else if (e.ctrlKey && e.key === 'f' ) { e.preventDefault(); showPanel('tabs'); $('#filter').focus(); }
  else if (e.key === 'F5') { e.preventDefault(); safe(acts.reload)(); }
  else if (e.altKey && e.key === 'ArrowLeft') safe(acts.back)();
  else if (e.altKey && e.key === 'ArrowRight') safe(acts.forward)();
  else if (e.key === 'Escape' && document.activeElement === document.body) focusMain();
});

safe(refresh)();
