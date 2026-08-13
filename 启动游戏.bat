@echo off
chcp 65001 >nul
title NEON STRIKE 游戏启动器
cd /d "%~dp0"

echo.
echo   ==========================================
echo      NEON STRIKE  -  第一人称射击游戏
echo   ==========================================
echo.

rem 检查 Python 是否可用
where python >nul 2>nul
if errorlevel 1 (
    echo   [错误] 未检测到 Python，请先安装 Python：
    echo   https://www.python.org/downloads/
    echo.
    pause
    exit /b 1
)

rem 在独立窗口中启动游戏服务器（最小化）
start "NEON STRIKE Server" /min cmd /c "python -m http.server 8000"

rem 等待服务器就绪
timeout /t 1 /nobreak >nul

rem 打开浏览器
start "" "http://localhost:8000"

echo   浏览器已打开：http://localhost:8000
echo.
echo   · 关闭「NEON STRIKE Server」窗口即可停止游戏
echo   · 若页面没自动打开，请手动在浏览器输入上面的网址
echo.
pause
