#!/bin/bash
# Downloads the app from the live website as a visitor and as the app's Update button do, and checks that it
# is complete, that no other address shows on the way, and that a broken download can go on.
# Usage: SITE=https://movenwow.com website/tools/hosting/check-website-app.sh [<the version text it has to have>]
set -euo pipefail
work=$(mktemp -d)
ask() { curl -sS --retry 3 --max-time 300 -A MoveNWow "$@"; }

ask --fail "$SITE/movenwow-version.txt" -o "$work/about.txt"
cat "$work/about.txt"
if [ -n "${1:-}" ] && ! cmp "$1" "$work/about.txt"; then
  echo "::error::$SITE/movenwow-version.txt is not the text that was just uploaded."
  exit 1
fi
sha=$(sed -n 's/^sha256=//p' "$work/about.txt")
for address in movenwow.apk app; do
  # /app gives the file to Android and a page to everyone else, so ask as an Android TV does.
  code=$(ask -A 'Mozilla/5.0 (Linux; Android TV) MoveNWow' -D "$work/head.txt" -o "$work/$address" -w '%{http_code}' "$SITE/$address")
  tr -d '\r' < "$work/head.txt"
  if [ "$code" != 200 ] || [ "$(sha256sum "$work/$address" | cut -d' ' -f1)" != "$sha" ]; then
    echo "::error::$SITE/$address does not give the app that movenwow-version.txt is about (answer $code)."
    exit 1
  fi
  if grep -i -E 'github|^location:' "$work/head.txt"; then
    echo "::error::$SITE/$address shows another address."
    exit 1
  fi
done
code=$(ask -r 1000-1999 -o "$work/piece" -w '%{http_code}' "$SITE/movenwow.apk")
if [ "$code" != 206 ] || ! cmp "$work/piece" <(tail -c +1001 "$work/app" | head -c 1000); then
  echo "::error::$SITE cannot go on with a broken download (answer $code)."
  exit 1
fi
echo "::notice title=App on the website::$(sed -n 's/^version=//p' "$work/about.txt") at $SITE/app"
