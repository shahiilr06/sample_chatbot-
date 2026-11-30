"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useChatStore } from "@/store/chatStore";
import { useTheme } from "@/hooks/useTheme";
import type { ThemeMode } from "@/types/chat";

const settingsSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(40, "Display name must be 40 characters or fewer"),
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
  const updateSettings = useChatStore((s) => s.updateSettings);
  const clearAllConversations = useChatStore((s) => s.clearAllConversations);
  const { theme, setTheme } = useTheme();
  const [confirmClear, setConfirmClear] = React.useState(false);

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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      description="Customize your theme, assistant instructions, and preferences."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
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

        <div>
          <label
            htmlFor="displayName"
            className="mb-1.5 block text-sm font-medium text-text-primary"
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
            htmlFor="systemPrompt"
            className="mb-1.5 block text-sm font-medium text-text-primary"
          >
            Custom Instructions (optional)
          </label>
          <textarea
            id="systemPrompt"
            rows={3}
            placeholder="e.g., Be concise and include TypeScript examples when relevant."
            {...register("systemPrompt")}
            className="w-full resize-none rounded-lg border border-border-default bg-bg-secondary px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:border-action-primary focus:outline-none"
          />
          {errors.systemPrompt && (
            <p className="mt-1 text-xs text-red-500">
              {errors.systemPrompt.message}
            </p>
          )}
        </div>

        <div className="space-y-2.5">
          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border-default bg-bg-secondary px-3 py-2.5 text-sm">
            <span>Show message timestamps</span>
            <input
              type="checkbox"
              {...register("showTimestamps")}
              className="h-4 w-4 accent-action-primary"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border-default bg-bg-secondary px-3 py-2.5 text-sm">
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
    </Modal>
  );
}
