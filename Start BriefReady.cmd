@echo off
setlocal
cd /d "%~dp0"
set "BRNODE=node.exe"
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "BRNODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
"%BRNODE%" -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 or later from nodejs.org and try again.
 pause
 exit /b 1
)
echo Keep this window open. Open http://127.0.0.1:43871/ in your browser.
echo Press Ctrl+C to stop BriefReady.
"%BRNODE%" server.cjs
pause
