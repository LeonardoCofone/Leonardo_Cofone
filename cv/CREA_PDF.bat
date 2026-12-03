@echo off
set "CHROME=C:\Program Files\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" (
  echo Chrome non trovato. Apri cv.html con Chrome, Ctrl+P, "Salva come PDF", margini: nessuno.
  pause
  exit /b 1
)
"%CHROME%" --headless=new --disable-gpu --no-pdf-header-footer --virtual-time-budget=8000 --print-to-pdf="%~dp0..\Leonardo_Cofone_CV.pdf" "%~dp0cv.html"
if exist "%~dp0telefono.txt" (
  python "%~dp0crea_privato.py"
  "%CHROME%" --headless=new --disable-gpu --no-pdf-header-footer --virtual-time-budget=8000 --print-to-pdf="%~dp0Leonardo_Cofone_CV_privato.pdf" "%~dp0_privato.html"
  del "%~dp0_privato.html"
)
echo.
echo Fatto: Leonardo_Cofone_CV.pdf (pubblico, senza telefono) e cv\Leonardo_Cofone_CV_privato.pdf (con telefono).
pause
