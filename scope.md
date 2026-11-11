# scope.md — LibreWolf Deck (page-only browser + separate control window)

> Append-only. Never edit or delete an entry; add a new dated entry when a
> decision changes. Style follows `~/builds/amd/shader-backdrop/HANDOFF.md`.
> Project root: `/home/comrade/builds/amd/librewolf-deck/` (comrade).

## 2026-11-11 — initial scope (agreed in chat, before implementation)

### Why
User: both browsers (Cromite on the Pixel, LibreWolf on comrade) "feel
cluttered with UI elements all the time"; wants something "more integrated
and looks a bit better". Desktop first; phone deliberately later.

### Decided
1. **Desktop only for now.** Cromite rebuild, WebView replacements
   (Mulch/Vanadium/Cromite SystemWebView) and a custom phone WebView browser
   are OUT of scope. WebView replacements only become relevant if a custom
   phone browser is ever built.
2. **Split the browser in two windows:**
   - **Main window = page only.** No menu bar, toolbars, tab strip or
     sidebar. Done with `userChrome.css` only.
   - **Control window ("deck")** = holds tabs, URL bar, nav buttons,
     settings, extension buttons, downloads etc. Firefox cannot detach its
     own toolbars, so the deck is a page of **our own WebExtension**,
     opened as a frameless popup window, driving the main window through
     the tabs/windows/history/bookmarks/downloads APIs.
3. **Deck lives on workspace 1** (output Virtual-3-2, portrait 1080x1920),
   next to Easy Effects + pavucontrol; it takes space from pavucontrol
   ("has way more space than it needs"). Placed by an i3 `for_window` rule
   on the deck's window title. Exact split judged live.
4. **No userChrome.js / autoconfig loader** (would need root files in
   `/usr/share/librewolf`, wiped by package updates). CSS + extension only.
5. **Look:** near-black, rounded, teal `#66FFE8` accents, red `#FF0062`
   active/loading. **GX Theme Styles extension gets disabled** (two themes
   fight); re-enable = one click.
6. **Phone remote = LAST phase**, only after the desktop deck works well:
   the deck is a web page, so the same UI can later steer the desktop
   browser from the Pixel via the existing native-messaging/MQTT bridge.

### Deck v1 feature list
- Tab list: switch, close, reorder, search, new tab; pinned tabs.
- URL/search bar with history + bookmark suggestions; opens in main window.
- Back / forward / reload / stop; zoom −/reset/+; screenshot.
- Downloads list (open, show in folder); bookmarks; history.
- Settings links (`about:preferences`, `about:addons`).
- Extension launcher: open other extensions' popup pages in the deck
  where they work standalone (uBlock, Sidebery, SingleFile expected).

### Known gaps / safety nets
- Some extensions only work through their real toolbar button → keep one
  tiny extensions button in the main window.
- Permission prompts + padlock anchor to the URL bar → keep an invisible
  anchor so prompts still appear.
- **Escape hatch:** Ctrl+L in the main window reveals the real nav bar
  (`:focus-within`), so the browser stays usable if the deck is closed or
  broken. Full undo = remove the `chrome/` symlink in the profile.

### Open (to verify during planning, not assumed)
- Unsigned extension persistence in LibreWolf 159
  (`xpinstall.signatures.required=false` vs AMO unlisted signing). The
  existing `shader-mp@homelab.local` is not in the installed list now —
  it was probably loaded temporarily.
- Which extension popups really work standalone.
- Keyboard focus jump to the deck (extension `commands` vs i3 binding).

### Phases
1. `userChrome.css` page-only main window + escape hatch + GX theme off.
2. Deck extension v1 (features above), popup window, i3 rule on ws 1.
3. Look/polish, judged live on screen.
4. (Later) phone remote for the deck.

## 2026-11-11 — unsigned-extension question, checked live

User remembers the shader-backdrop extension (`shader-mp@homelab.local`)
surviving restarts. Live profile state today: it is **not installed**
(absent from `extensions.json`; only a leftover UUID in prefs). All 21
installed extensions are AMO-signed (`signedState 2`); no
`xpinstall.signatures.required` override anywhere. So persistence of an
unsigned extension is still unproven, not a blocker: plan step 1 tests it
(LibreWolf honours `xpinstall.signatures.required=false`; fallback =
AMO "unlisted" signing via `web-ext sign` under marx161-cmd).

## 2026-11-11 (late) — phases 1–3 built + verified in a throwaway dev profile

- **Unsigned extension persists** (dev profile, `xpinstall.signatures.required=false`,
  XPI dropped into `<profile>/extensions/deck@homelab.local.xpi`): active after
  3 restarts. Open question closed.
- **Main profile change (user request, mid-session):** LibreWolf wiped cookies +
  site data on every close (`privacy.sanitize.sanitizeOnShutdown` default true,
  no exceptions). Main `user.js` now sets it false, keeps cookies/cache, and
  `browser.startup.page=3` (restore tabs). Not part of the deck, kept here because
  it was decided in this session.
- **New decision (not in the initial scope):** the deck's ☰ button toggles the real
  toolbar in the main window — extension sets an invisible `titlePreface` (U+200B),
  `userChrome.css` matches `:root[titlepreface="\200B"]`. Covers settings, the
  hamburger menu, extension buttons and permission UI without a userChrome.js loader.
- Extension popups: uBlock popup opens as its own small popup window (works);
  every extension with an options page gets an "options" button (opens as tab, works).
  Other popups (Sidebery etc.) via ☰ for now.
- i3: `for_window [title="LibreWolf Deck — LibreWolf$"] … move to workspace 1` added
  after the librewolf browser rule in `~/.config/i3/config`. Result on ws 1:
  Easy Effects 1000 px / pavucontrol 256 px / deck 628 px (screenshot-checked).
- NOT done yet: install into the main profile (Task 6) — needs the user present.
