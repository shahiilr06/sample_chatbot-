import asyncio
import json
import os
import re
from contextlib import AsyncExitStack
from typing import Any

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from mcp.client.streamable_http import streamablehttp_client

from backend.db import list_mcp_servers

ENV_VAR_PATTERN = re.compile(r"\$\{([A-Za-z_][A-Za-z0-9_]*)\}")


def _resolve_env_map(raw_env: dict[str, str] | None) -> dict[str, str]:
    resolved: dict[str, str] = {}
    if not raw_env:
        return resolved
    for key, value in raw_env.items():
        if not isinstance(value, str):
            continue
        substituted = ENV_VAR_PATTERN.sub(
            lambda m: os.getenv(m.group(1), ""), value
        )
        if substituted:
            resolved[key] = substituted
    return resolved


def _has_missing_required_env(raw_env: dict[str, str] | None) -> list[str]:
    missing: list[str] = []
    if not raw_env:
        return missing
    for _, value in raw_env.items():
        if not isinstance(value, str):
            continue
        for match in ENV_VAR_PATTERN.finditer(value):
            var_name = match.group(1)
            if not os.getenv(var_name):
                missing.append(var_name)
    return missing


def _format_tool_result(result: Any) -> str:
    parts: list[str] = []
    for item in getattr(result, "content", []) or []:
        text = getattr(item, "text", None)
        if text:
            parts.append(text)
        elif hasattr(item, "model_dump"):
            parts.append(json.dumps(item.model_dump()))
        else:
            parts.append(str(item))
    return "\n".join(parts).strip() or json.dumps({"status": "ok"})


class MCPManager:
    """Manages on-demand MCP client connections across stdio and HTTP transports."""

    async def _open_session(
        self, stack: AsyncExitStack, server: dict[str, Any]
    ) -> ClientSession:
        transport = server.get("transport", "stdio")
        if transport == "streamable_http":
            url = server.get("url") or ""
            if not url:
                raise ValueError(f"MCP server '{server['name']}' is missing URL")
            read_stream, write_stream, _ = await stack.enter_async_context(
                streamablehttp_client(url)
            )
            session = await stack.enter_async_context(
                ClientSession(read_stream, write_stream)
            )
            await session.initialize()
            return session

        command = server.get("command") or ""
        if not command:
            raise ValueError(f"MCP server '{server['name']}' is missing command")
        args = server.get("args") or []
        env = {**os.environ, **_resolve_env_map(server.get("env"))}
        params = StdioServerParameters(command=command, args=args, env=env)
        read_stream, write_stream = await stack.enter_async_context(
            stdio_client(params)
        )
        session = await stack.enter_async_context(
            ClientSession(read_stream, write_stream)
        )
        await session.initialize()
        return session

    async def list_tools_for_server(
        self, server: dict[str, Any]
    ) -> tuple[list[dict[str, Any]], str | None]:
        missing_env = _has_missing_required_env(server.get("env"))
        if missing_env:
            return [], f"Missing environment variable(s): {', '.join(missing_env)}"

        try:
            async with AsyncExitStack() as stack:
                session = await asyncio.wait_for(
                    self._open_session(stack, server), timeout=20
                )
                result = await asyncio.wait_for(session.list_tools(), timeout=15)
                tools = []
                for t in result.tools:
                    tools.append(
                        {
                            "name": t.name,
                            "description": t.description or "",
                            "inputSchema": t.inputSchema
                            or {"type": "object", "properties": {}},
                            "serverId": server["id"],
                            "serverName": server["name"],
                        }
                    )
                return tools, None
        except Exception as exc:
            return [], str(exc)

    async def list_available_tools(
        self,
    ) -> tuple[list[dict[str, Any]], dict[str, dict[str, Any]], list[dict[str, Any]]]:
        """Return (openai_tools, tool_name_to_server, raw_tools)."""
        servers = [s for s in list_mcp_servers() if s.get("enabled")]
        openai_tools: list[dict[str, Any]] = []
        routing: dict[str, dict[str, Any]] = {}
        raw_tools: list[dict[str, Any]] = []

        results = await asyncio.gather(
            *(self.list_tools_for_server(s) for s in servers),
            return_exceptions=False,
        )

        for server, (tools, _error) in zip(servers, results):
            for t in tools:
                if t["name"] in routing:
                    continue
                routing[t["name"]] = server
                raw_tools.append(t)
                openai_tools.append(
                    {
                        "type": "function",
                        "function": {
                            "name": t["name"],
                            "description": t["description"],
                            "parameters": t["inputSchema"],
                        },
                    }
                )

        return openai_tools, routing, raw_tools

    async def call_tool(
        self, server: dict[str, Any], tool_name: str, arguments: dict[str, Any]
    ) -> str:
        async with AsyncExitStack() as stack:
            session = await asyncio.wait_for(
                self._open_session(stack, server), timeout=20
            )
            result = await asyncio.wait_for(
                session.call_tool(tool_name, arguments), timeout=30
            )
            return _format_tool_result(result)

    async def search_web_via_tavily(
        self, query: str
    ) -> tuple[str | None, list[dict[str, str]], str | None]:
        """Run Tavily web search via MCP if configured and TAVILY_API_KEY is set."""
        servers = [s for s in list_mcp_servers() if s.get("enabled")]
        tavily_server = next(
            (s for s in servers if "tavily" in s["name"].lower()), None
        )
        if not tavily_server:
            return None, [], "Tavily MCP server is not enabled."

        missing_env = _has_missing_required_env(tavily_server.get("env"))
        if missing_env:
            return (
                None,
                [],
                f"Tavily web search requires {', '.join(missing_env)} in .env.",
            )

        tools, err = await self.list_tools_for_server(tavily_server)
        if err or not tools:
            return None, [], err or "Could not list tools from Tavily MCP server."

        search_tool = next(
            (
                t["name"]
                for t in tools
                if "search" in t["name"].lower()
            ),
            tools[0]["name"],
        )

        raw = await self.call_tool(
            tavily_server,
            search_tool,
            {"query": query, "max_results": 5},
        )
        sources = extract_sources_from_text(raw)
        return raw, sources, None


URL_REGEX = re.compile(r"https?://[^\s\)\]>\"']+")


def extract_sources_from_text(raw_text: str) -> list[dict[str, str]]:
    """Extract deduplicated {title, url} citations from MCP tool output."""
    sources: list[dict[str, str]] = []
    seen_urls: set[str] = set()

    try:
        parsed = json.loads(raw_text)
        results = (
            parsed.get("results")
            if isinstance(parsed, dict)
            else parsed
            if isinstance(parsed, list)
            else []
        )
        if isinstance(results, list):
            for item in results[:6]:
                if not isinstance(item, dict):
                    continue
                url = str(item.get("url") or "").strip()
                if url and url not in seen_urls:
                    seen_urls.add(url)
                    title = str(item.get("title") or url).strip()
                    sources.append({"title": title, "url": url})
            if sources:
                return sources
    except Exception:
        pass

    for url in URL_REGEX.findall(raw_text):
        cleaned = url.rstrip(".,;")
        if cleaned not in seen_urls:
            seen_urls.add(cleaned)
            sources.append({"title": cleaned, "url": cleaned})
        if len(sources) >= 6:
            break

    return sources


mcp_manager = MCPManager()
