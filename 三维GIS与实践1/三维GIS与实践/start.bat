@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ========================================
echo   正在启动本地服务器 (端口 3000)...
echo ========================================
echo.

:: 尝试 Python
where python >nul 2>nul
if %errorlevel% == 0 (
    echo 使用 Python 启动服务器...
    start "" "http://localhost:3000"
    python -m http.server 3000
    goto end
)

:: 尝试 py (Windows 官方安装器常用)
where py >nul 2>nul
if %errorlevel% == 0 (
    echo 使用 Py 启动服务器...
    start "" "http://localhost:3000"
    py -m http.server 3000
    goto end
)

:: 尝试 Node.js
where node >nul 2>nul
if %errorlevel% == 0 (
    echo 使用 Node.js 启动服务器...
    start "" "http://localhost:3000"
    node -e "const h=require('http'),f=require('fs'),p=require('path');h.createServer((q,r)=>{let u=q.url=='/'?'/index.html':q.url;let fp=p.join('.',u);fs.readFile(fp,(e,d)=>{if(e){r.writeHead(404);r.end('Not Found');}else{r.writeHead(200);r.end(d);}})}).listen(3000,()=>console.log('Server running at http://localhost:3000'));"
    goto end
)

:: 尝试 PowerShell
where powershell >nul 2>nul
if %errorlevel% == 0 (
    echo 使用 PowerShell 启动服务器...
    start "" "http://localhost:3000"
    powershell -Command "& {$l=New-Object System.Net.HttpListener;$l.Prefixes.Add('http://localhost:3000/');$l.Start();while($l.IsListening){$c=$l.GetContext();$r=$c.Response;$p='.'+$c.Request.RawUrl;if($p -eq './'){$p='./index.html'}try{$b=[System.IO.File]::ReadAllBytes($p);$r.ContentLength64=$b.Length;$r.OutputStream.Write($b,0,$b.Length)}catch{$r.StatusCode=404}$r.Close()}}"
    goto end
)

echo.
echo [错误] 未找到可用的服务器工具！
echo 请确保已安装 Python 或 Node.js，并添加到系统环境变量。
echo.
pause

:end
pause
