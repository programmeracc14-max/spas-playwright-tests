@echo off
setlocal
cd /d "%~dp0.."
set "SPAS_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if exist "%SPAS_NODE%" goto run
set "SPAS_NODE="
for /f "delims=" %%P in ('where node.exe 2^>nul') do if not defined SPAS_NODE set "SPAS_NODE=%%P"
if defined SPAS_NODE goto run
echo Node.js is not found. See README.md.
exit /b 1
:run
"%SPAS_NODE%" %*
exit /b %errorlevel%
