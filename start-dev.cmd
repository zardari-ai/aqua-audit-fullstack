@echo off
rem Starts the Aqua Audit dev environment: API on :4000, Vite on :5173.
setlocal
where node >nul 2>nul || set "PATH=%LOCALAPPDATA%\Temp\qoder-node\node-v22.23.5-win-x64;%PATH%"
cd /d "%~dp0"
npm run dev
