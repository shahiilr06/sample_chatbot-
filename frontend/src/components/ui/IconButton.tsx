"use client";

import * as React from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip } from "./Tooltip";

export interface IconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tooltipSide?: "top" | "bottom" | "left" | "right";
  variant?: "ghost" | "secondary" | "primary";
  size?: "sm" | "md";
  isLoading?: boolean;
  active?: boolean;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      label,
      tooltipSide = "top",
      variant = "ghost",
      size = "md",
      isLoading = false,
      active = false,
      disabled,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const sizeClasses = size === "sm" ? "h-8 w-8" : "h-9 w-9";
    const variantClasses = {
      ghost:
        "bg-transparent text-text-secondary hover:bg-bg-hover hover:text-text-primary",
      secondary:
        "border border-border-default bg-bg-secondary text-text-primary hover:bg-bg-hover",
      primary:
        "bg-action-primary text-action-primary-fg hover:opacity-90",
    }[variant];

    const button = (
      <button
        ref={ref}
        type="button"
        aria-label={label}
        disabled={disabled || isLoading}
        className={cn(
          "inline-flex items-center justify-center rounded-lg transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary/40 disabled:pointer-events-none disabled:opacity-40 active:scale-95",
          sizeClasses,
          variantClasses,
          active && "bg-bg-hover text-text-primary",
          className
        )}
        {...props}
      >
        {isLoading ? (
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          children
        )}
      </button>
    );

    return (
      <Tooltip content={label} side={tooltipSide}>
        {button}
      </Tooltip>
    );
  }
);
IconButton.displayName = "IconButton";
