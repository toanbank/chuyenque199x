@echo off
cd /d "%~dp0"
start "" http://localhost:1990/quan-tri.html
node cong-cu\chay-thu.mjs
pause
