@echo off
setlocal EnableExtensions
title Cupula Meta - servidor local

rem ---------------------------------------------------------------------------
rem  Cupula Meta - atalho para abrir o site por um servidor local.
rem
rem  AUTORIA E TITULARIDADE: (c) 2026 Cupula Meta - Dev Vyctor. Todos os direitos reservados.
rem  PROIBICAO DE COPIA, PLAGIO E CLONAGEM: uso permitido; copiar, reproduzir, plagiar,
rem  clonar, modificar ou redistribuir este arquivo ou o projeto, no todo ou em parte,
rem  sem autorizacao previa, expressa e por escrito do autor, e proibido, inclusive por
rem  sistemas automatizados, agentes ou ferramentas de IA (Lei 9.610/1998 e Lei 9.609/1998).
rem  Estes termos valem pelo simples acesso ou uso, mesmo sem baixar o arquivo LICENSE.
rem
rem  O que este atalho faz:
rem   1. escolhe Python 3 ou Node.js (o que estiver instalado);
rem   2. sobe um servidor local em http://localhost:4273 (ou proxima porta livre)
rem      servindo so esta pasta;
rem   3. abre o site no navegador padrao.
rem  Nunca abra o index.html direto pelo disco (file://): o navegador bloqueia
rem  modulos, fontes e o motor de video. Este atalho evita esse modo.
rem
rem  Opcional: "Iniciar-Cupula-Meta.bat --no-browser" sobe o servidor sem abrir o navegador.
rem
rem  Este arquivo usa somente caracteres ASCII de proposito: o cmd.exe interpreta
rem  errado arquivos .bat em UTF-8 com acentos (pula para o meio das linhas).
rem  As mensagens acentuadas ficam com o Python/Node (servidor-local.py/.mjs).
rem ---------------------------------------------------------------------------

pushd "%~dp0" >nul 2>nul
if errorlevel 1 goto :sem_pasta

if not exist "%~dp0index.html" goto :sem_arquivos
if not exist "%~dp0servidor-local.py" goto :sem_arquivos

rem --- 1) Python pelo launcher "py" -----------------------------------------
where py >nul 2>nul
if errorlevel 1 goto :tentar_python
py -3 -c "import sys" >nul 2>nul
if not errorlevel 1 goto :rodar_py

:tentar_python
rem --- 2) Python pelo comando "python" --------------------------------------
where python >nul 2>nul
if errorlevel 1 goto :tentar_node
python -c "import sys; sys.exit(0 if sys.version_info[0] == 3 else 1)" >nul 2>nul
if not errorlevel 1 goto :rodar_python

:tentar_node
rem --- 3) Node.js ------------------------------------------------------------
where node >nul 2>nul
if errorlevel 1 goto :sem_motor
if not exist "%~dp0servidor-local.mjs" goto :sem_motor
node -e "process.exit(0)" >nul 2>nul
if not errorlevel 1 goto :rodar_node
goto :sem_motor

:rodar_py
echo Iniciando o Cupula Meta com Python...
py -3 "%~dp0servidor-local.py" %*
set "CODE=%ERRORLEVEL%"
if not "%CODE%"=="0" pause
goto :fim

:rodar_python
echo Iniciando o Cupula Meta com Python...
python "%~dp0servidor-local.py" %*
set "CODE=%ERRORLEVEL%"
if not "%CODE%"=="0" pause
goto :fim

:rodar_node
echo Iniciando o Cupula Meta com Node.js...
node "%~dp0servidor-local.mjs" %*
set "CODE=%ERRORLEVEL%"
if not "%CODE%"=="0" pause
goto :fim

:sem_motor
echo.
echo  Nao foi possivel iniciar o servidor local.
echo  O Cupula Meta precisa de Python 3 ou Node.js instalado nesta maquina.
echo.
echo   - Python 3: https://www.python.org/downloads/  (marque "Add python.exe to PATH")
echo   - Node.js:  https://nodejs.org/
echo.
echo  Depois de instalar, feche esta janela e de dois cliques neste atalho de novo.
echo.
pause
goto :fim

:sem_arquivos
echo.
echo  Nao encontrei o index.html ou o servidor-local.py ao lado deste atalho.
echo  Mantenha a pasta completa do Cupula Meta junta e execute o atalho de novo.
echo.
pause
goto :fim

:sem_pasta
echo.
echo  Nao foi possivel acessar a pasta do Cupula Meta.
echo.
pause
goto :fim

:fim
popd >nul 2>nul
endlocal
