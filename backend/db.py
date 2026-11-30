import json
import os
import sqlite3
import time
import uuid
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

DEFAULT_DB_PATH = Path(__file__).resolve().parent / "data" / "chatbot.db"
DB_PATH = Path(os.getenv("CHATBOT_DB_PATH", str(DEFAULT_DB_PATH)))


def _now_ms() -> int:
    return int(time.time() * 1000)


def get_connection() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


@contextmanager
def db_session() -> Iterator[sqlite3.Connection]:
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                attachments_json TEXT,
                feedback TEXT,
                is_error INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_messages_conv_created
                ON messages(conversation_id, created_at);

            CREATE TABLE IF NOT EXISTS memories (
                id TEXT PRIMARY KEY,
                category TEXT NOT NULL,
                content TEXT NOT NULL,
                source_conversation_id TEXT,
                importance INTEGER NOT NULL DEFAULT 3,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS user_profile (
                id TEXT PRIMARY KEY,
                display_name TEXT NOT NULL DEFAULT 'User',
                role_or_bio TEXT NOT NULL DEFAULT '',
                tech_stack TEXT NOT NULL DEFAULT '',
                preferred_tone TEXT NOT NULL DEFAULT 'helpful and concise',
                system_prompt TEXT NOT NULL DEFAULT '',
                updated_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS mcp_servers (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                transport TEXT NOT NULL DEFAULT 'stdio',
                command TEXT,
                args_json TEXT,
                url TEXT,
                env_json TEXT,
                enabled INTEGER NOT NULL DEFAULT 1,
                created_at INTEGER NOT NULL
            );
            """
        )

        existing = conn.execute(
            "SELECT id FROM user_profile WHERE id = 'default'"
        ).fetchone()
        if not existing:
            conn.execute(
                """
                INSERT INTO user_profile (
                    id, display_name, role_or_bio, tech_stack, preferred_tone, system_prompt, updated_at
                ) VALUES ('default', 'User', '', '', 'helpful and concise', '', ?)
                """,
                (_now_ms(),),
            )

        mcp_count = conn.execute("SELECT COUNT(*) AS cnt FROM mcp_servers").fetchone()
        if mcp_count["cnt"] == 0:
            now = _now_ms()
            conn.execute(
                """
                INSERT INTO mcp_servers (id, name, transport, command, args_json, url, env_json, enabled, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "tavily",
                    "Tavily Web Search",
                    "stdio",
                    "npx",
                    json.dumps(["-y", "tavily-mcp@latest"]),
                    None,
                    json.dumps({"TAVILY_API_KEY": "${TAVILY_API_KEY}"}),
                    1,
                    now,
                ),
            )
            conn.execute(
                """
                INSERT INTO mcp_servers (id, name, transport, command, args_json, url, env_json, enabled, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "fetch",
                    "Web Fetch",
                    "stdio",
                    "npx",
                    json.dumps(["-y", "@modelcontextprotocol/server-fetch"]),
                    None,
                    json.dumps({}),
                    0,
                    now,
                ),
            )


def _derive_title(text: str) -> str:
    cleaned = " ".join(text.split()).strip()
    if not cleaned:
        return "New Chat"
    return f"{cleaned[:42]}..." if len(cleaned) > 42 else cleaned


def list_conversations() -> list[dict[str, Any]]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT c.id, c.title, c.created_at, c.updated_at,
                   COUNT(m.id) AS message_count
            FROM conversations c
            LEFT JOIN messages m ON m.conversation_id = c.id
            GROUP BY c.id
            ORDER BY c.updated_at DESC
            """
        ).fetchall()
        return [
            {
                "id": r["id"],
                "title": r["title"],
                "createdAt": r["created_at"],
                "updatedAt": r["updated_at"],
                "messageCount": r["message_count"],
            }
            for r in rows
        ]


def create_conversation(conv_id: str | None = None, title: str = "New Chat") -> dict[str, Any]:
    cid = conv_id or str(uuid.uuid4())
    now = _now_ms()
    with db_session() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)",
            (cid, title, now, now),
        )
        row = conn.execute(
            "SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?",
            (cid,),
        ).fetchone()
        return {
            "id": row["id"],
            "title": row["title"],
            "createdAt": row["created_at"],
            "updatedAt": row["updated_at"],
            "messages": [],
        }


def get_conversation_with_messages(conv_id: str) -> dict[str, Any] | None:
    with db_session() as conn:
        conv = conn.execute(
            "SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?",
            (conv_id,),
        ).fetchone()
        if not conv:
            return None

        msg_rows = conn.execute(
            """
            SELECT id, role, content, attachments_json, feedback, is_error, created_at
            FROM messages
            WHERE conversation_id = ?
            ORDER BY created_at ASC
            """,
            (conv_id,),
        ).fetchall()

        messages = []
        for m in msg_rows:
            attachments = json.loads(m["attachments_json"]) if m["attachments_json"] else None
            messages.append(
                {
                    "id": m["id"],
                    "role": m["role"],
                    "content": m["content"],
                    "attachments": attachments,
                    "feedback": m["feedback"],
                    "isError": bool(m["is_error"]),
                    "createdAt": m["created_at"],
                }
            )

        return {
            "id": conv["id"],
            "title": conv["title"],
            "createdAt": conv["created_at"],
            "updatedAt": conv["updated_at"],
            "messages": messages,
        }


def rename_conversation(conv_id: str, title: str) -> bool:
    with db_session() as conn:
        cur = conn.execute(
            "UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?",
            (title.strip(), _now_ms(), conv_id),
        )
        return cur.rowcount > 0


def delete_conversation(conv_id: str) -> bool:
    with db_session() as conn:
        cur = conn.execute("DELETE FROM conversations WHERE id = ?", (conv_id,))
        return cur.rowcount > 0


def clear_all_conversations() -> None:
    with db_session() as conn:
        conn.execute("DELETE FROM conversations")


def save_message(
    conversation_id: str,
    role: str,
    content: str,
    message_id: str | None = None,
    attachments: list[dict[str, Any]] | None = None,
    is_error: bool = False,
    created_at: int | None = None,
) -> dict[str, Any]:
    mid = message_id or str(uuid.uuid4())
    now = created_at or _now_ms()
    att_json = json.dumps(attachments) if attachments else None

    with db_session() as conn:
        conv = conn.execute(
            "SELECT id, title FROM conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()
        if not conv:
            title = _derive_title(content) if role == "user" else "New Chat"
            conn.execute(
                "INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)",
                (conversation_id, title, now, now),
            )
        else:
            count_row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM messages WHERE conversation_id = ?",
                (conversation_id,),
            ).fetchone()
            if conv["title"] == "New Chat" and role == "user" and count_row["cnt"] == 0:
                conn.execute(
                    "UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?",
                    (_derive_title(content), now, conversation_id),
                )
            else:
                conn.execute(
                    "UPDATE conversations SET updated_at = ? WHERE id = ?",
                    (now, conversation_id),
                )

        conn.execute(
            """
            INSERT OR REPLACE INTO messages
                (id, conversation_id, role, content, attachments_json, is_error, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (mid, conversation_id, role, content, att_json, int(is_error), now),
        )

    return {
        "id": mid,
        "role": role,
        "content": content,
        "attachments": attachments,
        "feedback": None,
        "isError": is_error,
        "createdAt": now,
    }


def set_message_feedback(message_id: str, feedback: str | None) -> bool:
    with db_session() as conn:
        cur = conn.execute(
            "UPDATE messages SET feedback = ? WHERE id = ?",
            (feedback, message_id),
        )
        return cur.rowcount > 0


def delete_messages_from(conversation_id: str, message_id: str) -> None:
    with db_session() as conn:
        target = conn.execute(
            "SELECT created_at FROM messages WHERE id = ? AND conversation_id = ?",
            (message_id, conversation_id),
        ).fetchone()
        if not target:
            return
        conn.execute(
            "DELETE FROM messages WHERE conversation_id = ? AND created_at >= ?",
            (conversation_id, target["created_at"]),
        )


def get_user_profile() -> dict[str, Any]:
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM user_profile WHERE id = 'default'"
        ).fetchone()
        return {
            "displayName": row["display_name"],
            "roleOrBio": row["role_or_bio"],
            "techStack": row["tech_stack"],
            "preferredTone": row["preferred_tone"],
            "systemPrompt": row["system_prompt"],
            "updatedAt": row["updated_at"],
        }


def update_user_profile(updates: dict[str, Any]) -> dict[str, Any]:
    current = get_user_profile()
    merged = {
        "display_name": updates.get("displayName", current["displayName"]),
        "role_or_bio": updates.get("roleOrBio", current["roleOrBio"]),
        "tech_stack": updates.get("techStack", current["techStack"]),
        "preferred_tone": updates.get("preferredTone", current["preferredTone"]),
        "system_prompt": updates.get("systemPrompt", current["systemPrompt"]),
    }
    with db_session() as conn:
        conn.execute(
            """
            UPDATE user_profile
            SET display_name = ?, role_or_bio = ?, tech_stack = ?,
                preferred_tone = ?, system_prompt = ?, updated_at = ?
            WHERE id = 'default'
            """,
            (
                merged["display_name"],
                merged["role_or_bio"],
                merged["tech_stack"],
                merged["preferred_tone"],
                merged["system_prompt"],
                _now_ms(),
            ),
        )
    return get_user_profile()


def list_memories(limit: int = 100) -> list[dict[str, Any]]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT id, category, content, source_conversation_id, importance, created_at, updated_at
            FROM memories
            ORDER BY importance DESC, updated_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        return [
            {
                "id": r["id"],
                "category": r["category"],
                "content": r["content"],
                "sourceConversationId": r["source_conversation_id"],
                "importance": r["importance"],
                "createdAt": r["created_at"],
                "updatedAt": r["updated_at"],
            }
            for r in rows
        ]


def add_memory(
    content: str,
    category: str = "fact",
    importance: int = 3,
    source_conversation_id: str | None = None,
) -> dict[str, Any]:
    cleaned = content.strip()
    normalized = cleaned.lower()
    now = _now_ms()

    with db_session() as conn:
        existing = conn.execute("SELECT id, content FROM memories").fetchall()
        for row in existing:
            if row["content"].strip().lower() == normalized:
                conn.execute(
                    "UPDATE memories SET updated_at = ?, importance = MAX(importance, ?) WHERE id = ?",
                    (now, importance, row["id"]),
                )
                return {
                    "id": row["id"],
                    "category": category,
                    "content": row["content"],
                    "sourceConversationId": source_conversation_id,
                    "importance": importance,
                    "createdAt": now,
                    "updatedAt": now,
                }

        mid = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO memories (id, category, content, source_conversation_id, importance, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (mid, category, cleaned, source_conversation_id, importance, now, now),
        )
        return {
            "id": mid,
            "category": category,
            "content": cleaned,
            "sourceConversationId": source_conversation_id,
            "importance": importance,
            "createdAt": now,
            "updatedAt": now,
        }


def delete_memory(memory_id: str) -> bool:
    with db_session() as conn:
        cur = conn.execute("DELETE FROM memories WHERE id = ?", (memory_id,))
        return cur.rowcount > 0


def clear_all_memories() -> None:
    with db_session() as conn:
        conn.execute("DELETE FROM memories")


def list_mcp_servers() -> list[dict[str, Any]]:
    with db_session() as conn:
        rows = conn.execute(
            "SELECT * FROM mcp_servers ORDER BY created_at ASC"
        ).fetchall()
        return [
            {
                "id": r["id"],
                "name": r["name"],
                "transport": r["transport"],
                "command": r["command"],
                "args": json.loads(r["args_json"]) if r["args_json"] else [],
                "url": r["url"],
                "env": json.loads(r["env_json"]) if r["env_json"] else {},
                "enabled": bool(r["enabled"]),
                "createdAt": r["created_at"],
            }
            for r in rows
        ]


def upsert_mcp_server(
    name: str,
    transport: str = "stdio",
    command: str | None = None,
    args: list[str] | None = None,
    url: str | None = None,
    env: dict[str, str] | None = None,
    enabled: bool = True,
    server_id: str | None = None,
) -> dict[str, Any]:
    sid = server_id or str(uuid.uuid4())
    now = _now_ms()
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO mcp_servers (id, name, transport, command, args_json, url, env_json, enabled, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                transport = excluded.transport,
                command = excluded.command,
                args_json = excluded.args_json,
                url = excluded.url,
                env_json = excluded.env_json,
                enabled = excluded.enabled
            """,
            (
                sid,
                name.strip(),
                transport,
                command,
                json.dumps(args or []),
                url,
                json.dumps(env or {}),
                int(enabled),
                now,
            ),
        )
    return next(s for s in list_mcp_servers() if s["id"] == sid)


def toggle_mcp_server(server_id: str, enabled: bool) -> bool:
    with db_session() as conn:
        cur = conn.execute(
            "UPDATE mcp_servers SET enabled = ? WHERE id = ?",
            (int(enabled), server_id),
        )
        return cur.rowcount > 0


def delete_mcp_server(server_id: str) -> bool:
    with db_session() as conn:
        cur = conn.execute("DELETE FROM mcp_servers WHERE id = ?", (server_id,))
        return cur.rowcount > 0
