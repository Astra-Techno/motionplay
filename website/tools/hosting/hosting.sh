#!/bin/bash
# Runs lftp commands on the hosting of movenwow.com, always encrypted. Used by the workflows that upload.
# Needs FTP_HOST, FTP_USER and LFTP_PASSWORD. Usage: website/tools/hosting/hosting.sh '<lftp commands>'
set -euo pipefail
lftp -c "
  set cmd:fail-exit yes
  set net:max-retries 5
  set net:timeout 30
  set ftp:ssl-force yes
  set ftp:ssl-protect-data yes
  set ssl:verify-certificate yes
  set ssl:ca-file /etc/ssl/certs/ca-certificates.crt
  set xfer:use-temp-file yes
  open --env-password -u \"$FTP_USER\" \"$FTP_HOST\"
  $1"
