"use client";

import * as React from "react";
import {
  Check,
  Copy,
  RefreshCw,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import type { MessageFeedback } from "@/types/chat";

interface MessageActionsProps {
  content: string;
  feedback?: MessageFeedback;
  onFeedback: (type: "like" | "dislike") => void;
  onRegenerate: () => void;
  disabled?: boolean;
}

export function MessageActions({
  content,
  feedback,
  onFeedback,
  onRegenerate,
  disabled = false,
}: MessageActionsProps) {
  const [copied, setCopied] = React.useState(false);
  const [shared, setShared] = React.useState(false);
  const [speaking, setSpeaking] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text: content });
      } else {
        await navigator.clipboard.writeText(content);
      }
      setShared(true);
      setTimeout(() => setShared(false), 1800);
    } catch {
      // Cancelled or unavailable
    }
  };

  const handleSpeak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="mt-2 flex items-center gap-0.5 opacity-90 transition-opacity group-hover:opacity-100">
      <IconButton
        size="sm"
        label={copied ? "Copied" : "Copy response"}
        onClick={handleCopy}
      >
        {copied ? (
          <Check className="h-4 w-4 text-emerald-500" />
        ) : (
          <Copy className="h-4 w-4" />
        )}
      </IconButton>

      <IconButton
        size="sm"
        label="Good response"
        active={feedback === "like"}
        onClick={() => onFeedback("like")}
      >
        <ThumbsUp
          className={`h-4 w-4 ${
            feedback === "like" ? "text-text-primary" : ""
          }`}
        />
      </IconButton>

      <IconButton
        size="sm"
        label="Bad response"
        active={feedback === "dislike"}
        onClick={() => onFeedback("dislike")}
      >
        <ThumbsDown
          className={`h-4 w-4 ${
            feedback === "dislike" ? "text-text-primary" : ""
          }`}
        />
      </IconButton>

      <IconButton
        size="sm"
        label="Regenerate response"
        disabled={disabled}
        onClick={onRegenerate}
      >
        <RefreshCw className="h-4 w-4" />
      </IconButton>

      <IconButton
        size="sm"
        label={speaking ? "Stop reading" : "Read aloud"}
        active={speaking}
        onClick={handleSpeak}
      >
        {speaking ? (
          <VolumeX className="h-4 w-4" />
        ) : (
          <Volume2 className="h-4 w-4" />
        )}
      </IconButton>

      <IconButton
        size="sm"
        label={shared ? "Copied to share" : "Share"}
        onClick={handleShare}
      >
        {shared ? (
          <Check className="h-4 w-4 text-emerald-500" />
        ) : (
          <Share2 className="h-4 w-4" />
        )}
      </IconButton>
    </div>
  );
}
