@echo off
node.exe "%~dp0open.mjs" --compare -Port 8786 %*
if errorlevel 1 pause
