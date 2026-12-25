@echo off
setlocal
node "%~dp0preview.mjs" %*
if errorlevel 1 pause
