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
  limit=900; case $name in pictures_pace.py) limit=2700;; esac   # 58 pictures tapped through at six screen sizes
  timeout $limit python3 "$t" >"$OUT/$name.log" 2>&1; code=$?   # save the code first: any $(...) in the echo would reset it
  # some older suites print failures without exiting non-zero, so read what they printed too
  if [ "$code" = 0 ] && grep -qE "^FAIL +[^:]|^FAIL:|(^|[^0-9])[1-9][0-9]* failure\(s\)" "$OUT/$name.log"; then code=printed-failure; fi
  note=""; grep -qE "sys\.exit|SystemExit|assert |failure\(s\)" "$t" || note=" (prints only: proves nothing by itself)"
  echo "$name rc=$code$note" >>"$S"
done
for n in test/*.js concepts/worlds/games/verify.js; do
  name=$(basename "$n"); grep -q "^$name " "$S" && continue
  node "$n" >"$OUT/$name.log" 2>&1; code=$?; echo "$name rc=$code" >>"$S"
done
bad=$(grep -vcE " rc=0( |$)" "$S"); echo "$(grep -c " rc=" "$S") suites, $bad failing"; grep -vE " rc=0( |$)" "$S"; echo "$(grep -c "prints only" "$S") of them only print observations"; exit "$bad"
