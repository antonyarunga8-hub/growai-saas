#!/usr/bin/env bash
# Runs a command and, if it fails, repeats the end of its output as a GitHub annotation, so the reason is readable on the pull request.
set -uo pipefail
log=$(mktemp)
"$@" 2>&1 | tee "$log"
code=${PIPESTATUS[0]}
if [ "$code" != 0 ]; then
  text=$(grep -aE "error|Error|FAILED|Exception|Missing|warning •|What went wrong|Expected|Actual|Which" -A2 "$log" | tail -c 9000; echo "=== end of output"; tail -n 40 "$log" | tail -c 5000)
  text=${text//'%'/'%25'}; text=${text//$'\r'/}; text=${text//$'\n'/'%0A'}
  echo "::error title=${*:1:3}::${text}"
fi
exit "$code"
