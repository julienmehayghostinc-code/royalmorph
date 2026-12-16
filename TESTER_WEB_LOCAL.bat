@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  python tester_web.py
) else (
  py -3 tester_web.py
)
pause
