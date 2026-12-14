@echo off
rem Followoney aggr - yerel masaustu uygulamasi baslaticisi
rem 1) Yerel sunucuyu (sunucu.mjs) kucultulmus bir pencerede baslatir; o pencereyi kapatmak sunucuyu durdurur.
rem 2) aggr'i Edge (yoksa Chrome) uygulama penceresinde acar: adres cubugu yok, kendi simgesiyle.
rem 3) Ilk calistirmada Masaustu'ne "Followoney aggr" kisayolu olusturur.
setlocal
cd /d "%~dp0"
set "URL=http://127.0.0.1:8060"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden kurup tekrar deneyin.
  pause
  exit /b 1
)

powershell -NoProfile -Command "try { (New-Object Net.Sockets.TcpClient('127.0.0.1',8060)).Close(); exit 0 } catch { exit 1 }" >nul 2>nul
if errorlevel 1 (
  start "Followoney aggr sunucusu" /min node "%~dp0sunucu.mjs"
  ping -n 3 127.0.0.1 >nul
)

set "KISAYOL=0"
powershell -NoProfile -Command "if (Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Followoney aggr.lnk')) { exit 0 } else { exit 1 }" >nul 2>nul
if errorlevel 1 set "KISAYOL=1"
if "%KISAYOL%"=="1" (
  powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Followoney aggr.lnk')); $s.TargetPath='%~dp0Followoney-aggr.cmd'; $s.WorkingDirectory='%~dp0'; $s.IconLocation='%~dp0simge.ico'; $s.WindowStyle=7; $s.Save()" >nul 2>nul
)

where msedge >nul 2>nul
if not errorlevel 1 ( start "" msedge --app=%URL% & exit /b 0 )
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" ( start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%URL% & exit /b 0 )
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" ( start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%URL% & exit /b 0 )
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" ( start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%URL% & exit /b 0 )
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" ( start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" --app=%URL% & exit /b 0 )
start "" %URL%
exit /b 0
