@echo off
cd /d "%~dp0"
echo ============================================
echo   MARK3 Architecture Studio - Local Server
echo ============================================
echo.

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo Failed to install dependencies.
    pause
    exit /b 1
  )
)

echo Starting Vite dev server on http://localhost:5173 ...
call npm run dev -- --port 5173 --open
pause
