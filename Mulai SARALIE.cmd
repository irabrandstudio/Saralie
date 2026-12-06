@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js dibutuhkan untuk menjalankan demo lokal.
  pause
  exit /b 1
)
echo SARALIE - http://127.0.0.1:8770/
echo Tutup jendela ini untuk menghentikan server yang dimulai di sini.
node server.js
if errorlevel 1 pause
