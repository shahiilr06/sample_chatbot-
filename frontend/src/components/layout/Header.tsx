"use client";

import * as React from "react";
import { Menu, Moon, PanelLeft, Plus, Settings, Sun } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { useTheme } from "@/hooks/useTheme";

interface HeaderProps {
  title: string;
  desktopSidebarOpen: boolean;
  onToggleDesktopSidebar: () => void;
  onOpenMobileSidebar: () => void;
  onNewChat: () => void;
  onOpenSettings: () => void;
}

export function Header({
  title,
  desktopSidebarOpen,
  onToggleDesktopSidebar,
  onOpenMobileSidebar,
  onNewChat,
  onOpenSettings,
}: HeaderProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border-default bg-bg-main px-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <div className="md:hidden">
          <IconButton
            label="Open navigation"
            tooltipSide="bottom"
            onClick={onOpenMobileSidebar}
          >
            <Menu className="h-5 w-5" />
          </IconButton>
        </div>

        {!desktopSidebarOpen && (
          <div className="hidden items-center gap-1 md:flex">
            <IconButton
              label="Open sidebar"
              tooltipSide="bottom"
              onClick={onToggleDesktopSidebar}
            >
              <PanelLeft className="h-5 w-5" />
            </IconButton>
            <IconButton
              label="New chat"
              tooltipSide="bottom"
              onClick={onNewChat}
            >
              <Plus className="h-5 w-5" />
            </IconButton>
          </div>
        )}

        <h2 className="truncate text-sm font-semibold text-text-primary sm:text-base">
          {title}
        </h2>
      </div>

      <div className="flex items-center gap-1">
        <IconButton
          label={
            mounted && resolvedTheme === "dark"
              ? "Switch to light mode"
              : "Switch to dark mode"
          }
          tooltipSide="bottom"
          onClick={toggleTheme}
        >
          {mounted && resolvedTheme === "dark" ? (
            <Sun className="h-[18px] w-[18px]" />
          ) : (
            <Moon className="h-[18px] w-[18px]" />
          )}
        </IconButton>

        <IconButton
          label="Settings"
          tooltipSide="bottom"
          onClick={onOpenSettings}
        >
          <Settings className="h-[18px] w-[18px]" />
        </IconButton>
      </div>
    </header>
  );
}
