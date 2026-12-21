"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

export function WelcomeScreen() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="w-full max-w-2xl text-center"
      >
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-border-default bg-bg-secondary text-text-primary">
          <Sparkles className="h-6 w-6" strokeWidth={1.75} />
        </div>

        <h1 className="text-[28px] font-semibold tracking-tight text-text-primary sm:text-[32px]">
          How can I help you today?
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-text-secondary sm:text-base">
          Ask a question or attach a file to get started.
        </p>
      </motion.div>
    </div>
  );
}
