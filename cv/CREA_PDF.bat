@echo off
set "CHROME=C:\Program Files\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" (
  echo Chrome non trovato. Apri cv.html con Chrome, Ctrl+P, "Salva come PDF", margini: nessuno.
  pause
  exit /b 1
)
"%CHROME%" --headless=new --disable-gpu --no-pdf-header-footer --virtual-time-budget=8000 --print-to-pdf="%~dp0..\Leonardo_Cofone_CV.pdf" "%~dp0cv.html"
echo.
echo Fatto: Leonardo_Cofone_CV.pdf aggiornato.
pause
