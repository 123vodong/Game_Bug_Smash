@echo off
setlocal
set "browser=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" set "browser=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%browser%" set "browser=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" (
  echo Chrome or Edge was not found.
  pause
  exit /b 1
)
start "" "%browser%" "--user-data-dir=%TEMP%\bug-smash-practice-browser" --allow-file-access-from-files "%~dp0tools\vfx-lab\cleaner\index.html"
