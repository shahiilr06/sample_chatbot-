"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { ExternalLink, Globe } from "lucide-react";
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
            {message.toolUses && message.toolUses.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {message.toolUses.map((tool) => (
                  <span
                    key={tool}
                    className="inline-flex items-center gap-1 rounded-md border border-border-default bg-bg-secondary px-2 py-0.5 text-[11px] font-medium text-text-secondary"
                  >
                    <Globe className="h-3 w-3" />
                    {tool}
                  </span>
                ))}
              </div>
            )}

            <MarkdownRenderer content={message.content} />

            {message.sources && message.sources.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {message.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-[240px] items-center gap-1.5 rounded-lg border border-border-default bg-bg-secondary px-2.5 py-1 text-xs text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate">{src.title}</span>
                  </a>
                ))}
              </div>
            )}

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
