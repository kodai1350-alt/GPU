@echo off
chcp 65001 > nul
title GPU Price & Benchmark Tracker
cd /d "%~dp0"
echo ====================================================
echo   GPU Price ^& Benchmark Tracker を起動しています...
echo ====================================================
start "" http://localhost:3456
node server.js
pause
