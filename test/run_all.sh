#!/bin/bash
# Run every suite and report honestly. Usage: test/run_all.sh [out-dir]   (safe to re-run: finished suites are skipped)
# Exit code is the number of failing suites. Refuses to start if something else already holds a test port,
# because a leftover server makes tests check the wrong build.
cd "$(dirname "$0")/.." || exit 99
OUT=${1:-/tmp/sqllab-tests}; mkdir -p "$OUT"; S="$OUT/_summary.txt"; touch "$S"
for port in 8650 8651; do
  if curl -s -o /dev/null -m 2 "http://localhost:$port/"; then echo "Port $port is already in use: stop that server first."; exit 98; fi
done
./test/serve.sh >/dev/null 2>&1
for t in test/*.py; do
  name=$(basename "$t"); case $name in kb_sim*|ac.py) continue;; esac
  grep -q "playwright\|def main" "$t" || continue
  grep -q "^$name " "$S" && continue
  timeout 900 python3 "$t" >"$OUT/$name.log" 2>&1; code=$?   # save the code first: any $(...) in the echo would reset it
  echo "$name rc=$code" >>"$S"
done
for n in test/*.js concepts/worlds/games/verify.js; do
  name=$(basename "$n"); grep -q "^$name " "$S" && continue
  node "$n" >"$OUT/$name.log" 2>&1; code=$?; echo "$name rc=$code" >>"$S"
done
bad=$(grep -vc " rc=0$" "$S"); echo "$(grep -c " rc=" "$S") suites, $bad failing"; grep -v " rc=0$" "$S"; exit "$bad"
