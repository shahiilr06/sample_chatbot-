import json
import os
import tempfile
import unittest
from pathlib import Path


class ChatbotBackendTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls._tmpdir = tempfile.TemporaryDirectory()
        os.environ["CHATBOT_DB_PATH"] = str(Path(cls._tmpdir.name) / "test.db")

        from backend import db, main, mcp_client, memory, prompts

        cls.db = db
        cls.main = main
        cls.mcp_client = mcp_client
        cls.memory = memory
        cls.prompts = prompts
        cls.db.init_db()

    @classmethod
    def tearDownClass(cls):
        try:
            cls._tmpdir.cleanup()
        except Exception:
            pass

    def test_fastapi_routes_registered(self):
        paths = {route.path for route in self.main.app.routes}
        for expected in (
            "/api/health",
            "/api/chat",
            "/api/conversations",
            "/api/memories",
            "/api/profile",
            "/api/mcp/servers",
            "/api/mcp/tools",
            "/api/prompts",
        ):
            self.assertIn(expected, paths)

    def test_conversations_and_messages_crud(self):
        conv = self.db.create_conversation("conv-test-1", "Test Chat")
        self.assertEqual(conv["id"], "conv-test-1")

        self.db.save_message("conv-test-1", "user", "Hello there")
        loaded = self.db.get_conversation_with_messages("conv-test-1")
        self.assertIsNotNone(loaded)
        self.assertEqual(len(loaded["messages"]), 1)

        self.assertTrue(self.db.rename_conversation("conv-test-1", "Renamed Chat"))
        ids = [c["id"] for c in self.db.list_conversations()]
        self.assertIn("conv-test-1", ids)

        self.assertTrue(self.db.delete_conversation("conv-test-1"))
        self.assertIsNone(self.db.get_conversation_with_messages("conv-test-1"))

    def test_memories_and_profile(self):
        mem = self.db.add_memory(
            content="User prefers FastAPI",
            category="project",
            importance=4,
        )
        self.assertIn("id", mem)
        self.assertTrue(any(m["id"] == mem["id"] for m in self.db.list_memories()))
        self.assertTrue(self.db.delete_memory(mem["id"]))

        profile = self.db.update_user_profile(
            {"displayName": "Shahiil", "techStack": "Next.js, FastAPI"}
        )
        self.assertEqual(profile["displayName"], "Shahiil")
        self.assertEqual(profile["techStack"], "Next.js, FastAPI")

    def test_mcp_servers_and_source_extraction(self):
        servers = self.db.list_mcp_servers()
        ids = [s["id"] for s in servers]
        self.assertIn("tavily", ids)

        raw = json.dumps(
            {"results": [{"title": "Example", "url": "https://example.com"}]}
        )
        sources = self.mcp_client.extract_sources_from_text(raw)
        self.assertEqual(sources[0]["url"], "https://example.com")

    def test_system_prompt_and_presets(self):
        prompt = self.memory.build_system_prompt(
            {"displayName": "Shahiil"},
            [{"category": "project", "content": "Building AI chatbot"}],
        )
        self.assertIn("Shahiil", prompt)
        self.assertIn("Building AI chatbot", prompt)

        presets = self.prompts.list_system_prompt_presets()
        self.assertGreaterEqual(len(presets), 5)


if __name__ == "__main__":
    unittest.main()
