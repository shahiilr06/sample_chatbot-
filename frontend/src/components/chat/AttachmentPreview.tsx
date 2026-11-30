"use client";

import * as React from "react";
import { FileText, Image as ImageIcon, X } from "lucide-react";
import { formatFileSize } from "@/lib/utils";
import type { Attachment } from "@/types/chat";

interface AttachmentPreviewProps {
  attachments: Attachment[];
  onRemove?: (id: string) => void;
}

export function AttachmentPreview({
  attachments,
  onRemove,
}: AttachmentPreviewProps) {
  if (attachments.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {attachments.map((file) => {
        const isImage = file.type.startsWith("image/") && file.previewUrl;
        return (
          <div
            key={file.id}
            className="group relative flex items-center gap-2.5 rounded-xl border border-border-default bg-bg-secondary px-2.5 py-2 pr-3 text-xs text-text-primary"
          >
            {isImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={file.previewUrl}
                alt={file.name}
                className="h-9 w-9 rounded-lg border border-border-default object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-bg-main text-text-secondary">
                {file.type.startsWith("image/") ? (
                  <ImageIcon className="h-4 w-4" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}
              </div>
            )}
            <div className="max-w-[160px]">
              <p className="truncate font-medium">{file.name}</p>
              <p className="text-[11px] text-text-secondary">
                {formatFileSize(file.size)}
              </p>
            </div>
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(file.id)}
                aria-label={`Remove ${file.name}`}
                className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-bg-main text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
