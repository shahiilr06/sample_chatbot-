"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Brain, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useChatStore } from "@/store/chatStore";
import { useTheme } from "@/hooks/useTheme";
import type { MemoryCategory, ThemeMode } from "@/types/chat";

const settingsSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(40, "Display name must be 40 characters or fewer"),
  roleOrBio: z
    .string()
    .max(300, "Role / bio must be 300 characters or fewer"),
  techStack: z
    .string()
    .max(300, "Tech stack must be 300 characters or fewer"),
  preferredTone: z
    .string()
    .max(120, "Preferred tone must be 120 characters or fewer"),
  systemPrompt: z
    .string()
    .max(1000, "Custom instructions must be 1000 characters or fewer"),
  showTimestamps: z.boolean(),
  showLineNumbers: z.boolean(),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const settings = useChatStore((s) => s.settings);
  const memories = useChatStore((s) => s.memories);
  const updateSettings = useChatStore((s) => s.updateSettings);
  const clearAllConversations = useChatStore((s) => s.clearAllConversations);
  const addMemory = useChatStore((s) => s.addMemory);
  const deleteMemory = useChatStore((s) => s.deleteMemory);
  const clearAllMemories = useChatStore((s) => s.clearAllMemories);
  const { theme, setTheme } = useTheme();

  const [tab, setTab] = React.useState<"profile" | "memory">("profile");
  const [confirmClear, setConfirmClear] = React.useState(false);
  const [newMemoryText, setNewMemoryText] = React.useState("");
  const [newMemoryCategory, setNewMemoryCategory] =
    React.useState<MemoryCategory>("fact");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: settings,
  });

  React.useEffect(() => {
    if (open) {
      reset(settings);
      setConfirmClear(false);
    }
  }, [open, reset, settings]);

  const onSubmit = (values: SettingsFormValues) => {
    updateSettings(values);
    onClose();
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMemoryText.trim();
    if (!trimmed) return;
    setNewMemoryText("");
    await addMemory(trimmed, newMemoryCategory);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings & AI Memory"
      description="Manage your profile memory, long-term facts, and appearance."
      className="max-w-xl"
    >
      <div className="mb-4 flex gap-1 rounded-xl border border-border-default bg-bg-secondary p-1">
        <button
          type="button"
          onClick={() => setTab("profile")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            tab === "profile"
              ? "bg-bg-main text-text-primary shadow-sm"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Profile & Preferences
        </button>
        <button
          type="button"
          onClick={() => setTab("memory")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            tab === "memory"
              ? "bg-bg-main text-text-primary shadow-sm"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          <Brain className="h-3.5 w-3.5" />
          Long-Term Memory ({memories.length})
        </button>
      </div>

      {tab === "profile" ? (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="max-h-[65vh] space-y-4 overflow-y-auto pr-1"
        >
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-secondary">
              Theme
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["light", "dark", "system"] as ThemeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTheme(mode)}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition-colors ${
                    theme === mode
                      ? "border-action-primary bg-action-primary text-action-primary-fg"
                      : "border-border-default bg-bg-secondary text-text-primary hover:bg-bg-hover"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="displayName"
                className="mb-1 block text-sm font-medium text-text-primary"
              >
                Display Name
              </label>
              <input
                id="displayName"
                type="text"
                {...register("displayName")}
                className="w-full rounded-lg border border-border-default bg-bg-secondary px-3 py-2 text-sm text-text-primary focus:border-action-primary focus:outline-none"
              />
              {errors.displayName && (
                <p className="mt-1 text-xs text-red-500">
                  {errors.displayName.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="preferredTone"
                className="mb-1 block text-sm font-medium text-text-primary"
              >
                Preferred Tone
              </label>
              <input
                id="preferredTone"
                type="text"
                placeholder="e.g., concise and technical"
                {...register("preferredTone")}
                className="w-full rounded-lg border border-border-default bg-bg-secondary px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:border-action-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="roleOrBio"
                className="mb-1 block text-sm font-medium text-text-primary"
              >
                Role / Bio
              </label>
              <input
                id="roleOrBio"
                type="text"
                placeholder="e.g., Full-stack developer"
                {...register("roleOrBio")}
                className="w-full rounded-lg border border-border-default bg-bg-secondary px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:border-action-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="techStack"
                className="mb-1 block text-sm font-medium text-text-primary"
              >
                Tech Stack / Context
              </label>
              <input
                id="techStack"
                type="text"
                placeholder="e.g., Next.js, FastAPI, SQLite"
                {...register("techStack")}
                className="w-full rounded-lg border border-border-default bg-bg-secondary px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:border-action-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="systemPrompt"
              className="mb-1 block text-sm font-medium text-text-primary"
            >
              Custom Instructions
            </label>
            <textarea
              id="systemPrompt"
              rows={2}
              placeholder="e.g., Always include TypeScript types and explain trade-offs."
              {...register("systemPrompt")}
              className="w-full resize-none rounded-lg border border-border-default bg-bg-secondary px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:border-action-primary focus:outline-none"
            />
            {errors.systemPrompt && (
              <p className="mt-1 text-xs text-red-500">
                {errors.systemPrompt.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border-default bg-bg-secondary px-3 py-2 text-sm">
              <span>Show message timestamps</span>
              <input
                type="checkbox"
                {...register("showTimestamps")}
                className="h-4 w-4 accent-action-primary"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border-default bg-bg-secondary px-3 py-2 text-sm">
              <span>Show line numbers in code blocks</span>
              <input
                type="checkbox"
                {...register("showLineNumbers")}
                className="h-4 w-4 accent-action-primary"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default pt-4">
            {confirmClear ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  clearAllConversations();
                  setConfirmClear(false);
                  onClose();
                }}
              >
                Confirm clear history
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmClear(true)}
                className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear all chats
              </Button>
            )}

            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" isLoading={isSubmitting}>
                Save changes
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <form onSubmit={handleAddMemory} className="flex flex-col gap-2 sm:flex-row">
            <select
              value={newMemoryCategory}
              onChange={(e) =>
                setNewMemoryCategory(e.target.value as MemoryCategory)
              }
              aria-label="Memory category"
              className="rounded-lg border border-border-default bg-bg-secondary px-2.5 py-2 text-sm text-text-primary focus:outline-none"
            >
              <option value="fact">Fact</option>
              <option value="project">Project</option>
              <option value="preference">Preference</option>
            </select>
            <input
              type="text"
              value={newMemoryText}
              onChange={(e) => setNewMemoryText(e.target.value)}
              placeholder="Add a fact or project context to remember..."
              className="min-w-0 flex-1 rounded-lg border border-border-default bg-bg-secondary px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:border-action-primary focus:outline-none"
            />
            <Button type="submit" size="md" disabled={!newMemoryText.trim()}>
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </form>

          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {memories.length === 0 ? (
              <div className="rounded-xl border border-border-default bg-bg-secondary px-4 py-8 text-center text-sm text-text-secondary">
                No long-term memories stored yet. As you chat, important facts,
                preferences, and project context are automatically saved to
                SQLite.
              </div>
            ) : (
              memories.map((mem) => (
                <div
                  key={mem.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-border-default bg-bg-secondary px-3.5 py-2.5 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <span className="mb-1 inline-block rounded-md border border-border-default bg-bg-main px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-text-secondary">
                      {mem.category}
                    </span>
                    <p className="leading-relaxed text-text-primary">
                      {mem.content}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete memory"
                    onClick={() => void deleteMemory(mem.id)}
                    className="mt-0.5 rounded-md p-1 text-text-secondary transition-colors hover:bg-bg-hover hover:text-red-500"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between border-t border-border-default pt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={memories.length === 0}
              onClick={() => void clearAllMemories()}
              className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all memories
            </Button>
            <Button type="button" variant="secondary" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
