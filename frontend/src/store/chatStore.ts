"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Conversation,
  MCPServerConfig,
  MemoryCategory,
  MemoryItem,
  Message,
  MessageFeedback,
  ThemeMode,
  UserSettings,
} from "@/types/chat";
import { deriveConversationTitle, generateId } from "@/lib/utils";

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  memories: MemoryItem[];
  mcpServers: MCPServerConfig[];
  webSearchEnabled: boolean;
  theme: ThemeMode;
  sidebarOpen: boolean;
  searchQuery: string;
  settings: UserSettings;

  hydrateFromServer: () => Promise<void>;
  refreshMemories: () => Promise<void>;
  addMemory: (content: string, category: MemoryCategory) => Promise<void>;
  deleteMemory: (id: string) => Promise<void>;
  clearAllMemories: () => Promise<void>;

  setWebSearchEnabled: (enabled: boolean) => void;
  refreshMcpServers: () => Promise<void>;
  toggleMcpServer: (id: string, enabled: boolean) => Promise<void>;
  addMcpServer: (server: {
    name: string;
    transport: "stdio" | "streamable_http";
    command?: string;
    args?: string[];
    url?: string;
  }) => Promise<void>;
  deleteMcpServer: (id: string) => Promise<void>;

  createConversation: () => string;
  selectConversation: (id: string) => Promise<void>;
  deleteConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => void;
  addMessage: (conversationId: string, message: Message) => void;
  removeMessagesFrom: (conversationId: string, messageId: string) => void;
  setFeedback: (
    conversationId: string,
    messageId: string,
    feedback: MessageFeedback
  ) => void;
  setTheme: (theme: ThemeMode) => void;
  setSidebarOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  updateSettings: (settings: Partial<UserSettings>) => void;
  clearAllConversations: () => void;
}

const DEFAULT_SETTINGS: UserSettings = {
  displayName: "User",
  roleOrBio: "",
  techStack: "",
  preferredTone: "helpful and concise",
  systemPrompt: "",
  showTimestamps: true,
  showLineNumbers: true,
};

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: [],
      activeConversationId: null,
      memories: [],
      mcpServers: [],
      webSearchEnabled: false,
      theme: "system",
      sidebarOpen: true,
      searchQuery: "",
      settings: DEFAULT_SETTINGS,

      hydrateFromServer: async () => {
        try {
          const [convRes, profileRes, memRes, mcpRes] = await Promise.all([
            fetch("/api/conversations"),
            fetch("/api/profile"),
            fetch("/api/memories"),
            fetch("/api/mcp/servers"),
          ]);

          if (convRes.ok) {
            const convData = await convRes.json();
            const serverConvs: Conversation[] = (
              convData.conversations ?? []
            ).map(
              (c: {
                id: string;
                title: string;
                createdAt: number;
                updatedAt: number;
              }) => {
                const localMatch = get().conversations.find(
                  (lc) => lc.id === c.id
                );
                return {
                  id: c.id,
                  title: c.title,
                  createdAt: c.createdAt,
                  updatedAt: c.updatedAt,
                  messages: localMatch?.messages ?? [],
                  messagesLoaded: Boolean(localMatch?.messagesLoaded),
                };
              }
            );

            const currentActive = get().activeConversationId;
            const nextActive =
              serverConvs.find((c) => c.id === currentActive)?.id ??
              serverConvs[0]?.id ??
              null;

            set({
              conversations: serverConvs,
              activeConversationId: nextActive,
            });

            if (nextActive) {
              await get().selectConversation(nextActive);
            }
          }

          if (profileRes.ok) {
            const profData = await profileRes.json();
            if (profData.profile) {
              set((state) => ({
                settings: {
                  ...state.settings,
                  displayName:
                    profData.profile.displayName || state.settings.displayName,
                  roleOrBio: profData.profile.roleOrBio ?? "",
                  techStack: profData.profile.techStack ?? "",
                  preferredTone:
                    profData.profile.preferredTone ||
                    state.settings.preferredTone,
                  systemPrompt: profData.profile.systemPrompt ?? "",
                },
              }));
            }
          }

          if (memRes.ok) {
            const memData = await memRes.json();
            set({ memories: memData.memories ?? [] });
          }

          if (mcpRes.ok) {
            const mcpData = await mcpRes.json();
            set({ mcpServers: mcpData.servers ?? [] });
          }
        } catch {
          // Offline or backend unavailable; fall back to persisted local state
        }
      },

      setWebSearchEnabled: (webSearchEnabled) => set({ webSearchEnabled }),

      refreshMcpServers: async () => {
        try {
          const res = await fetch("/api/mcp/servers");
          if (res.ok) {
            const data = await res.json();
            set({ mcpServers: data.servers ?? [] });
          }
        } catch {
          // Ignore transient errors
        }
      },

      toggleMcpServer: async (id, enabled) => {
        set((state) => ({
          mcpServers: state.mcpServers.map((s) =>
            s.id === id ? { ...s, enabled } : s
          ),
        }));
        await fetch(`/api/mcp/servers/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled }),
        }).catch(() => {});
      },

      addMcpServer: async (server) => {
        const res = await fetch("/api/mcp/servers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...server, enabled: true }),
        });
        if (res.ok) {
          await get().refreshMcpServers();
        }
      },

      deleteMcpServer: async (id) => {
        set((state) => ({
          mcpServers: state.mcpServers.filter((s) => s.id !== id),
        }));
        await fetch(`/api/mcp/servers/${encodeURIComponent(id)}`, {
          method: "DELETE",
        }).catch(() => {});
      },

      refreshMemories: async () => {
        try {
          const [memRes, profRes] = await Promise.all([
            fetch("/api/memories"),
            fetch("/api/profile"),
          ]);
          if (memRes.ok) {
            const data = await memRes.json();
            set({ memories: data.memories ?? [] });
          }
          if (profRes.ok) {
            const profData = await profRes.json();
            if (profData.profile) {
              set((state) => ({
                settings: {
                  ...state.settings,
                  displayName:
                    profData.profile.displayName || state.settings.displayName,
                  roleOrBio: profData.profile.roleOrBio ?? "",
                  techStack: profData.profile.techStack ?? "",
                  preferredTone:
                    profData.profile.preferredTone ||
                    state.settings.preferredTone,
                },
              }));
            }
          }
        } catch {
          // Ignore transient errors
        }
      },

      addMemory: async (content, category) => {
        const res = await fetch("/api/memories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, category, importance: 4 }),
        });
        if (res.ok) {
          await get().refreshMemories();
        }
      },

      deleteMemory: async (id) => {
        set((state) => ({
          memories: state.memories.filter((m) => m.id !== id),
        }));
        void fetch(`/api/memories/${encodeURIComponent(id)}`, {
          method: "DELETE",
        }).catch(() => {});
      },

      clearAllMemories: async () => {
        set({ memories: [] });
        void fetch("/api/memories", { method: "DELETE" }).catch(() => {});
      },

      createConversation: () => {
        const id = generateId();
        const now = Date.now();
        const newConv: Conversation = {
          id,
          title: "New Chat",
          messages: [],
          createdAt: now,
          updatedAt: now,
          messagesLoaded: true,
        };
        set((state) => ({
          conversations: [newConv, ...state.conversations],
          activeConversationId: id,
        }));
        void fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, title: "New Chat" }),
        }).catch(() => {});
        return id;
      },

      selectConversation: async (id) => {
        set({ activeConversationId: id });
        try {
          const res = await fetch(
            `/api/conversations/${encodeURIComponent(id)}`
          );
          if (!res.ok) return;
          const data = await res.json();
          const serverConv = data.conversation;
          if (!serverConv) return;
          set((state) => ({
            conversations: state.conversations.map((c) =>
              c.id === id
                ? {
                    ...c,
                    title: serverConv.title,
                    messages: serverConv.messages ?? [],
                    updatedAt: serverConv.updatedAt,
                    messagesLoaded: true,
                  }
                : c
            ),
          }));
        } catch {
          // Keep local cache if offline
        }
      },

      deleteConversation: (id) => {
        set((state) => {
          const remaining = state.conversations.filter((c) => c.id !== id);
          const nextActive =
            state.activeConversationId === id
              ? remaining[0]?.id ?? null
              : state.activeConversationId;
          return {
            conversations: remaining,
            activeConversationId: nextActive,
          };
        });
        void fetch(`/api/conversations/${encodeURIComponent(id)}`, {
          method: "DELETE",
        }).catch(() => {});
      },

      renameConversation: (id, title) => {
        const trimmed = title.trim();
        if (!trimmed) return;
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === id ? { ...c, title: trimmed, updatedAt: Date.now() } : c
          ),
        }));
        void fetch(`/api/conversations/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: trimmed }),
        }).catch(() => {});
      },

      addMessage: (conversationId, message) => {
        set((state) => ({
          conversations: state.conversations.map((conv) => {
            if (conv.id !== conversationId) return conv;
            const nextMessages = [...conv.messages, message];
            const shouldAutoTitle =
              conv.title === "New Chat" &&
              message.role === "user" &&
              conv.messages.length === 0;
            return {
              ...conv,
              title: shouldAutoTitle
                ? deriveConversationTitle(message.content)
                : conv.title,
              messages: nextMessages,
              updatedAt: Date.now(),
              messagesLoaded: true,
            };
          }),
        }));
      },

      removeMessagesFrom: (conversationId, messageId) => {
        set((state) => ({
          conversations: state.conversations.map((conv) => {
            if (conv.id !== conversationId) return conv;
            const idx = conv.messages.findIndex((m) => m.id === messageId);
            if (idx === -1) return conv;
            return {
              ...conv,
              messages: conv.messages.slice(0, idx),
              updatedAt: Date.now(),
            };
          }),
        }));
        void fetch(
          `/api/conversations/${encodeURIComponent(
            conversationId
          )}/messages/from/${encodeURIComponent(messageId)}`,
          { method: "DELETE" }
        ).catch(() => {});
      },

      setFeedback: (conversationId, messageId, feedback) => {
        const currentMsg = get()
          .conversations.find((c) => c.id === conversationId)
          ?.messages.find((m) => m.id === messageId);
        const nextFeedback =
          currentMsg?.feedback === feedback ? null : feedback;

        set((state) => ({
          conversations: state.conversations.map((conv) => {
            if (conv.id !== conversationId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === messageId ? { ...m, feedback: nextFeedback } : m
              ),
            };
          }),
        }));

        void fetch(`/api/messages/${encodeURIComponent(messageId)}/feedback`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ feedback: nextFeedback }),
        }).catch(() => {});
      },

      setTheme: (theme) => set({ theme }),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),

      updateSettings: (partial) => {
        set((state) => ({
          settings: { ...state.settings, ...partial },
        }));
        void fetch("/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: partial.displayName,
            roleOrBio: partial.roleOrBio,
            techStack: partial.techStack,
            preferredTone: partial.preferredTone,
            systemPrompt: partial.systemPrompt,
          }),
        }).catch(() => {});
      },

      clearAllConversations: () => {
        if (get().conversations.length === 0) return;
        set({ conversations: [], activeConversationId: null });
        void fetch("/api/conversations", { method: "DELETE" }).catch(() => {});
      },
    }),
    {
      name: "ai-chatbot-store-v1",
      partialize: (state) => ({
        activeConversationId: state.activeConversationId,
        theme: state.theme,
        settings: state.settings,
      }),
    }
  )
);
