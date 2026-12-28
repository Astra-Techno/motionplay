#!/bin/sh
# The small text file beside an APK on a release page, read by the app's Update button
# (android/.../UpdateInfo.java). Usage: scripts/update-file.sh <apk> <build time in seconds>
set -eu
echo "build=$2"
echo "size=$(wc -c < "$1" | tr -d ' ')"
echo "sha256=$(sha256sum "$1" | cut -d' ' -f1)"
