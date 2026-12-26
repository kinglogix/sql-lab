#!/bin/bash
# Serve THIS checkout's site/ on port $1 (default 8765). A server left over from another copy is replaced.
PORT=${1:-8765}
cd "$(dirname "$(readlink -f "$0")")/../site"
for p in $(pgrep -f "http.server $PORT"); do [ "$(readlink /proc/$p/cwd)" = "$PWD" ] || kill $p; done; sleep .2
if ! curl -s -o /dev/null http://localhost:$PORT/index.html; then (python3 -m http.server $PORT >/dev/null 2>&1 &); sleep 1.5; fi
