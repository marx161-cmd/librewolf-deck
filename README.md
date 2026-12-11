# LibreWolf Deck

LibreWolf with the page only: `chrome/userChrome.css` strips the main window down to the web page, and a
WebExtension (`extension/`, MV2) opens a separate **deck** window that holds the tabs, URL bar, navigation,
history, bookmarks and downloads, and drives the last-focused browser window. Made for an i3 desktop
(the deck window is titled `LibreWolf Deck` so a window rule can park it). Ctrl+L in the main window brings
the real nav bar back.

- Pure logic in `extension/lib/` is tested with `npm test` (`node --test tests/*.test.mjs`).
- `tools/dev-profile.sh start|stop|build` runs it in a throwaway profile.
- `scope.md` / `PLAN.md` — decisions and the build plan.

Licence: GPL-3.0-or-later. Proof of concept, not maintained.
