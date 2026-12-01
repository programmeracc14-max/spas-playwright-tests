@echo off
chcp 65001 >nul
call "%~dp0scripts\launch.cmd" scripts\start-site.cjs
set "SPAS_EXIT=%errorlevel%"
pause
exit /b %SPAS_EXIT%
