#!/usr/bin/env bash
# DESC: Throwaway LibreWolf dev profile for librewolf-deck (main profile never touched)
# ARGS: start | stop | build
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROF="${XDG_CACHE_HOME:-$HOME/.cache}/librewolf-deck-dev"
XPI="$PROF/extensions/deck@homelab.local.xpi"
export DISPLAY=${DISPLAY:-:0}

build() {
  mkdir -p "$PROF/extensions"
  (cd "$ROOT/extension" && rm -f "$XPI.tmp" && zip -qr "$XPI.tmp" . -x '*.swp') && mv "$XPI.tmp" "$XPI"
  ln -sfn "$ROOT/chrome" "$PROF/chrome"
  cat > "$PROF/user.js" <<'P'
user_pref("xpinstall.signatures.required", false);
user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);
user_pref("browser.startup.page", 3);
user_pref("privacy.sanitize.sanitizeOnShutdown", false);
user_pref("extensions.autoDisableScopes", 0);
user_pref("extensions.enabledScopes", 15);
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("sidebar.verticalTabs", true);
user_pref("sidebar.visibility", "hide-sidebar");
user_pref("devtools.chrome.enabled", true);
user_pref("devtools.debugger.remote-enabled", true);
P
}
case "${1:-start}" in
  build) build ;;
  start) build
    nohup librewolf --profile "$PROF" --no-remote --class librewolf-deck-dev "${@:2}" >"$PROF/run.log" 2>&1 &
    echo "started pid $!" ;;
  stop) pkill -f -- "--profile $PROF" && echo stopped || echo "not running"
    for i in $(seq 20); do pgrep -f -- "--profile $PROF" >/dev/null || break; sleep 0.5; done ;;
esac
