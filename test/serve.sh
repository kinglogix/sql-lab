#!/bin/bash
# Start a local server for site/ on port $1 (default 8765) if not already running.
PORT=${1:-8765}
cd /home/claude/sqlapp/site
if ! curl -s -o /dev/null http://localhost:$PORT/index.html; then (python3 -m http.server $PORT >/dev/null 2>&1 &); sleep 1.5; fi
