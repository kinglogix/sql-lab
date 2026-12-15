#!/bin/bash
cd "$(dirname "$0")"
python3 start.py || { echo; echo "Python 3 is needed: get it free from https://www.python.org/downloads/"; read -p "Press Enter to close"; }
