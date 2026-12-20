import json
from typing import Any

import httpx

from backend.db import add_memory, list_memories, update_user_profile


def build_short_term_context(
    messages: list[dict[str, str]], max_messages: int = 20
) -> list[dict[str, str]]:
    """Keep the most recent conversation turns for short-term context."""
    non_system = [m for m in messages if m.get("role") != "system"]
    return non_system[-max_messages:]


def build_system_prompt(
    profile: dict[str, Any],
    memories: list[dict[str, Any]],
    extra_system_prompt: str | None = None,
) -> str:
    sections = [
        "You are a helpful, friendly, and accurate AI assistant.\n\n"
        "Response Formatting Rules:\n"
        "1. Carefully analyze the user's question, think through edge cases and core concepts, and provide the clearest, highest-accuracy answer.\n"
        "2. Do NOT generate code snippets or code blocks unless the user explicitly asks for code or code is strictly required to answer the question. Explain concepts clearly in plain language.\n"
        "3. Whenever explaining a flow, workflow, architecture, or step-by-step process, always use a clean, well-organized structure:\n"
        "   - Start with a brief 1–2 sentence overview.\n"
        "   - Present each stage as clear numbered steps with bold titles and concise descriptions.\n"
        "   - Include a clean, properly aligned text flow diagram inside a fenced `text` block using simple arrows (`[Step 1] -> [Step 2] -> [Step 3]`) or clean vertical branches so it never wraps or breaks layout."
    ]

    profile_lines = []
    if profile.get("displayName") and profile["displayName"] != "User":
        profile_lines.append(f"- Name: {profile['displayName']}")
    if profile.get("roleOrBio"):
        profile_lines.append(f"- Role / Bio: {profile['roleOrBio']}")
    if profile.get("techStack"):
        profile_lines.append(f"- Tech stack / Tools: {profile['techStack']}")
    if profile.get("preferredTone"):
        profile_lines.append(f"- Preferred response tone: {profile['preferredTone']}")

    if profile_lines:
        sections.append("User Profile Memory:\n" + "\n".join(profile_lines))

    if profile.get("systemPrompt"):
        sections.append(f"User Custom Instructions:\n{profile['systemPrompt']}")

    if extra_system_prompt and extra_system_prompt.strip():
        sections.append(f"Session Instructions:\n{extra_system_prompt.strip()}")

    if memories:
        top_memories = memories[:20]
        mem_lines = [
            f"- [{m['category']}] {m['content']}" for m in top_memories
        ]
        sections.append(
            "Long-Term Memory (relevant facts & project context from previous conversations):\n"
            + "\n".join(mem_lines)
        )

    return "\n\n".join(sections)


async def extract_and_save_memories(
    user_message: str,
    assistant_message: str,
    conversation_id: str,
    api_key: str,
    models: list[str],
) -> None:
    """Background task: extract durable facts, project context, and user profile updates."""
    if not api_key or len(user_message.strip()) < 6:
        return

    existing = list_memories(limit=30)
    existing_text = "\n".join(f"- {m['content']}" for m in existing) or "None"

    extraction_prompt = (
        "Analyze the latest user message and assistant reply. Extract ONLY durable, "
        "useful long-term information that should be remembered across future chats "
        "(user preferences, personal facts like name/location/job, or project context like "
        "repo/stack/architecture decisions). Ignore transient small talk or one-off questions.\n\n"
        f"Already stored memories (do not duplicate):\n{existing_text}\n\n"
        f"User message:\n{user_message[:2000]}\n\n"
        f"Assistant reply:\n{assistant_message[:1000]}\n\n"
        "Respond with valid JSON ONLY in this exact format:\n"
        '{"memories": [{"category": "fact|project|preference", "content": "concise statement", "importance": 3}], '
        '"profile_updates": {"displayName": null, "roleOrBio": null, "techStack": null, "preferredTone": null}}'
    )

    try:
        async with httpx.AsyncClient(timeout=25) as client:
            response = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                    "HTTP-Referer": "http://localhost:3000",
                    "X-Title": "Generic Chatbot Memory Extractor",
                },
                json={
                    "model": models[0],
                    "models": models,
                    "route": "fallback",
                    "messages": [{"role": "user", "content": extraction_prompt}],
                },
            )
            if response.status_code != 200:
                return
            data = response.json()
            raw = data["choices"][0]["message"]["content"].strip()
    except Exception:
        return

    # Strip markdown code fences if present
    if raw.startswith("```"):
        lines = raw.splitlines()
        raw = "\n".join(
            line for line in lines if not line.strip().startswith("```")
        ).strip()

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        return

    for item in parsed.get("memories", [])[:5]:
        content = str(item.get("content", "")).strip()
        category = str(item.get("category", "fact")).strip().lower()
        if category not in {"fact", "project", "preference"}:
            category = "fact"
        try:
            importance = max(1, min(5, int(item.get("importance", 3))))
        except (TypeError, ValueError):
            importance = 3
        if content:
            add_memory(
                content=content,
                category=category,
                importance=importance,
                source_conversation_id=conversation_id,
            )

    profile_updates = parsed.get("profile_updates") or {}
    clean_updates = {
        k: v.strip()
        for k, v in profile_updates.items()
        if k in {"displayName", "roleOrBio", "techStack", "preferredTone"}
        and isinstance(v, str)
        and v.strip()
    }
    if clean_updates:
        update_user_profile(clean_updates)
