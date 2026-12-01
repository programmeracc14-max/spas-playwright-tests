@echo off
chcp 65001 >nul
call "%~dp0scripts\launch.cmd" scripts\run.cjs %*
set "SPAS_EXIT=%errorlevel%"
pause
exit /b %SPAS_EXIT%
