@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ntr.ps1" %*
exit /b %ERRORLEVEL%
