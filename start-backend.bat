@echo off
title Panse Exports - Backend Server
cd /d "%~dp0backend"
echo ====================================================
echo   STARTING PANSE EXPORTS BACKEND API (Port 5000)
echo ====================================================
node src/server.js
pause

