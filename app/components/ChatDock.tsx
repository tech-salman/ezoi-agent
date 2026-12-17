"use client";

import { useEffect, useRef, useState, memo } from "react";
import { toRomanUrdu } from "../lib/transliterate";
import MarkdownMessage from "./MarkdownMessage";
import type { ChatMessage, SessionRecord } from "../lib/types";

type ChatDockProps = {
  title: string;
  messages: ChatMessage[];
  onSendQuestion: (text: string, image?: string) => void;
  sessions: SessionRecord[];
  activeSessionId: string;
  onOpenSession: (session: SessionRecord) => void;
  onDeleteSession: (id: string) => void;
  onNewSession: () => void;
};

/** Live transcript dock: student and teacher speech appears as it is spoken. */
function ChatDock({
  title,
  messages,
  onSendQuestion,
  sessions,
  activeSessionId,
  onOpenSession,
  onDeleteSession,
  onNewSession,
}: ChatDockProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [image, setImage] = useState<string>("");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages]);

  function send() {
    const text = question.trim();
    if (!text && !image) return;
    onSendQuestion(text, image || undefined);
    setQuestion("");
    setImage("");
  }

  function pickImage(file: File | undefined) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setImage(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  return (
    <aside className="flex h-[520px] w-full shrink-0 flex-col rounded-2xl border border-zinc-800 bg-zinc-900 lg:h-full lg:w-80">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800 px-5 py-4">
        <div className="min-w-0">
          <h2
            className={`flex h-9 items-center truncate font-semibold leading-none ${
              !historyOpen && title === "Ezoi AI" ? "text-xl" : "text-sm"
            }`}
            title={title}
          >
            {historyOpen ? "Purani classes aur chats" : title}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setHistoryOpen((value) => !value)}
          aria-label="History"
          title="History"
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${
            historyOpen
              ? "bg-emerald-600 text-white"
              : "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
          }`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5">
            <path d="M4 6h16" />
            <path d="M4 12h16" />
            <path d="M4 18h16" />
          </svg>
        </button>
      </div>

      {historyOpen ? (
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => {
              onNewSession();
              setHistoryOpen(false);
            }}
            className="w-full rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-500"
          >
            Nayi chat / class
          </button>
          {sessions.length === 0 && (
            <p className="pt-2 text-sm text-zinc-500">
              Abhi koi purani class ya chat save nahi hai. Lesson start karo
              ya chat karo, wo khud yahan save ho jayegi.
            </p>
          )}
          {sessions.map((session) => (
            <div
              key={session.id}
              className={`flex items-center gap-1 rounded-xl px-3 py-2 transition-colors ${
                session.id === activeSessionId
                  ? "bg-emerald-950/60"
                  : "hover:bg-zinc-800"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onOpenSession(session);
                  setHistoryOpen(false);
                }}
                className="min-w-0 flex-1 truncate text-left text-sm"
                title={session.title}
              >
                {session.title}
              </button>
              <button
                type="button"
                onClick={() => onDeleteSession(session.id)}
                aria-label="Chat delete karo"
                title="Delete karo"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-700 hover:text-red-400"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                  <path d="M3 6h18" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                  <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      ) : (
        <>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {messages.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Teacher ki baat aur tumhare sawal yahan Roman Urdu mein aayenge.
          </p>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={
                message.role === "student"
                  ? "flex justify-end"
                  : "flex justify-start"
              }
            >
              <div
                dir="ltr"
                className={
                  message.role === "student"
                    ? "max-w-[85%] rounded-2xl rounded-br-sm bg-emerald-700 px-3.5 py-2 text-sm leading-6 text-white"
                    : "max-w-[85%] rounded-2xl rounded-bl-sm bg-zinc-800 px-3.5 py-2 text-sm leading-7 text-zinc-100"
                }
              >
                {message.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={message.image}
                    alt="Bheji gayi tasveer"
                    className="mb-2 max-h-56 w-full rounded-xl object-cover"
                  />
                )}
                {message.live && !message.text ? (
                  <span
                    className="flex items-center gap-1 py-1.5"
                    aria-label="Teacher likh rahi hai"
                  >
                    <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:0ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:150ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:300ms]" />
                  </span>
                ) : (
                  <MarkdownMessage text={toRomanUrdu(message.text)} />
                )}
              </div>
            </div>
          ))
        )}
      </div>

        </>
      )}

      {image && (
        <div className="flex items-center gap-2 border-t border-zinc-800 px-3 pt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image}
            alt="Chuni gayi tasveer"
            className="h-14 w-14 rounded-lg object-cover"
          />
          <button
            type="button"
            onClick={() => setImage("")}
            className="rounded-full bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 transition-colors hover:bg-zinc-700"
          >
            Tasveer hatao
          </button>
        </div>
      )}

      <div className="flex items-end gap-2 border-t border-zinc-800 p-3">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            pickImage(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Tasveer bhejo"
          title="Tasveer bhejo"
          className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-zinc-800 text-zinc-200 transition-colors hover:bg-zinc-700"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
            <circle cx="9" cy="9" r="2" />
            <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
          </svg>
        </button>
        <textarea
          value={question}
          rows={1}
          onChange={(event) => {
            setQuestion(event.target.value);
            event.target.style.height = "auto";
            event.target.style.height = `${Math.min(event.target.scrollHeight, 120)}px`;
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send();
              event.currentTarget.style.height = "auto";
            }
          }}
          placeholder="Apna sawal likho..."
          className="max-h-[120px] min-h-[42px] w-full resize-none overflow-y-auto rounded-[21px] border border-zinc-700 bg-zinc-950 px-4 py-[10px] text-sm leading-5 text-zinc-100 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>
    </aside>
  );
}

export default memo(ChatDock);
