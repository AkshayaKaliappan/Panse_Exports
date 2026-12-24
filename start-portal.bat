@echo off
title Panse Exports Management Portal - Launcher
echo ======================================================================
echo          PANSE EXPORTS MANAGEMENT PORTAL - SYSTEM LAUNCHER
echo ======================================================================

:: 1. Ensure MySQL Server on port 3306 is listening
echo [1/3] Checking MySQL Database Service (Port 3306)...
netstat -ano | findstr :3306 >nul
if %errorlevel% neq 0 (
  echo [WARNING] MySQL service is not running on port 3306.
  echo Please start the MySQL service or MySQL Workbench.
) else (
  echo MySQL Database service is running on port 3306.
)

:: 2. Start Backend API on port 5000
echo [2/3] Launching Node.js Backend API (Port 5000)...
start "Panse Exports - Backend Server" cmd /k "cd /d ""%~dp0backend"" && node src/server.js"
timeout /t 2 /nobreak >nul

:: 3. Start Frontend Client on port 5173
echo [3/3] Launching React Vite Frontend (Port 5173)...
start "Panse Exports - Frontend Application" cmd /k "cd /d ""%~dp0frontend"" && npm run dev"

echo.
echo ======================================================================
echo   Panse Exports Management Portal is starting up!
echo   Frontend URL: http://localhost:5173
echo   Backend URL:  http://localhost:5000
echo ======================================================================
timeout /t 3 >nul
start http://localhost:5173

