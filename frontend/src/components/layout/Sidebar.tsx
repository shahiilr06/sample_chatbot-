"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  History,
  MessageSquare,
  MoreHorizontal,
  PanelLeft,
  Pencil,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Dropdown, DropdownItem } from "@/components/ui/Dropdown";
import { cn } from "@/lib/utils";
import type { Conversation } from "@/types/chat";

interface SidebarProps {
  desktopOpen: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onToggleDesktop: () => void;
  onOpenSettings: () => void;
}

function SidebarContent({
  onSelectOrNew,
  onToggleDesktop,
  onCloseMobile,
  isMobile,
  onOpenSettings,
}: {
  onSelectOrNew?: () => void;
  onToggleDesktop: () => void;
  onCloseMobile: () => void;
  isMobile: boolean;
  onOpenSettings: () => void;
}) {
  const conversations = useChatStore((s) => s.conversations);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const searchQuery = useChatStore((s) => s.searchQuery);
  const displayName = useChatStore((s) => s.settings.displayName);
  const createConversation = useChatStore((s) => s.createConversation);
  const selectConversation = useChatStore((s) => s.selectConversation);
  const deleteConversation = useChatStore((s) => s.deleteConversation);
  const renameConversation = useChatStore((s) => s.renameConversation);
  const setSearchQuery = useChatStore((s) => s.setSearchQuery);

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editTitle, setEditTitle] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, searchQuery]);

  const now = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const recentConversations = filtered.filter(
    (c) => now - c.updatedAt < oneDayMs
  );
  const olderConversations = filtered.filter(
    (c) => now - c.updatedAt >= oneDayMs
  );

  const handleNewChat = () => {
    createConversation();
    onSelectOrNew?.();
  };

  const handleStartRename = (conv: Conversation) => {
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const handleSaveRename = (id: string) => {
    if (editTitle.trim()) {
      renameConversation(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const renderGroup = (label: string, items: Conversation[]) => {
    if (items.length === 0) return null;
    return (
      <div className="mb-4">
        <div className="mb-1.5 flex items-center gap-1.5 px-2.5 text-[11px] font-medium uppercase tracking-wider text-text-secondary">
          <History className="h-3 w-3" />
          <span>{label}</span>
        </div>
        <ul className="space-y-0.5">
          {items.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isEditing = editingId === conv.id;

            return (
              <li key={conv.id} className="group relative">
                {isEditing ? (
                  <div className="flex items-center gap-1 rounded-lg bg-bg-hover px-2 py-1.5">
                    <input
                      autoFocus
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSaveRename(conv.id);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="min-w-0 flex-1 bg-transparent text-sm text-text-primary focus:outline-none"
                    />
                    <IconButton
                      size="sm"
                      label="Save title"
                      onClick={() => handleSaveRename(conv.id)}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                ) : (
                  <div
                    className={cn(
                      "flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors",
                      isActive
                        ? "bg-bg-hover font-medium text-text-primary"
                        : "text-text-secondary hover:bg-bg-hover hover:text-text-primary"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        selectConversation(conv.id);
                        onSelectOrNew?.();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none"
                    >
                      <MessageSquare className="h-4 w-4 shrink-0 opacity-70" />
                      <span className="truncate">{conv.title}</span>
                    </button>

                    <div
                      className={cn(
                        "ml-1 shrink-0 transition-opacity",
                        isActive
                          ? "opacity-100"
                          : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                      )}
                    >
                      <Dropdown
                        trigger={
                          <IconButton
                            size="sm"
                            label="Conversation options"
                            className="h-7 w-7"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </IconButton>
                        }
                      >
                        <DropdownItem onClick={() => handleStartRename(conv)}>
                          <Pencil className="h-3.5 w-3.5" />
                          Rename
                        </DropdownItem>
                        <DropdownItem
                          destructive
                          onClick={() => deleteConversation(conv.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </DropdownItem>
                      </Dropdown>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col bg-bg-secondary text-text-primary">
      {/* Top brand & collapse */}
      <div className="flex items-center justify-between px-3 py-3">
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-border-default bg-bg-main">
            <Sparkles className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <span className="text-sm font-semibold tracking-tight">
            AI Assistant
          </span>
        </div>

        {isMobile ? (
          <IconButton label="Close sidebar" onClick={onCloseMobile}>
            <X className="h-4 w-4" />
          </IconButton>
        ) : (
          <IconButton
            label="Collapse sidebar"
            tooltipSide="right"
            onClick={onToggleDesktop}
          >
            <PanelLeft className="h-4 w-4" />
          </IconButton>
        )}
      </div>

      {/* New chat + Search */}
      <div className="space-y-2 px-3 pb-3">
        <Button
          onClick={handleNewChat}
          variant="primary"
          className="w-full justify-start"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </Button>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats..."
            aria-label="Search conversations"
            className="h-9 w-full rounded-lg border border-border-default bg-bg-main pl-8 pr-3 text-xs text-text-primary placeholder:text-text-secondary focus:border-text-secondary/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Conversation list */}
      <nav
        aria-label="Conversation history"
        className="flex-1 overflow-y-auto px-2 py-1"
      >
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-text-secondary">
            {conversations.length === 0
              ? "No conversations yet. Start a new chat above."
              : "No matching conversations."}
          </div>
        ) : (
          <>
            {renderGroup("Recent", recentConversations)}
            {renderGroup("History", olderConversations)}
          </>
        )}
      </nav>

      {/* Bottom profile & settings */}
      <div className="border-t border-border-default p-2.5">
        <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border-default bg-bg-main">
              <UserRound className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{displayName}</p>
              <p className="text-[11px] text-text-secondary">Workspace</p>
            </div>
          </div>
          <IconButton
            size="sm"
            label="Settings"
            tooltipSide="top"
            onClick={onOpenSettings}
          >
            <Settings className="h-4 w-4" />
          </IconButton>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({
  desktopOpen,
  mobileOpen,
  onCloseMobile,
  onToggleDesktop,
  onOpenSettings,
}: SidebarProps) {
  return (
    <>
      {/* Desktop collapsible sidebar */}
      <motion.aside
        initial={false}
        animate={{
          width: desktopOpen ? 260 : 0,
          opacity: desktopOpen ? 1 : 0,
        }}
        transition={{ duration: 0.2, ease: "easeInOut" }}
        className="hidden h-full shrink-0 overflow-hidden border-r border-border-default md:block"
        aria-hidden={!desktopOpen}
      >
        <div className="h-full w-[260px]">
          <SidebarContent
            isMobile={false}
            onToggleDesktop={onToggleDesktop}
            onCloseMobile={onCloseMobile}
            onOpenSettings={onOpenSettings}
          />
        </div>
      </motion.aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/50"
            />
            <motion.aside
              initial={{ x: -270 }}
              animate={{ x: 0 }}
              exit={{ x: -270 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="relative z-10 h-full w-[265px] border-r border-border-default shadow-xl"
            >
              <SidebarContent
                isMobile
                onSelectOrNew={onCloseMobile}
                onToggleDesktop={onToggleDesktop}
                onCloseMobile={onCloseMobile}
                onOpenSettings={() => {
                  onCloseMobile();
                  onOpenSettings();
                }}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
