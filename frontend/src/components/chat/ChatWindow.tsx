"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { WelcomeScreen } from "./WelcomeScreen";
import { UserMessage } from "./UserMessage";
import { AssistantMessage } from "./AssistantMessage";
import { TypingIndicator } from "./TypingIndicator";
import { ChatComposer } from "./ChatComposer";
import type { Attachment, Conversation } from "@/types/chat";

interface ChatWindowProps {
  conversation: Conversation | null;
  isGenerating: boolean;
  animatingMessageId: string | null;
  onAnimationComplete: () => void;
  onSend: (content: string, attachments?: Attachment[]) => Promise<void> | void;
  onRegenerate: (messageId: string) => Promise<void> | void;
  onStop: () => void;
}

export function ChatWindow({
  conversation,
  isGenerating,
  animatingMessageId,
  onAnimationComplete,
  onSend,
  onRegenerate,
  onStop,
}: ChatWindowProps) {
  const setFeedback = useChatStore((s) => s.setFeedback);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const [showScrollBottom, setShowScrollBottom] = React.useState(false);

  const messages = conversation?.messages ?? [];

  const scrollToBottom = React.useCallback((behavior: ScrollBehavior = "smooth") => {
    bottomRef.current?.scrollIntoView({ behavior });
  }, []);

  React.useEffect(() => {
    scrollToBottom("smooth");
  }, [messages.length, isGenerating, scrollToBottom]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 140);
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="flex min-h-full flex-col">
            <WelcomeScreen onSelectPrompt={(prompt) => void onSend(prompt)} />
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl px-4 pb-8 pt-4">
            {messages.map((msg) =>
              msg.role === "user" ? (
                <UserMessage key={msg.id} message={msg} />
              ) : (
                <AssistantMessage
                  key={msg.id}
                  message={msg}
                  isGenerating={isGenerating || Boolean(animatingMessageId)}
                  isAnimating={msg.id === animatingMessageId}
                  onAnimationStep={() => scrollToBottom("auto")}
                  onAnimationComplete={onAnimationComplete}
                  onFeedback={(type) => {
                    if (conversation) {
                      setFeedback(conversation.id, msg.id, type);
                    }
                  }}
                  onRegenerate={() => void onRegenerate(msg.id)}
                />
              )
            )}
            {isGenerating && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {showScrollBottom && (
        <div className="pointer-events-none absolute bottom-32 left-1/2 z-20 -translate-x-1/2">
          <button
            type="button"
            onClick={() => scrollToBottom("smooth")}
            aria-label="Scroll to bottom"
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-border-default bg-bg-main text-text-primary shadow-md transition-transform hover:scale-105 hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary/40"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      )}

      <ChatComposer
        onSend={onSend}
        onStop={onStop}
        isGenerating={isGenerating || Boolean(animatingMessageId)}
      />
    </div>
  );
}
