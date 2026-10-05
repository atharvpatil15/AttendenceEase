@echo off
title AttendEase - Student Attendance Management System
color 0A

echo =======================================================
echo          AttendEase Attendance Management System
echo =======================================================
echo.
echo [*] Checking Node.js environment...
node -v >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Node.js is not installed or not found in PATH!
    echo Please install Node.js v20+ or v24+ from https://nodejs.org
    pause
    exit /b 1
)

echo [*] Checking project dependencies...
if not exist "backend\node_modules\" (
    echo [*] Installing backend dependencies...
    call npm run install:all
    if %errorlevel% neq 0 (
        color 0C
        echo [ERROR] Dependency installation failed!
        pause
        exit /b 1
    )
)

echo [*] Initializing database and starting server...
echo [*] Web Application will be available at: http://localhost:5000
echo.

start "" "http://localhost:5000"
npm start
