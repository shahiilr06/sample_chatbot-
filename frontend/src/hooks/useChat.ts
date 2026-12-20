"use client";

import { useCallback, useRef, useState } from "react";
import { useChatStore } from "@/store/chatStore";
import { generateId } from "@/lib/utils";
import type { Attachment, Message } from "@/types/chat";

function buildMessagePayloadContent(
  content: string,
  attachments?: Attachment[]
): string {
  if (!attachments || attachments.length === 0) return content;

  const attachmentNotes = attachments.map((att) => {
    if (att.textContent) {
      const snippet = att.textContent.slice(0, 6000);
      return `\n\n[Attached file: ${att.name}]\n\`\`\`\n${snippet}\n\`\`\``;
    }
    return `\n\n[Attached file: ${att.name} (${att.type || "file"})]`;
  });

  return `${content}${attachmentNotes.join("")}`.trim();
}

export function useChat() {
  const conversations = useChatStore((s) => s.conversations);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const settings = useChatStore((s) => s.settings);
  const webSearchEnabled = useChatStore((s) => s.webSearchEnabled);
  const createConversation = useChatStore((s) => s.createConversation);
  const addMessage = useChatStore((s) => s.addMessage);
  const removeMessagesFrom = useChatStore((s) => s.removeMessagesFrom);
  const refreshMemories = useChatStore((s) => s.refreshMemories);

  const [isGenerating, setIsGenerating] = useState(false);
  const [animatingMessageId, setAnimatingMessageId] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;

  const requestCompletion = useCallback(
    async (
      conversationId: string,
      historyMessages: Message[],
      newUserMessage?: Message
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsGenerating(true);

      const assistantId = generateId();

      try {
        const apiMessages = historyMessages
          .filter((m) => !m.isError)
          .map((m) => ({
            role: m.role,
            content: buildMessagePayloadContent(m.content, m.attachments),
          }));

        if (settings.systemPrompt.trim()) {
          apiMessages.unshift({
            role: "system",
            content: settings.systemPrompt.trim(),
          });
        }

        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversation_id: conversationId,
            assistant_message_id: assistantId,
            web_search: webSearchEnabled,
            use_mcp: true,
            user_message: newUserMessage
              ? {
                  id: newUserMessage.id,
                  content: newUserMessage.content,
                  attachments: newUserMessage.attachments,
                  createdAt: newUserMessage.createdAt,
                }
              : undefined,
            messages: apiMessages,
          }),
          signal: controller.signal,
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            data.detail || "The assistant could not complete the request."
          );
        }

        const assistantContent =
          data?.message?.content ?? "No response received from the model.";

        const resolvedId = data?.message?.id || assistantId;
        setAnimatingMessageId(resolvedId);
        addMessage(conversationId, {
          id: resolvedId,
          role: "assistant",
          content: assistantContent,
          createdAt: data?.message?.createdAt || Date.now(),
          toolUses: data?.message?.toolUses,
          sources: data?.message?.sources,
        });

        setTimeout(() => {
          void refreshMemories();
        }, 1800);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Something went wrong while contacting the server.";
        addMessage(conversationId, {
          id: generateId(),
          role: "assistant",
          content: message,
          createdAt: Date.now(),
          isError: true,
        });
      } finally {
        setIsGenerating(false);
        abortControllerRef.current = null;
      }
    },
    [addMessage, refreshMemories, settings.systemPrompt, webSearchEnabled]
  );

  const sendMessage = useCallback(
    async (rawContent: string, attachments?: Attachment[]) => {
      const content = rawContent.trim();
      if (!content && (!attachments || attachments.length === 0)) return;
      if (isGenerating) return;

      const convId = activeConversationId ?? createConversation();
      const existing =
        useChatStore
          .getState()
          .conversations.find((c) => c.id === convId)?.messages ?? [];

      const userMessage: Message = {
        id: generateId(),
        role: "user",
        content: content || "Please analyze the attached file(s).",
        createdAt: Date.now(),
        attachments: attachments && attachments.length > 0 ? attachments : undefined,
      };

      addMessage(convId, userMessage);
      await requestCompletion(convId, [...existing, userMessage], userMessage);
    },
    [
      activeConversationId,
      addMessage,
      createConversation,
      isGenerating,
      requestCompletion,
    ]
  );

  const regenerateFromMessage = useCallback(
    async (messageId: string) => {
      if (!activeConversation || isGenerating) return;
      const idx = activeConversation.messages.findIndex(
        (m) => m.id === messageId
      );
      if (idx === -1) return;

      const historyBefore = activeConversation.messages.slice(0, idx);
      if (historyBefore.length === 0) return;

      removeMessagesFrom(activeConversation.id, messageId);
      await requestCompletion(activeConversation.id, historyBefore);
    },
    [
      activeConversation,
      isGenerating,
      removeMessagesFrom,
      requestCompletion,
    ]
  );

  const stopGeneration = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsGenerating(false);
    setAnimatingMessageId(null);
  }, []);

  const clearAnimatingMessage = useCallback(() => {
    setAnimatingMessageId(null);
  }, []);

  return {
    activeConversation,
    isGenerating,
    animatingMessageId,
    clearAnimatingMessage,
    sendMessage,
    regenerateFromMessage,
    stopGeneration,
  };
}
