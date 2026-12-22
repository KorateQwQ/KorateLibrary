@echo off
node.exe "%~dp0start.mjs"
if errorlevel 1 (
    pause
    exit /b 1
)
start "" "http://127.0.0.1:53174/"
