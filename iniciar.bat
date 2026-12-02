@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Contratos Produtiva

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js nao encontrado. Instale seguindo o README.md e abra este arquivo de novo.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo  Instalando dependencias (so na primeira vez^)...
  call npm install || goto erro
)

echo  Preparando o sistema...
call npm run build || goto erro

echo.
echo  Pronto! Abrindo http://localhost:3000
echo  Deixe esta janela aberta enquanto usa o sistema. Para fechar, feche a janela.
echo.
start "" cmd /c "timeout /t 4 >nul & start http://localhost:3000"
call npm start
goto fim

:erro
echo.
echo  Algo deu errado. Veja a mensagem acima ou a secao "Problemas comuns" do README.md.
pause

:fim
