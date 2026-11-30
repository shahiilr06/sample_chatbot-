"use client";

import { useEffect, useState } from "react";
import { useChatStore } from "@/store/chatStore";

export function useSidebar() {
  const sidebarOpen = useChatStore((s) => s.sidebarOpen);
  const setSidebarOpen = useChatStore((s) => s.setSidebarOpen);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mobileOpen) {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  return {
    sidebarOpen,
    setSidebarOpen,
    toggleDesktopSidebar: () => setSidebarOpen(!sidebarOpen),
    mobileOpen,
    setMobileOpen,
    toggleMobileSidebar: () => setMobileOpen((prev) => !prev),
  };
}
