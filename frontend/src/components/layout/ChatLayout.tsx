"use client";

import * as React from "react";
import { useChat } from "@/hooks/useChat";
import { useSidebar } from "@/hooks/useSidebar";
import { useTheme } from "@/hooks/useTheme";
import { useChatStore } from "@/store/chatStore";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { SettingsModal } from "@/components/chat/SettingsModal";

export function ChatLayout() {
  useTheme();
  const {
    sidebarOpen,
    toggleDesktopSidebar,
    mobileOpen,
    setMobileOpen,
  } = useSidebar();
  const {
    activeConversation,
    isGenerating,
    animatingMessageId,
    clearAnimatingMessage,
    sendMessage,
    regenerateFromMessage,
    stopGeneration,
  } = useChat();
  const createConversation = useChatStore((s) => s.createConversation);
  const hydrateFromServer = useChatStore((s) => s.hydrateFromServer);
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  React.useEffect(() => {
    void hydrateFromServer();
  }, [hydrateFromServer]);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-bg-main text-text-primary">
      <Sidebar
        desktopOpen={sidebarOpen}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onToggleDesktop={toggleDesktopSidebar}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <Header
          title={activeConversation?.title || "New Chat"}
          desktopSidebarOpen={sidebarOpen}
          onToggleDesktopSidebar={toggleDesktopSidebar}
          onOpenMobileSidebar={() => setMobileOpen(true)}
          onNewChat={createConversation}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <ChatWindow
          conversation={activeConversation}
          isGenerating={isGenerating}
          animatingMessageId={animatingMessageId}
          onAnimationComplete={clearAnimatingMessage}
          onSend={sendMessage}
          onRegenerate={regenerateFromMessage}
          onStop={stopGeneration}
        />
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
