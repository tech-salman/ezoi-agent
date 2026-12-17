"use client";

import { useState } from "react";
import {
  CaptionsIcon,
  ChatIcon,
  MicIcon,
  MicOffIcon,
  PanelIcon,
  PhoneIcon,
  PhoneOffIcon,
  VideoIcon,
  VideoOffIcon,
} from "./icons";

type ControlsBarProps = {
  micOn: boolean;
  onToggleMic: () => void;
  cameraOn: boolean;
  onToggleCamera: () => void;
  captionsOn: boolean;
  onToggleCaptions: () => void;
  chatOpen: boolean;
  onToggleChat: () => void;
  diagramOpen: boolean;
  onToggleDiagram: () => void;
  onEndClass: () => void;
  /** False before Start Lesson: mic, camera/avatar, diagram and end stay off. */
  lessonActive: boolean;
  onOpenChange?: (open: boolean) => void;
};

const buttonBase =
  "flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full transition-[background-color,color,transform] duration-150 ease-out active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:h-12 sm:w-12";
const buttonOn = "bg-zinc-700 text-white hover:bg-zinc-600";
const buttonOffDanger = "bg-red-600 text-white hover:bg-red-500";
const buttonDisabled =
  "cursor-not-allowed bg-zinc-800 text-zinc-600 opacity-60";
const buttonOffNeutral = "bg-zinc-800 text-zinc-500 hover:bg-zinc-700 hover:text-zinc-300";

/** Collapsible Meet-style controls, anchored bottom-left of the teacher tile. */
export default function ControlsBar({
  micOn,
  onToggleMic,
  cameraOn,
  onToggleCamera,
  captionsOn,
  onToggleCaptions,
  chatOpen,
  onToggleChat,
  diagramOpen,
  onToggleDiagram,
  onEndClass,
  lessonActive,
  onOpenChange,
}: ControlsBarProps) {
  const [open, setOpen] = useState(true);

  return (
    <div className="absolute bottom-4 left-4 z-20 max-w-[calc(100%-2rem)]">
      <div className="flex items-center rounded-full border border-zinc-700/70 bg-black/70 p-1.5 shadow-lg shadow-black/40">
        <button
          type="button"
          onClick={() => {
            const next = !open;
            setOpen(next);
            onOpenChange?.(next);
          }}
          aria-expanded={open}
          aria-label={open ? "Controls chhupao" : "Controls dikhao"}
          title={open ? "Controls chhupao" : "Controls dikhao"}
          className="flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-full text-zinc-300 transition-[background-color,color,transform] duration-150 ease-out hover:bg-zinc-700/70 hover:text-white active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`h-4 w-4 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              open ? "" : "rotate-180"
            }`}
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>

        <div
          // @ts-expect-error inert is a valid HTML attribute in modern browsers
          inert={!open}
          aria-hidden={!open}
          className={`flex items-center gap-1.5 overflow-hidden transition-[max-width,opacity,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:gap-2 ${
            open
              ? "ml-1.5 max-w-[340px] opacity-100 sm:max-w-[400px]"
              : "pointer-events-none ml-0 max-w-0 opacity-0"
          }`}
        >
          <button
            type="button"
            onClick={onToggleMic}
            disabled={!lessonActive}
            aria-label={micOn ? "Mic band karo" : "Mic chalu karo"}
            title={lessonActive ? (micOn ? "Mic band karo" : "Mic chalu karo") : "Pehle Start Lesson dabao"}
            className={`${buttonBase} ${!lessonActive ? buttonDisabled : micOn ? buttonOn : buttonOffDanger}`}
          >
            {micOn ? (
              <MicIcon className="h-5 w-5" />
            ) : (
              <MicOffIcon className="h-5 w-5" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleCamera}
            disabled={!lessonActive}
            aria-label={cameraOn ? "Avatar band karo" : "Avatar chalu karo"}
            title={lessonActive ? (cameraOn ? "Avatar band karo" : "Avatar chalu karo") : "Pehle Start Lesson dabao"}
            className={`${buttonBase} ${!lessonActive ? buttonDisabled : cameraOn ? buttonOn : buttonOffDanger}`}
          >
            {cameraOn ? (
              <VideoIcon className="h-5 w-5" />
            ) : (
              <VideoOffIcon className="h-5 w-5" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleCaptions}
            disabled={!lessonActive}
            aria-label={captionsOn ? "Captions band karo" : "Captions chalu karo"}
            title={lessonActive ? (captionsOn ? "Captions band karo" : "Captions chalu karo") : "Pehle Start Lesson dabao"}
            className={`${buttonBase} ${!lessonActive ? buttonDisabled : captionsOn ? buttonOn : buttonOffNeutral}`}
          >
            <CaptionsIcon className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onToggleChat}
            aria-label={chatOpen ? "Chat band karo" : "Chat kholo"}
            title={chatOpen ? "Chat band karo" : "Chat kholo"}
            className={`${buttonBase} ${chatOpen ? buttonOn : buttonOffNeutral}`}
          >
            <ChatIcon className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onToggleDiagram}
            disabled={!lessonActive}
            aria-label={diagramOpen ? "Concept box chhupao" : "Concept box dikhao"}
            title={lessonActive ? (diagramOpen ? "Concept box chhupao" : "Concept box dikhao") : "Pehle Start Lesson dabao"}
            className={`${buttonBase} ${!lessonActive ? buttonDisabled : diagramOpen ? buttonOn : buttonOffNeutral}`}
          >
            <PanelIcon className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onEndClass}
            disabled={!lessonActive}
            aria-label={lessonActive ? "Class khatam karo" : "Class band hai"}
            title={lessonActive ? "Class khatam karo" : "Class band hai, Start Lesson dabao"}
            className={`flex h-11 w-14 shrink-0 touch-manipulation items-center justify-center rounded-full transition-[background-color,color,transform] duration-150 ease-out active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:h-12 sm:w-16 ${
              lessonActive
                ? "bg-red-600 text-white hover:bg-red-500"
                : "cursor-not-allowed bg-zinc-800 text-zinc-500 opacity-60"
            }`}
          >
            {lessonActive ? (
              <PhoneOffIcon className="h-5 w-5" />
            ) : (
              <PhoneIcon className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
