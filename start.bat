@echo off
setlocal

if exist "%~dp0.venv\Scripts\python.exe" (
    start "Chatbot Backend" /D "%~dp0" "%~dp0.venv\Scripts\python.exe" -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
) else (
    start "Chatbot Backend" /D "%~dp0" python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
)
start "Chatbot Frontend" /D "%~dp0frontend" npm start

start "" "http://localhost:3000"
