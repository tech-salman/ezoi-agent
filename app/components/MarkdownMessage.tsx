"use client";

import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";

/** Renders chat text as formatted markdown instead of rough plain text. */
export default function MarkdownMessage({ text }: { text: string }) {
  return (
    <div className="space-y-2 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        components={{
          p: ({ children }) => <p className="leading-6">{children}</p>,
          h1: ({ children }) => (
            <h1 className="text-base font-bold leading-6">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-sm font-bold leading-6">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-sm font-semibold leading-6">{children}</h3>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-white">{children}</strong>
          ),
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-5 leading-6">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-5 leading-6">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-6">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-emerald-500/60 pl-3 text-zinc-300">
              {children}
            </blockquote>
          ),
          code: ({ children }) => (
            <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[0.85em] text-emerald-300">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre className="overflow-x-auto rounded-lg bg-black/50 p-3 font-mono text-xs leading-5">
              {children}
            </pre>
          ),
          a: ({ children, href }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-300 underline underline-offset-2 hover:text-emerald-200"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-zinc-700 bg-black/30 px-2 py-1 font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-zinc-700 px-2 py-1">{children}</td>
          ),
          hr: () => <hr className="border-zinc-700" />,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
