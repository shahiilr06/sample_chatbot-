"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { AttachmentPreview } from "./AttachmentPreview";
import { MessageTimestamp } from "./MessageTimestamp";
import type { Message } from "@/types/chat";

interface UserMessageProps {
  message: Message;
}

export function UserMessage({ message }: UserMessageProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="flex flex-col items-end gap-1.5 py-3"
    >
      {message.attachments && message.attachments.length > 0 && (
        <div className="max-w-[85%] sm:max-w-[75%]">
          <AttachmentPreview attachments={message.attachments} />
        </div>
      )}
      <div className="max-w-[85%] rounded-2xl bg-user-bubble px-4 py-2.5 text-[15px] leading-relaxed text-text-primary sm:max-w-[75%]">
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
      </div>
      <MessageTimestamp timestamp={message.createdAt} />
    </motion.article>
  );
}
