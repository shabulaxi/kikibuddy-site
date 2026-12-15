@echo off
cd /d "%~dp0"
set "PORT=5186"
node scripts/preview.mjs
pause
