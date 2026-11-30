"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Conversation,
  Message,
  MessageFeedback,
  ThemeMode,
  UserSettings,
} from "@/types/chat";
import { deriveConversationTitle, generateId } from "@/lib/utils";

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  theme: ThemeMode;
  sidebarOpen: boolean;
  searchQuery: string;
  settings: UserSettings;

  createConversation: () => string;
  selectConversation: (id: string) => void;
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
  systemPrompt: "",
  showTimestamps: true,
  showLineNumbers: true,
};

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: [],
      activeConversationId: null,
      theme: "system",
      sidebarOpen: true,
      searchQuery: "",
      settings: DEFAULT_SETTINGS,

      createConversation: () => {
        const id = generateId();
        const now = Date.now();
        const newConv: Conversation = {
          id,
          title: "New Chat",
          messages: [],
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          conversations: [newConv, ...state.conversations],
          activeConversationId: id,
        }));
        return id;
      },

      selectConversation: (id) => {
        set({ activeConversationId: id });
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
      },

      renameConversation: (id, title) => {
        const trimmed = title.trim();
        if (!trimmed) return;
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === id ? { ...c, title: trimmed, updatedAt: Date.now() } : c
          ),
        }));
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
      },

      setFeedback: (conversationId, messageId, feedback) => {
        set((state) => ({
          conversations: state.conversations.map((conv) => {
            if (conv.id !== conversationId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === messageId
                  ? { ...m, feedback: m.feedback === feedback ? null : feedback }
                  : m
              ),
            };
          }),
        }));
      },

      setTheme: (theme) => set({ theme }),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      updateSettings: (partial) =>
        set((state) => ({
          settings: { ...state.settings, ...partial },
        })),

      clearAllConversations: () => {
        const current = get();
        if (current.conversations.length === 0) return;
        set({ conversations: [], activeConversationId: null });
      },
    }),
    {
      name: "ai-chatbot-store-v1",
      partialize: (state) => ({
        conversations: state.conversations,
        activeConversationId: state.activeConversationId,
        theme: state.theme,
        settings: state.settings,
      }),
    }
  )
);
