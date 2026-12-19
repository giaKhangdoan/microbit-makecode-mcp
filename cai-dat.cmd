@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo === Cai dat MCP cho giao vien ===
where node >nul 2>nul
if errorlevel 1 (
  echo Chua co Node.js. Hay cai ban LTS tai https://nodejs.org roi chay lai file nay.
  start https://nodejs.org
  pause
  exit /b 1
)
echo Dang cai thu vien (cho 1-2 phut)...
call npm install
if errorlevel 1 ( echo Loi khi cai thu vien. Chup man hinh nay gui cho nguoi ho tro. & pause & exit /b 1 )
call npm run build
if errorlevel 1 ( echo Loi khi build. Chup man hinh nay gui cho nguoi ho tro. & pause & exit /b 1 )
echo.
echo === XONG. Sao chep doan cau hinh duoi day (tu dau { den dau } cuoi) ===
echo.
node scripts\print-config.mjs
echo.
echo Buoc tiep theo: xem file HUONG-DAN.md muc "Dan cau hinh vao Claude Desktop".
pause
