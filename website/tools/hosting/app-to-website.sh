#!/bin/bash
# Puts the newest Android app on movenwow.com, so that visitors and the app's Update button get it from
# there and never see where it was built: movenwow.apk, then movenwow-version.txt, the text about it.
# Each goes up under another name and takes its place only when it is complete, so nobody ever gets half
# a file; while an upload fails, the last good app stays. Afterwards: website/tools/hosting/check-website-app.sh.
# Usage: website/tools/hosting/app-to-website.sh <apk> <its version text> [if-missing]
#   if-missing: does nothing when the hosting has an app already.
# Needs FTP_HOST, FTP_USER, LFTP_PASSWORD, and PUBLIC_DIR (the public folder).
set -euo pipefail
apk=$1 about=$2
here=$(cd "$(dirname "$0")" && pwd)
# No folder is guessed: other websites live on the same hosting.
if ! [[ "$PUBLIC_DIR" =~ ^[A-Za-z0-9_-][A-Za-z0-9._-]*(/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$ ]]; then
  echo "::error::HOSTING_PUBLIC_DIR is missing or not like public_html/movenwow."
  exit 1
fi

want() { sed -n "s/^$1=//p" "$about"; }
sha=$(want sha256)
if [ "$(sha256sum "$apk" | cut -d' ' -f1)" != "$sha" ] || [ "$(stat -c %s "$apk")" != "$(want size)" ]; then
  echo "::error::$about is not about $apk: nothing was uploaded."
  exit 1
fi

work=$(mktemp -d)
if [ "${3:-}" = if-missing ]; then
  "$here/hosting.sh" "cls -1 \"$PUBLIC_DIR\"" > "$work/there.txt"
  if grep -q '/movenwow\.apk$\|^movenwow\.apk$' "$work/there.txt" && grep -q 'movenwow-version\.txt$' "$work/there.txt"; then
    echo "The hosting has an app already."
    exit 0
  fi
fi

"$here/hosting.sh" "
  put -O \"$PUBLIC_DIR\" \"$apk\" -o movenwow.apk
  put -O \"$PUBLIC_DIR\" \"$about\" -o movenwow-version.txt"
