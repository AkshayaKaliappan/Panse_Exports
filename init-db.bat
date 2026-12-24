@echo off
title Panse Exports - Database Setup
cd /d "%~dp0"
echo ====================================================
echo   PANSE EXPORTS - DATABASE INITIALIZATION
echo ====================================================

:: Ensure MySQL is running on 3307
netstat -ano | findstr :3307 >nul
if %errorlevel% neq 0 (
  echo Starting MySQL instance on port 3307...
  start "Panse Exports - MySQL Database" /min "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe" --port=3307 --datadir="%~dp0mysql-data" --pid-file="%~dp0mysql-data\mysql.pid" --mysqlx=0 --console
  timeout /t 4 /nobreak >nul
)

cd /d "%~dp0backend"
echo 1. Generating Prisma Client...
call npx prisma generate
echo 2. Pushing Prisma schema to MySQL database...
call npx prisma db push
echo 3. Seeding Initial and Demo accounts...
node prisma/seed.js
echo.
echo Database setup completed successfully!
pause
