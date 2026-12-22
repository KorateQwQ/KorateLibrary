@echo off
setlocal
set "app=%~dp0..\..\.vissandbox\rune-reveal\play\RunePlaqueReveal.exe"
if /i "%~1"=="--smoke" (
    "%app%" --smoke
    exit /b
)
if exist "%app%" (
    "%app%"
) else (
    node "%~dp0run.mjs" --play
)
if errorlevel 1 (
    echo Preview failed. See the build output or the error.log next to RunePlaqueReveal.exe.
    pause
    exit /b 1
)
