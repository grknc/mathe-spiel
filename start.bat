@echo off
title Mathe-Spiel v2 Starter
color 0A

echo ============================================
echo   Mathe-Spiel v2 - Deutsches Einmaleins
echo ============================================
echo.

echo [1/4] Python-Pakete installieren...
pip install -r requirements.txt --quiet
if errorlevel 1 (
    echo FEHLER: pip install fehlgeschlagen!
    pause
    exit /b 1
)

echo [2/4] Node-Pakete installieren...
cd frontend
call npm install --silent
if errorlevel 1 (
    echo FEHLER: npm install fehlgeschlagen!
    pause
    exit /b 1
)
cd ..

echo [3/4] Backend starten (Port 5000)...
start "Backend - Flask" cmd /k "cd /d %~dp0backend && python app.py && pause"
timeout /t 2 /nobreak >nul

echo [4/4] Frontend starten (Port 3000)...
start "Frontend - Vite" cmd /k "cd /d %~dp0frontend && npm run dev"
timeout /t 3 /nobreak >nul

echo.
echo ============================================
echo   FERTIG! Browser oeffnet sich gleich...
echo   Backend:  http://localhost:5000
echo   Frontend: http://localhost:3000
echo ============================================
echo.
echo Druecke eine Taste um den Browser zu oeffnen...
pause >nul

start http://localhost:3000
