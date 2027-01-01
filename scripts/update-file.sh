#!/bin/sh
# The small text file beside an APK on a release page, read by the app's Update button
# (android/.../UpdateInfo.java) and by the website (website/server/app/AppVersion.php). Apps compare
# only the build time; the version, such as 1.4, is for people.
# Usage: scripts/update-file.sh <apk> <build time in seconds> [<version>]
set -eu
echo "build=$2"
echo "size=$(wc -c < "$1" | tr -d ' ')"
echo "sha256=$(sha256sum "$1" | cut -d' ' -f1)"
if [ -n "${3:-}" ]; then echo "version=$3"; fi
