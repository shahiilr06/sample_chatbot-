"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { MarkdownRenderer } from "@/components/markdown/MarkdownRenderer";
import { ErrorMessage } from "./ErrorMessage";
import { MessageActions } from "./MessageActions";
import { MessageAvatar } from "./MessageAvatar";
import { MessageTimestamp } from "./MessageTimestamp";
import type { Message } from "@/types/chat";

interface AssistantMessageProps {
  message: Message;
  onFeedback: (type: "like" | "dislike") => void;
  onRegenerate: () => void;
  isGenerating?: boolean;
}

export function AssistantMessage({
  message,
  onFeedback,
  onRegenerate,
  isGenerating = false,
}: AssistantMessageProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="group flex items-start gap-4 py-3"
    >
      <div className="pt-0.5">
        <MessageAvatar role="assistant" />
      </div>
      <div className="min-w-0 flex-1">
        {message.isError ? (
          <ErrorMessage message={message.content} onRetry={onRegenerate} />
        ) : (
          <>
            <MarkdownRenderer content={message.content} />
            <div className="mt-1 flex items-center justify-between gap-2">
              <MessageActions
                content={message.content}
                feedback={message.feedback}
                onFeedback={onFeedback}
                onRegenerate={onRegenerate}
                disabled={isGenerating}
              />
              <MessageTimestamp timestamp={message.createdAt} />
            </div>
          </>
        )}
      </div>
    </motion.article>
  );
}
