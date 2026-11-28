# Generic Chatbot

A simple chatbot using FastAPI, a vanilla Node.js/Express frontend, and OpenRouter.

## Structure

```text
chatbot/
├── backend/
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   ├── public/
│   │   ├── app.js
│   │   ├── index.html
│   │   └── styles.css
│   ├── package.json
│   └── server.js
├── .env
├── .env.example
└── start.bat
```

## Setup

1. Install Python dependencies:

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r backend\requirements.txt
   ```

2. Install frontend dependencies:

   ```powershell
   cd frontend
   npm install
   cd ..
   ```

## Run

Double-click `start.bat`, or run the two servers in separate terminals:

```powershell
# Backend: http://localhost:8000
uvicorn backend.main:app --reload
```

```powershell
# Frontend: http://localhost:3000
cd frontend
npm start
```

