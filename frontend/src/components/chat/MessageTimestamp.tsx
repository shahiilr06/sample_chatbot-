"use client";

import * as React from "react";
import { formatTimestamp } from "@/lib/utils";
import { useChatStore } from "@/store/chatStore";

interface MessageTimestampProps {
  timestamp: number;
}

export function MessageTimestamp({ timestamp }: MessageTimestampProps) {
  const showTimestamps = useChatStore((s) => s.settings.showTimestamps);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!showTimestamps || !mounted) return null;

  return (
    <time
      dateTime={new Date(timestamp).toISOString()}
      className="text-[11px] text-text-secondary"
    >
      {formatTimestamp(timestamp)}
    </time>
  );
}
