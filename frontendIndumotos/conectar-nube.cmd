@echo off
cd /d "%~dp0"
echo Conectando la web local a la API en la nube (Render)...
set "DOCKER=docker"
where docker >nul 2>&1 || set "DOCKER=%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin\docker.exe"
"%DOCKER%" network inspect indumotos_shared >nul 2>&1 || "%DOCKER%" network create indumotos_shared
"%DOCKER%" compose -f compose.yaml -f web-con-render.yaml up -d --build
if errorlevel 1 (
  echo.
  echo No se pudo encender. Revisa que Docker Desktop este abierto.
  pause
  exit /b 1
)
echo.
echo Listo. Abriendo http://127.0.0.1:4200
start "" http://127.0.0.1:4200
timeout /t 8
