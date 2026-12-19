@echo off
rem Run ONCE. Creates a desktop shortcut "Edge Robot" and sets the MCP env vars.
rem After that: just open "Edge Robot" from the desktop. No more cmd.
setlocal
set "PORT=9333"
set "PROFILE=%LOCALAPPDATA%\EdgeRobot"
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" (echo Khong tim thay Microsoft Edge. & pause & exit /b 1)

powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Edge Robot.lnk'); $s.TargetPath='%EDGE%'; $s.Arguments='--remote-debugging-port=%PORT% --user-data-dir=\"%PROFILE%\" https://ide.mblock.cc/ https://vinci.matatastudio.com/ https://makecode.microbit.org/'; $s.IconLocation='%EDGE%'; $s.Save()"
if errorlevel 1 (echo Tao shortcut that bai. & pause & exit /b 1)

setx MBLOCK_CDP_URL  http://127.0.0.1:%PORT% >nul
setx VINCI_CDP_URL   http://127.0.0.1:%PORT% >nul
setx MAKECODE_CDP_URL http://127.0.0.1:%PORT% >nul

echo.
echo Xong! Tren Desktop co icon "Edge Robot". Tu gio chi can mo icon nay.
echo Lan dau: dang nhap mBlock/Vinci trong cua so do (ho so rieng, duoc giu lai).
echo Hay KHOI DONG LAI Claude Desktop / Claude Code de nhan cau hinh moi.
pause
