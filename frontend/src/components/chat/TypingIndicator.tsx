"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { MessageAvatar } from "./MessageAvatar";

export function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="flex items-start gap-4 py-3"
      aria-label="Assistant is thinking"
    >
      <MessageAvatar role="assistant" />
      <div className="flex items-center gap-1.5 pt-2">
        {[0, 1, 2].map((dot) => (
          <motion.span
            key={dot}
            className="h-1.5 w-1.5 rounded-full bg-text-secondary"
            animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
            transition={{
              duration: 0.9,
              repeat: Infinity,
              delay: dot * 0.16,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>
    </motion.div>
  );
}
