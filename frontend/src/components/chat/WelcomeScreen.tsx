"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Code, FileText, Sparkles, Terminal, Wand2 } from "lucide-react";
import { Card } from "@/components/ui/Card";

interface WelcomeScreenProps {
  onSelectPrompt: (prompt: string) => void;
}

const SUGGESTED_PROMPTS = [
  {
    icon: Code,
    title: "Write clean TypeScript",
    description: "Create a reusable debounced search hook with cleanup",
    prompt:
      "Write a clean, reusable TypeScript React hook `useDebounce` with proper types, cleanup, and an example usage.",
  },
  {
    icon: FileText,
    title: "Summarize & structure",
    description: "Turn rough notes into an executive summary table",
    prompt:
      "Explain the differences between REST, GraphQL, and gRPC in a concise comparison table.",
  },
  {
    icon: Terminal,
    title: "Debug an issue",
    description: "Diagnose a Docker or Linux server configuration",
    prompt:
      "Give me a quick checklist for debugging a 502 Bad Gateway error behind Nginx and FastAPI.",
  },
  {
    icon: Wand2,
    title: "Last-minute exam prep",
    description: "Get high-yield 80/20 notes, mnemonics, and a quick quiz",
    prompt:
      "I have an exam soon. Give me a high-yield 80/20 summary, key exam traps, and 3 quick practice questions on Operating System Deadlocks.",
  },
];

export function WelcomeScreen({ onSelectPrompt }: WelcomeScreenProps) {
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
          Ask a question, paste code, attach a file, or pick a prompt below to
          get started.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
          {SUGGESTED_PROMPTS.map((item) => {
            const Icon = item.icon;
            return (
              <Card
                key={item.title}
                interactive
                role="button"
                tabIndex={0}
                onClick={() => onSelectPrompt(item.prompt)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectPrompt(item.prompt);
                  }
                }}
                className="flex items-start gap-3 p-3.5"
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-default bg-bg-secondary text-text-primary">
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-text-primary">
                    {item.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-text-secondary">
                    {item.description}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
