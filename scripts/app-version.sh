#!/bin/sh
# The number of the next main build of the app: 1.0, 1.1 ... 1.9, 1.10, by itself and with no file
# to edit. It goes on from what the release page says now, so a build that never got there uses no
# number up. Built again from the same commit, an app keeps its number.
# Usage: scripts/app-version.sh <commit, 7 letters or more> <the page's notes> <the page's version file>
# Both are files and may be empty or missing: then this is the first numbered build.
set -eu
commit=$(printf %.7s "$1")
notes="$2"
file="$3"

number() { sed -n "s/$1/\\1/p" "$2" 2>/dev/null | head -n 1; }
in_notes=$(number '^Version 1\.\([0-9][0-9]*\)\..*$' "$notes")
in_file=$(number '^version=1\.\([0-9][0-9]*\)[[:space:]]*$' "$file")

if [ -n "$in_notes" ] && grep -q "from commit $commit" "$notes"; then
  echo "1.$in_notes"
  exit 0
fi
# The notes are written first: when putting up the files broke off, they are ahead.
last=-1
for n in $in_notes $in_file; do
  if [ "$n" -gt "$last" ]; then last=$n; fi
done
echo "1.$((last + 1))"
