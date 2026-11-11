# LibreWolf Deck Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (Native,
> chosen implicitly: user said "go for it", away from keyboard). Checkbox steps.

**Goal:** LibreWolf main window shows only the page; a separate "deck" window
(our extension) holds tabs, URL bar, nav and tools, parked on i3 workspace 1.

**Architecture:** `chrome/userChrome.css` strips the main window (CSS only).
`extension/` (MV2 WebExtension, id `deck@homelab.local`) opens `deck.html` as a
`type:"popup"` window and drives the last-focused normal window via
tabs/windows/history/bookmarks/downloads APIs. Pure logic in `extension/lib/`
is unit-tested with `node --test`; UI is verified by screenshots of a
**throwaway dev profile** (the main profile clears cookies on shutdown, so it
is never restarted without the user).

**Tech Stack:** Firefox/LibreWolf 159 WebExtensions (MV2), plain JS modules,
node 24 `node:test`, i3, xdotool/import for screenshots.

**Spec:** `/home/comrade/builds/amd/librewolf-deck/scope.md`

## Global Constraints
- CSS + extension only; nothing written to `/usr/share/librewolf`.
- Colors: bg near-black, accent teal `#66FFE8`, active/loading red `#FF0062`.
- Deck window title exactly `LibreWolf Deck` (i3 rule matches it).
- Main profile `~/.librewolf/z1glnbqx.default-default` untouched until the
  user approves the install step (Task 6).
- Escape hatch: Ctrl+L in the main window reveals the real nav bar.

## Review Focus
1. Deck closed/crashed → main window still usable (Ctrl+L bar, Ctrl+T/W keys).
2. Several normal windows open → deck targets the last-focused normal one, never itself.
3. URL bar input that is neither URL nor search ("localhost:8384", "comintern/home") → treated as URL.
4. Permission prompt (e.g. notifications) with hidden nav bar → prompt still visible.
5. Fullscreen video in main window → deck unaffected, no chrome reappears.

---

### Task 1: Dev profile + unsigned extension persistence probe
**Files:** Create `tools/dev-profile.sh`, `extension/manifest.json` (minimal, background only).
- [ ] `tools/dev-profile.sh [start|stop]`: profile dir `~/.cache/librewolf-deck-dev`, writes
  `user.js` (`xpinstall.signatures.required=false`,
  `toolkit.legacyUserProfileCustomizations.stylesheets=true`,
  `browser.startup.page=3`, `privacy.sanitize.sanitizeOnShutdown=false`,
  `extensions.autoDisableScopes=0`), symlinks `chrome/` in, zips `extension/` to
  `extensions/deck@homelab.local.xpi`, launches `librewolf --profile … --no-remote --class librewolf-deck-dev`.
- [ ] Verify: start, stop, start again → `extensions.json` lists `deck@homelab.local` active both times.
  If not: fallback = AMO unlisted signing (record in scope.md, stop and tell user).

### Task 2: Pure logic + tests
**Files:** `extension/lib/model.js`, `tests/model.test.mjs`.
**Produces:**
- `resolveInput(text: string, searchUrl: string) -> string` — URL if it has a scheme,
  is `localhost[:port]`, an IP, a dotted host, or a single-label host followed by `/`;
  else search URL with `%s` encoded.
- `pickTargetWindow(windows: {id,type,focused,lastFocusedAt}[] , deckId) -> id|null`
- `mergeSuggestions(history[], bookmarks[], tabs[], limit=8) -> {kind,title,url}[]` — tabs first,
  then bookmarks, then history; dedupe by URL.
- [ ] Tests: `resolveInput("localhost:8384")==="http://localhost:8384"`,
  `"comintern/home"`→`http://comintern/home`, `"rust borrow"`→search, `"https://x.y"` unchanged,
  `"100.69.13.12:8022"`→`http://…`; `pickTargetWindow` ignores deck + popups, prefers focused,
  else newest `lastFocusedAt`, `null` when none; `mergeSuggestions` dedupe + order + limit.
- [ ] Run `node --test tests/` → fail, implement, pass, commit.

### Task 3: Main window stripping (`chrome/userChrome.css`)
- [ ] Hide `#toolbar-menubar` (Alt still shows), `#TabsToolbar`, `#sidebar-main`,
  `#sidebar-box`, `#nav-bar` collapsed to 0 height but kept in layout as anchor
  (`#identity-box`, `#unified-extensions-button` stay as permission/extension anchors).
- [ ] `#navigator-toolbox:focus-within #nav-bar` → full bar (Ctrl+L escape hatch).
- [ ] Verify in dev profile: screenshot shows page edge to edge; Ctrl+L screenshot shows bar;
  notification permission prompt on a test page is visible. Commit.

### Task 4: Deck extension v1
**Files:** `extension/background.js`, `extension/deck.html`, `deck.css`, `deck.js`.
**Consumes:** Task 2 functions.
- [ ] background: track `lastFocusedAt` per normal window (`windows.onFocusChanged`);
  open/reuse one deck popup (`windows.create({type:"popup",url:"deck.html"})`) on startup and
  on toolbar/command `open-deck` (Ctrl+Shift+Space); deck `<title>LibreWolf Deck</title>`.
- [ ] deck: URL bar (suggestions via `mergeSuggestions`, Enter → `resolveInput` into target's
  active tab, Alt+Enter new tab); nav row back/fwd/reload/stop, zoom −/reset/+, screenshot
  (`tabs.captureVisibleTab` → download); tab list of target window (switch, close, middle-click close,
  drag reorder `tabs.move`, filter box, new tab, pinned first, audible/loading markers live via tab events);
  tools row: downloads (`downloads.search` recent 10, open/show), bookmarks search, settings
  (`about:preferences`, `about:addons` opened in target), extension launcher (list from
  `management.getAll` with popup pages where `browser_action.default_popup` is known via a small
  static map for uBlock/Sidebery/SingleFile, opened inside the deck).
- [ ] Verify in dev profile: open 3 tabs, drive each control, screenshot deck + main. Commit.

### Task 5: Look + i3 placement
- [ ] Deck theme per Global Constraints; i3 `for_window [title="^LibreWolf Deck$"] move to workspace 1`
  + split with pavucontrol (live judged). Add rule to `~/.config/i3/config`, `i3-msg reload`.
- [ ] Verify deck lands on ws 1 (Virtual-3-2) from the dev profile. Commit.

### Task 6: Install into the main profile (ONLY with the user present)
- [ ] `tools/install.sh`: symlink `chrome/` into main profile, copy xpi to its `extensions/`,
  set `xpinstall.signatures.required=false` in main `user.js`, disable GX Theme Styles.
  Requires a LibreWolf restart = cookie wipe → user decides first (add cookie exceptions?).
- [ ] Update `docs-consolidated/20-comrade-system.md` with the deck + undo line.
