@echo off
cd /d "%~dp0"
where py >nul 2>nul && (py -3 start.py) || (python start.py)
if errorlevel 1 (echo. & echo Python 3 is needed: get it free from https://www.python.org/downloads/ & pause)
