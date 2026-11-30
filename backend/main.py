import asyncio
import json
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
    delete_mcp_server,
    delete_memory,
    delete_messages_from,
    get_conversation_with_messages,
    get_user_profile,
    init_db,
    list_conversations,
    list_mcp_servers,
    list_memories,
    rename_conversation,
    save_message,
    set_message_feedback,
    toggle_mcp_server,
    update_user_profile,
    upsert_mcp_server,
)
from backend.mcp_client import extract_sources_from_text, mcp_manager
from backend.memory import (
    build_short_term_context,
    build_system_prompt,
    extract_and_save_memories,
)
from backend.prompts import list_system_prompt_presets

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
    web_search: bool = False
    use_mcp: bool = True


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


class UpsertMCPServerRequest(BaseModel):
    id: str | None = None
    name: str = Field(..., min_length=1, max_length=80)
    transport: Literal["stdio", "streamable_http"] = "stdio"
    command: str | None = None
    args: list[str] = Field(default_factory=list)
    url: str | None = None
    env: dict[str, str] = Field(default_factory=dict)
    enabled: bool = True


class ToggleMCPServerRequest(BaseModel):
    enabled: bool


@app.get("/api/health")
async def health():
    return {"status": "ok", "database": "sqlite"}


@app.get("/api/prompts")
async def api_list_prompts():
    return {"presets": list_system_prompt_presets()}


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


# --- MCP Server & Tools Endpoints ---

@app.get("/api/mcp/servers")
async def api_list_mcp_servers():
    return {"servers": list_mcp_servers()}


@app.post("/api/mcp/servers")
async def api_upsert_mcp_server(body: UpsertMCPServerRequest):
    server = upsert_mcp_server(
        server_id=body.id,
        name=body.name,
        transport=body.transport,
        command=body.command,
        args=body.args,
        url=body.url,
        env=body.env,
        enabled=body.enabled,
    )
    return {"server": server}


@app.patch("/api/mcp/servers/{server_id}")
async def api_toggle_mcp_server(server_id: str, body: ToggleMCPServerRequest):
    if not toggle_mcp_server(server_id, body.enabled):
        raise HTTPException(status_code=404, detail="MCP server not found")
    return {"status": "ok"}


@app.delete("/api/mcp/servers/{server_id}")
async def api_delete_mcp_server(server_id: str):
    if not delete_mcp_server(server_id):
        raise HTTPException(status_code=404, detail="MCP server not found")
    return {"status": "ok"}


@app.get("/api/mcp/tools")
async def api_list_mcp_tools():
    servers = list_mcp_servers()
    status_list = []
    all_tools = []
    for s in servers:
        if not s.get("enabled"):
            status_list.append({"serverId": s["id"], "name": s["name"], "enabled": False, "tools": [], "error": None})
            continue
        tools, err = await mcp_manager.list_tools_for_server(s)
        all_tools.extend(tools)
        status_list.append({"serverId": s["id"], "name": s["name"], "enabled": True, "tools": tools, "error": err})
    return {"tools": all_tools, "servers": status_list}


async def _call_openrouter(
    messages: list[dict[str, Any]],
    models: list[str],
    tools: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "model": models[0],
        "models": models,
        "route": "fallback",
        "messages": messages,
    }
    if tools:
        payload["tools"] = tools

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

            # If a model rejects tool_calls parameter, retry without tools
            if response.status_code in {400, 404, 422} and "tools" in payload:
                payload.pop("tools", None)
                continue

            response.raise_for_status()
            return response.json()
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

    raise HTTPException(status_code=502, detail="OpenRouter request failed.")


# --- Chat Endpoint with Memory + MCP Tool Calling ---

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

    latest_user_text = (
        request.user_message.content
        if request.user_message
        else next(
            (m.content for m in reversed(request.messages) if m.role == "user"),
            "",
        )
    )

    tool_uses: list[str] = []
    sources: list[dict[str, str]] = []
    search_context_block = ""

    if request.web_search and latest_user_text.strip():
        raw_search, found_sources, search_err = await mcp_manager.search_web_via_tavily(
            latest_user_text
        )
        if raw_search:
            tool_uses.append("Tavily Web Search (MCP)")
            sources.extend(found_sources)
            search_context_block = (
                "\n\nLive Web Search Results (via Tavily MCP — cite URLs when helpful):\n"
                f"{raw_search[:6000]}"
            )
        elif search_err:
            search_context_block = (
                f"\n\n[Note: Live web search was requested but unavailable: {search_err}]"
            )

    llm_messages: list[dict[str, Any]] = [
        {"role": "system", "content": system_prompt + search_context_block},
        *short_term,
    ]

    openai_tools: list[dict[str, Any]] = []
    tool_routing: dict[str, dict[str, Any]] = {}
    if request.use_mcp and not request.web_search:
        openai_tools, tool_routing, _ = await mcp_manager.list_available_tools()

    models = list(dict.fromkeys([OPENROUTER_MODEL, *OPENROUTER_FALLBACK_MODELS]))

    content = ""
    for _ in range(3):
        data = await _call_openrouter(
            llm_messages,
            models,
            tools=openai_tools if openai_tools else None,
        )
        try:
            choice_msg = data["choices"][0]["message"]
        except (KeyError, IndexError, TypeError) as exc:
            raise HTTPException(
                status_code=502,
                detail="OpenRouter returned an unexpected response",
            ) from exc

        tool_calls = choice_msg.get("tool_calls") or []
        if tool_calls and tool_routing:
            llm_messages.append(choice_msg)
            for tc in tool_calls[:4]:
                fn = tc.get("function") or {}
                t_name = fn.get("name", "")
                raw_args = fn.get("arguments") or "{}"
                try:
                    t_args = json.loads(raw_args) if isinstance(raw_args, str) else raw_args
                except json.JSONDecodeError:
                    t_args = {}

                server = tool_routing.get(t_name)
                if server:
                    try:
                        tool_output = await mcp_manager.call_tool(server, t_name, t_args)
                        tool_uses.append(f"{server['name']}: {t_name}")
                        sources.extend(extract_sources_from_text(tool_output))
                    except Exception as exc:
                        tool_output = f"Tool error: {exc}"
                else:
                    tool_output = f"Unknown tool: {t_name}"

                llm_messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": tc.get("id", t_name),
                        "content": tool_output[:6000],
                    }
                )
            continue

        content = choice_msg.get("content") or ""
        break

    # Deduplicate sources by URL
    unique_sources: list[dict[str, str]] = []
    seen_urls: set[str] = set()
    for src in sources:
        if src["url"] not in seen_urls:
            seen_urls.add(src["url"])
            unique_sources.append(src)

    saved_assistant = None
    if request.conversation_id:
        saved_assistant = save_message(
            conversation_id=request.conversation_id,
            role="assistant",
            content=content,
            message_id=request.assistant_message_id,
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
            "toolUses": list(dict.fromkeys(tool_uses)),
            "sources": unique_sources[:6],
        }
    }
