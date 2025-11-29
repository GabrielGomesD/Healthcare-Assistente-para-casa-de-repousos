@echo off
setlocal enableextensions

rem Resolve important paths
set "SCRIPT_DIR=%~dp0"
set "PROJECT_DIR=%SCRIPT_DIR%"
if not exist "%PROJECT_DIR%\backend\app.py" (
    echo Nao foi possivel localizar o projeto em "%PROJECT_DIR%".
    pause
    exit /b 1
)

pushd "%PROJECT_DIR%"

rem Ativa ambiente virtual (prefere .venv compartilhada, senao usa venv local)
if exist "%SCRIPT_DIR%\.venv\Scripts\activate.bat" (
    call "%SCRIPT_DIR%\.venv\Scripts\activate.bat"
) else if exist "venv\Scripts\activate.bat" (
    call "venv\Scripts\activate.bat"
) else (
    echo Aviso: ambiente virtual nao encontrado, usando Python global.
)

rem Exporta variaveis para o Flask localizar o pacote backend
set "FLASK_APP=backend.app"
set "FLASK_ENV=development"
set "PYTHONPATH=%PROJECT_DIR%;%PYTHONPATH%"

echo Iniciando servidor Flask...
python -m flask run

popd
pause
