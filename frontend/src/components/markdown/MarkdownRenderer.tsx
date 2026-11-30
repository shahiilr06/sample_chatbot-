"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "./CodeBlock";
import { TableRenderer } from "./TableRenderer";

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  return (
    <div className="markdown-body text-[15px] leading-7 text-text-primary">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mb-3 mt-5 text-2xl font-semibold tracking-tight first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mb-2.5 mt-5 text-xl font-semibold tracking-tight first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mb-2 mt-4 text-lg font-semibold first:mt-0">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="mb-2 mt-3 text-base font-semibold first:mt-0">
              {children}
            </h4>
          ),
          h5: ({ children }) => (
            <h5 className="mb-1.5 mt-3 text-sm font-semibold first:mt-0">
              {children}
            </h5>
          ),
          h6: ({ children }) => (
            <h6 className="mb-1.5 mt-3 text-xs font-semibold uppercase tracking-wide text-text-secondary first:mt-0">
              {children}
            </h6>
          ),
          p: ({ children }) => (
            <p className="mb-3 last:mb-0 whitespace-pre-wrap break-words">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="mb-3 list-disc space-y-1.5 pl-6 last:mb-0">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-3 list-decimal space-y-1.5 pl-6 last:mb-0">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-7">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-3 border-l-2 border-border-default pl-4 italic text-text-secondary">
              {children}
            </blockquote>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline decoration-text-secondary/50 underline-offset-4 transition-colors hover:text-text-secondary"
            >
              {children}
            </a>
          ),
          hr: () => <hr className="my-5 border-border-default" />,
          table: ({ children }) => <TableRenderer>{children}</TableRenderer>,
          thead: ({ children }) => (
            <thead className="bg-bg-secondary text-xs font-semibold uppercase tracking-wider text-text-secondary">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-border-default">{children}</tbody>
          ),
          tr: ({ children }) => (
            <tr className="transition-colors hover:bg-bg-hover/60">
              {children}
            </tr>
          ),
          th: ({ children }) => (
            <th className="border-b border-border-default px-3.5 py-2.5">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3.5 py-2.5 align-top">{children}</td>
          ),
          img: ({ src, alt }) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt={alt || "Image"}
              className="my-3 max-h-80 rounded-xl border border-border-default object-contain"
            />
          ),
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || "");
            const codeString = String(children).replace(/\n$/, "");
            const isBlock = Boolean(match) || codeString.includes("\n");

            if (isBlock) {
              return <CodeBlock language={match?.[1]} code={codeString} />;
            }

            return (
              <code
                className="rounded-md bg-[var(--code-inline-bg)] px-1.5 py-0.5 font-mono text-[13px] text-text-primary"
                {...props}
              >
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
