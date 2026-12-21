@echo off
setlocal
node.exe "%~dp0run.mjs"
if errorlevel 1 (
    pause
    exit /b 1
)
start "" "%~dp0index.html"
