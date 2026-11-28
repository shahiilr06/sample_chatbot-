import asyncio
import os
from pathlib import Path
from typing import Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
OPENROUTER_MODEL = os.getenv(
    "OPENROUTER_MODEL", "google/gemma-4-31b-it:free"
)
OPENROUTER_FALLBACK_MODELS = [
    "openrouter/free",
    "google/gemma-4-26b-a4b-it:free",
]

app = FastAPI(title="Generic Chatbot")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant", "system"]
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.post("/api/chat")
async def chat(request: ChatRequest):
    if not OPENROUTER_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="OPENROUTER_API_KEY is not configured",
        )

    models = list(dict.fromkeys([OPENROUTER_MODEL, *OPENROUTER_FALLBACK_MODELS]))
    payload = {
        "model": models[0],
        "models": models,
        "route": "fallback",
        "messages": [
            {
                "role": "system",
                "content": "You are a helpful, friendly AI assistant.",
            },
            *[message.model_dump() for message in request.messages],
        ],
    }

    response = None
    for attempt in range(3):
        try:
            async with httpx.AsyncClient(timeout=60) as client:
                response = await client.post(
                    "https://openrouter.ai/api/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                        "Content-Type": "application/json",
                        "HTTP-Referer": "http://localhost:3000",
                        "X-Title": "Generic Chatbot",
                    },
                    json=payload,
                )

            if response.status_code in {429, 502, 503, 504} and attempt < 2:
                await asyncio.sleep(2 ** attempt)
                continue

            response.raise_for_status()
            break
        except httpx.HTTPStatusError as exc:
            status = exc.response.status_code
            if status == 429:
                raise HTTPException(
                    status_code=429,
                    detail="The AI provider is temporarily busy. Please wait a moment and try again.",
                ) from exc
            if status in {502, 503, 504}:
                raise HTTPException(
                    status_code=502,
                    detail="The AI provider is temporarily unavailable. Please try again shortly.",
                ) from exc
            raise HTTPException(
                status_code=status,
                detail="OpenRouter rejected the chat request.",
            ) from exc
        except httpx.RequestError as exc:
            if attempt < 2:
                await asyncio.sleep(2 ** attempt)
                continue
            raise HTTPException(
                status_code=502,
                detail="Could not connect to the AI provider. Please try again.",
            ) from exc

    data = response.json()
    try:
        content = data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as exc:
        raise HTTPException(
            status_code=502,
            detail="OpenRouter returned an unexpected response",
        ) from exc

    return {"message": {"role": "assistant", "content": content}}

