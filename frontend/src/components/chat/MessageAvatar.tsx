import * as React from "react";
import { Sparkles, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

interface MessageAvatarProps {
  role: "user" | "assistant";
}

export function MessageAvatar({ role }: MessageAvatarProps) {
  if (role === "user") {
    return (
      <div
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-default bg-bg-secondary text-text-primary"
      >
        <UserRound className="h-4 w-4" strokeWidth={1.75} />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-default bg-bg-main text-text-primary"
      )}
    >
      <Sparkles className="h-4 w-4" strokeWidth={1.75} />
    </div>
  );
}
