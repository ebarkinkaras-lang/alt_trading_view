@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

title OpenTradingView

where node >nul 2>&1
if errorlevel 1 (
    echo [HATA] Node.js bulunamadi.
    echo Lutfen https://nodejs.org/ adresinden Node.js 18+ ^(LTS^) surumunu indirip kurun.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [HATA] npm bulunamadi. Lutfen Node.js kurulumunu kontrol edin.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Bagimliliklar yukleniyor ^(npm install^)...
    call npm install
    if errorlevel 1 (
        echo [HATA] npm install basarisiz oldu.
        pause
        exit /b 1
    )
)

echo OpenTradingView baslatiliyor: http://localhost:5173
echo Durdurmak icin bu pencerede Ctrl+C tuslarina basin.
start "" /b cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:5173"
call npm run dev -- --port 5173

if errorlevel 1 (
    echo.
    echo [HATA] Sunucu beklenmedik sekilde durdu.
    pause
)
