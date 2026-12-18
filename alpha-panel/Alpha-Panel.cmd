@echo off
rem Followoney - Alpha Tarama Paneli baslaticisi
rem 1) Yerel sunucuyu (sunucu.mjs) kucultulmus bir pencerede baslatir; o pencereyi kapatmak paneli durdurur.
rem 2) Paneli Edge (yoksa Chrome) uygulama penceresinde, o da yoksa varsayilan tarayicida acar.
rem Yalniz okur: emir, anahtar, imza yok. Yazdigi tek yer mum onbellegidir: veri\alpha_panel
setlocal
cd /d "%~dp0"
if "%ALPHA_PANEL_PORT%"=="" set "ALPHA_PANEL_PORT=8070"
set "URL=http://127.0.0.1:%ALPHA_PANEL_PORT%"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden kurup tekrar deneyin.
  pause
  exit /b 1
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=4)?0:1)" >nul 2>nul
if errorlevel 1 (
  echo Node.js surumu eski. Panel icin 22.4 ya da daha yenisi gerekir: https://nodejs.org
  pause
  exit /b 1
)

powershell -NoProfile -Command "try { (New-Object Net.Sockets.TcpClient('127.0.0.1',%ALPHA_PANEL_PORT%)).Close(); exit 0 } catch { exit 1 }" >nul 2>nul
if errorlevel 1 (
  start "Alpha Tarama Paneli sunucusu" /min node "%~dp0sunucu.mjs"
  ping -n 4 127.0.0.1 >nul
)

where msedge >nul 2>nul
if not errorlevel 1 ( start "" msedge --app=%URL% & exit /b 0 )
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" ( start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%URL% & exit /b 0 )
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" ( start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%URL% & exit /b 0 )
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" ( start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%URL% & exit /b 0 )
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" ( start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" --app=%URL% & exit /b 0 )
start "" %URL%
exit /b 0
