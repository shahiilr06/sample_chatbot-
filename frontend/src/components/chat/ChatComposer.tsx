"use client";

import * as React from "react";
import {
  AudioLines,
  Globe,
  Image as ImageIcon,
  Mic,
  MicOff,
  Paperclip,
  Send,
  Square,
} from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { IconButton } from "@/components/ui/IconButton";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AttachmentPreview } from "./AttachmentPreview";
import { generateId } from "@/lib/utils";
import type { Attachment } from "@/types/chat";

interface ChatComposerProps {
  onSend: (content: string, attachments?: Attachment[]) => Promise<void> | void;
  onStop: () => void;
  isGenerating: boolean;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEvent {
  results: {
    length: number;
    [index: number]: {
      [index: number]: { transcript: string };
    };
  };
}

export function ChatComposer({
  onSend,
  onStop,
  isGenerating,
}: ChatComposerProps) {
  const [value, setValue] = React.useState("");
  const [attachments, setAttachments] = React.useState<Attachment[]>([]);
  const [isListening, setIsListening] = React.useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = React.useState(false);
  const [voiceStatus, setVoiceStatus] = React.useState<string>("");
  const webSearchEnabled = useChatStore((s) => s.webSearchEnabled);
  const setWebSearchEnabled = useChatStore((s) => s.setWebSearchEnabled);

  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const imageInputRef = React.useRef<HTMLInputElement>(null);
  const recognitionRef = React.useRef<SpeechRecognitionInstance | null>(null);

  const adjustHeight = React.useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, []);

  React.useEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const nextAttachments: Attachment[] = [];

    for (const file of Array.from(files).slice(0, 5)) {
      const id = generateId();
      if (file.type.startsWith("image/")) {
        const previewUrl = await new Promise<string | undefined>((resolve) => {
          const reader = new FileReader();
          reader.onload = () =>
            resolve(typeof reader.result === "string" ? reader.result : undefined);
          reader.onerror = () => resolve(undefined);
          reader.readAsDataURL(file);
        });
        nextAttachments.push({
          id,
          name: file.name,
          type: file.type,
          size: file.size,
          previewUrl,
        });
      } else {
        const isTextLike =
          file.type.startsWith("text/") ||
          /\.(txt|md|json|csv|js|ts|tsx|jsx|py|html|css|yml|yaml|xml|log)$/i.test(
            file.name
          );
        const textContent = isTextLike ? await file.text() : undefined;
        nextAttachments.push({
          id,
          name: file.name,
          type: file.type || "application/octet-stream",
          size: file.size,
          textContent,
        });
      }
    }

    setAttachments((prev) => [...prev, ...nextAttachments]);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isGenerating) return;
    const trimmed = value.trim();
    if (!trimmed && attachments.length === 0) return;

    const currentAttachments = attachments;
    setValue("");
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    await onSend(trimmed, currentAttachments);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const toggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRecognition =
      win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceStatus(
        "Voice dictation is not supported in this browser. Try Chrome or Edge."
      );
      setVoiceModalOpen(true);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      const transcript = Array.from({ length: event.results.length })
        .map((_, idx) => event.results[idx][0].transcript)
        .join(" ");
      setValue((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const canSend = value.trim().length > 0 || attachments.length > 0;

  return (
    <>
      <div className="sticky bottom-0 z-20 bg-gradient-to-t from-bg-main via-bg-main to-transparent px-4 pb-4 pt-2">
        <form
          onSubmit={handleSubmit}
          className="mx-auto w-full max-w-3xl"
          aria-label="Message composer"
        >
          <div className="rounded-2xl border border-border-default bg-composer-bg p-2.5 shadow-composer transition-colors focus-within:border-text-secondary/50 dark:shadow-composer-dark">
            {attachments.length > 0 && (
              <div className="mb-2.5 px-1">
                <AttachmentPreview
                  attachments={attachments}
                  onRemove={(id) =>
                    setAttachments((prev) => prev.filter((a) => a.id !== id))
                  }
                />
              </div>
            )}

            <textarea
              ref={textareaRef}
              rows={1}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Message AI Assistant..."
              aria-label="Chat message input"
              className="max-h-[200px] min-h-[40px] w-full resize-none bg-transparent px-2 py-1.5 text-[15px] leading-relaxed text-text-primary placeholder:text-text-secondary focus:outline-none"
            />

            <div className="mt-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-0.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleFilesSelected(e.target.files);
                    e.target.value = "";
                  }}
                />
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleFilesSelected(e.target.files);
                    e.target.value = "";
                  }}
                />

                <IconButton
                  size="sm"
                  label="Attach file"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="h-[18px] w-[18px]" />
                </IconButton>

                <IconButton
                  size="sm"
                  label="Upload image"
                  onClick={() => imageInputRef.current?.click()}
                >
                  <ImageIcon className="h-[18px] w-[18px]" />
                </IconButton>

                <IconButton
                  size="sm"
                  label={isListening ? "Stop dictation" : "Voice input"}
                  active={isListening}
                  onClick={toggleMic}
                >
                  {isListening ? (
                    <MicOff className="h-[18px] w-[18px] text-red-500" />
                  ) : (
                    <Mic className="h-[18px] w-[18px]" />
                  )}
                </IconButton>

                <button
                  type="button"
                  onClick={() => setWebSearchEnabled(!webSearchEnabled)}
                  aria-pressed={webSearchEnabled}
                  title="Search the web using Tavily MCP"
                  className={`ml-1 inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    webSearchEnabled
                      ? "border-action-primary bg-action-primary text-action-primary-fg"
                      : "border-border-default bg-bg-secondary text-text-secondary hover:bg-bg-hover hover:text-text-primary"
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Search</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <IconButton
                  size="sm"
                  label="Voice mode"
                  onClick={() => {
                    setVoiceStatus(
                      "Use the microphone button to dictate your message, or click Start Dictation below."
                    );
                    setVoiceModalOpen(true);
                  }}
                >
                  <AudioLines className="h-[18px] w-[18px]" />
                </IconButton>

                {isGenerating ? (
                  <IconButton
                    size="sm"
                    variant="primary"
                    label="Stop generating"
                    onClick={onStop}
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </IconButton>
                ) : (
                  <IconButton
                    type="submit"
                    size="sm"
                    variant="primary"
                    label="Send message"
                    disabled={!canSend}
                  >
                    <Send className="h-4 w-4" />
                  </IconButton>
                )}
              </div>
            </div>
          </div>

          <p className="mt-2 text-center text-[11px] text-text-secondary">
            Enter to send · Shift + Enter for new line · AI can make mistakes
          </p>
        </form>
      </div>

      <Modal
        open={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        title="Voice Mode"
        description="Speak naturally to dictate your prompt."
      >
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-border-default bg-bg-secondary">
            <AudioLines className="h-7 w-7 text-text-primary" />
          </div>
          <p className="text-sm text-text-secondary">{voiceStatus}</p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={() => setVoiceModalOpen(false)}
            >
              Close
            </Button>
            <Button
              onClick={() => {
                setVoiceModalOpen(false);
                toggleMic();
              }}
            >
              <Mic className="h-4 w-4" />
              Start Dictation
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
