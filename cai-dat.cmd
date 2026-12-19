@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo === Cai dat cho giao vien (chi lam 1 lan) ===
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
node scripts\setup.mjs
if errorlevel 1 ( echo Loi khi cau hinh. Chup man hinh nay gui cho nguoi ho tro. & pause & exit /b 1 )
echo.
echo === XONG ===
echo 1. Thoat han Claude Desktop (ca bieu tuong o khay he thong) roi mo lai.
echo 2. Tu gio chi can mo icon "Edge Robot" tren Desktop, dang nhap trang robot 1 lan, roi chat voi Claude.
pause
