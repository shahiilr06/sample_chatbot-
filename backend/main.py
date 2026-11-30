import asyncio
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.db import (
    add_memory,
    clear_all_conversations,
    clear_all_memories,
    create_conversation,
    delete_conversation,
    delete_memory,
    delete_messages_from,
    get_conversation_with_messages,
    get_user_profile,
    init_db,
    list_conversations,
    list_memories,
    rename_conversation,
    save_message,
    set_message_feedback,
    update_user_profile,
)
from backend.memory import (
    build_short_term_context,
    build_system_prompt,
    extract_and_save_memories,
)

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
OPENROUTER_MODEL = os.getenv(
    "OPENROUTER_MODEL", "google/gemma-4-31b-it:free"
)
OPENROUTER_FALLBACK_MODELS = [
    "openrouter/free",
    "google/gemma-4-26b-a4b-it:free",
]


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="Generic Chatbot", lifespan=lifespan)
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


class IncomingUserMessage(BaseModel):
    id: str | None = None
    content: str
    attachments: list[dict[str, Any]] | None = None
    createdAt: int | None = None


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    conversation_id: str | None = None
    user_message: IncomingUserMessage | None = None
    assistant_message_id: str | None = None


class CreateConversationRequest(BaseModel):
    id: str | None = None
    title: str = "New Chat"


class RenameConversationRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)


class FeedbackRequest(BaseModel):
    feedback: Literal["like", "dislike"] | None = None


class CreateMemoryRequest(BaseModel):
    content: str = Field(..., min_length=2, max_length=500)
    category: Literal["fact", "project", "preference"] = "fact"
    importance: int = Field(default=3, ge=1, le=5)


class UpdateProfileRequest(BaseModel):
    displayName: str | None = Field(default=None, max_length=40)
    roleOrBio: str | None = Field(default=None, max_length=300)
    techStack: str | None = Field(default=None, max_length=300)
    preferredTone: str | None = Field(default=None, max_length=120)
    systemPrompt: str | None = Field(default=None, max_length=1000)


@app.get("/api/health")
async def health():
    return {"status": "ok", "database": "sqlite"}


# --- Conversation History Endpoints ---

@app.get("/api/conversations")
async def api_list_conversations():
    return {"conversations": list_conversations()}


@app.post("/api/conversations")
async def api_create_conversation(body: CreateConversationRequest):
    return {"conversation": create_conversation(conv_id=body.id, title=body.title)}


@app.get("/api/conversations/{conversation_id}")
async def api_get_conversation(conversation_id: str):
    conv = get_conversation_with_messages(conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"conversation": conv}


@app.patch("/api/conversations/{conversation_id}")
async def api_rename_conversation(
    conversation_id: str, body: RenameConversationRequest
):
    if not rename_conversation(conversation_id, body.title):
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"status": "ok"}


@app.delete("/api/conversations/{conversation_id}")
async def api_delete_conversation(conversation_id: str):
    if not delete_conversation(conversation_id):
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"status": "ok"}


@app.delete("/api/conversations")
async def api_clear_conversations():
    clear_all_conversations()
    return {"status": "ok"}


@app.patch("/api/messages/{message_id}/feedback")
async def api_set_feedback(message_id: str, body: FeedbackRequest):
    if not set_message_feedback(message_id, body.feedback):
        raise HTTPException(status_code=404, detail="Message not found")
    return {"status": "ok"}


@app.delete("/api/conversations/{conversation_id}/messages/from/{message_id}")
async def api_trim_messages(conversation_id: str, message_id: str):
    delete_messages_from(conversation_id, message_id)
    return {"status": "ok"}


# --- Long-Term Memory Endpoints ---

@app.get("/api/memories")
async def api_list_memories():
    return {"memories": list_memories()}


@app.post("/api/memories")
async def api_add_memory(body: CreateMemoryRequest):
    memory = add_memory(
        content=body.content,
        category=body.category,
        importance=body.importance,
    )
    return {"memory": memory}


@app.delete("/api/memories/{memory_id}")
async def api_delete_memory(memory_id: str):
    if not delete_memory(memory_id):
        raise HTTPException(status_code=404, detail="Memory not found")
    return {"status": "ok"}


@app.delete("/api/memories")
async def api_clear_memories():
    clear_all_memories()
    return {"status": "ok"}


# --- User Profile Memory Endpoints ---

@app.get("/api/profile")
async def api_get_profile():
    return {"profile": get_user_profile()}


@app.put("/api/profile")
async def api_update_profile(body: UpdateProfileRequest):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    return {"profile": update_user_profile(updates)}


# --- Chat Endpoint with Memory Injection & Extraction ---

@app.post("/api/chat")
async def chat(request: ChatRequest):
    if not OPENROUTER_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="OPENROUTER_API_KEY is not configured",
        )

    if request.conversation_id and request.user_message:
        save_message(
            conversation_id=request.conversation_id,
            role="user",
            content=request.user_message.content,
            message_id=request.user_message.id,
            attachments=request.user_message.attachments,
            created_at=request.user_message.createdAt,
        )

    profile = get_user_profile()
    memories = list_memories(limit=25)
    extra_sys = "\n".join(
        m.content for m in request.messages if m.role == "system"
    )
    system_prompt = build_system_prompt(profile, memories, extra_sys)
    short_term = build_short_term_context(
        [m.model_dump() for m in request.messages],
        max_messages=20,
    )

    models = list(dict.fromkeys([OPENROUTER_MODEL, *OPENROUTER_FALLBACK_MODELS]))
    payload = {
        "model": models[0],
        "models": models,
        "route": "fallback",
        "messages": [
            {"role": "system", "content": system_prompt},
            *short_term,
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

    saved_assistant = None
    if request.conversation_id:
        saved_assistant = save_message(
            conversation_id=request.conversation_id,
            role="assistant",
            content=content,
            message_id=request.assistant_message_id,
        )
        latest_user_text = (
            request.user_message.content
            if request.user_message
            else next(
                (m.content for m in reversed(request.messages) if m.role == "user"),
                "",
            )
        )
        asyncio.create_task(
            extract_and_save_memories(
                user_message=latest_user_text,
                assistant_message=content,
                conversation_id=request.conversation_id,
                api_key=OPENROUTER_API_KEY,
                models=models,
            )
        )

    return {
        "message": {
            "id": saved_assistant["id"] if saved_assistant else None,
            "role": "assistant",
            "content": content,
            "createdAt": saved_assistant["createdAt"] if saved_assistant else None,
        }
    }
