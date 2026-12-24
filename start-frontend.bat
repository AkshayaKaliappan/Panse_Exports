@echo off
title Panse Exports - Frontend App
cd /d "%~dp0frontend"
echo ====================================================
echo   STARTING PANSE EXPORTS FRONTEND (Port 5173)
echo ====================================================
npm run dev
pause

