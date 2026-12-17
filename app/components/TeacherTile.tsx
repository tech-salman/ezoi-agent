"use client";

import { useEffect, useRef, useState } from "react";

import type { AvatarStatus } from "../hooks/useSimliAvatar";
import type { TeacherCharacter } from "../lib/models";
import type { Lesson, LessonStep } from "../lib/types";
import ControlsBar from "./ControlsBar";
import FreeAvatar from "./FreeAvatar";

type TeacherTileProps = {
  lesson: Lesson | null;
  currentStep: LessonStep | null;
  stepIndex: number;
  planning: boolean;
  topic: string;
  hasTopic: boolean;
  character: TeacherCharacter;
  captionsOn: boolean;
  captionText: string;
  lessonError: string;
  voiceError: string;
  stepImages: string[];
  selectedImage: string;
  onSelectImage: (image: string) => void;
  stepImageLoading: boolean;
  suggestions: string[];
  queuedSuggestion: string;
  onSelectSuggestion: (suggestion: string) => void;
  controls: React.ComponentProps<typeof ControlsBar>;
  avatar: {
    status: AvatarStatus;
    error: string;
    videoRef: React.RefObject<HTMLVideoElement | null>;
    audioRef: React.RefObject<HTMLAudioElement | null>;
    freeActive: boolean;
    freeStream: MediaStream | null;
    freeError: string;
    onFreeError: (message: string) => void;
    onToggleMode: () => void;
    callTime: string;
  };
};

export default function TeacherTile({
  lesson,
  currentStep,
  stepIndex,
  planning,
  topic,
  hasTopic,
  character,
  captionsOn,
  captionText,
  lessonError,
  voiceError,
  stepImages,
  selectedImage,
  onSelectImage,
  stepImageLoading,
  suggestions,
  queuedSuggestion,
  onSelectSuggestion,
  controls,
  avatar,
}: TeacherTileProps) {
  const [imageExpanded, setImageExpanded] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [imagePos, setImagePos] = useState<{ x: number; y: number } | null>(null);
  const tileRef = useRef<HTMLDivElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number; moved: boolean } | null>(null);
  useEffect(() => {
    if (bgVideoRef.current && avatar.videoRef.current?.srcObject) {
      bgVideoRef.current.srcObject = avatar.videoRef.current.srcObject;
    }
  }, [avatar.status, avatar.videoRef]);
  const lectureStarted = Boolean(lesson);
  const latestThree = stepImages.slice(-3);
  const stepImage = selectedImage || latestThree[latestThree.length - 1] || "";

  function onImagePointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    const tile = tileRef.current;
    if (!tile) return;
    const tileRect = tile.getBoundingClientRect();
    const rect = event.currentTarget.getBoundingClientRect();
    dragRef.current = { startX: event.clientX, startY: event.clientY, originX: rect.left - tileRect.left, originY: rect.top - tileRect.top, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onImagePointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    const tile = tileRef.current;
    if (!drag || !tile) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    if (!drag.moved) return;
    const tileRect = tile.getBoundingClientRect();
    setImagePos({
      x: Math.max(0, Math.min(tileRect.width - event.currentTarget.offsetWidth, drag.originX + dx)),
      y: Math.max(0, Math.min(tileRect.height - event.currentTarget.offsetHeight, drag.originY + dy)),
    });
  }
  function onImagePointerUp() {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag && !drag.moved) setImageExpanded(true);
  }
  return (
    <div ref={tileRef} className="relative flex h-[520px] min-h-[520px] flex-1 items-center lg:h-full lg:min-h-0 justify-center overflow-hidden rounded-2xl bg-zinc-900">
      <video
        ref={bgVideoRef}
        autoPlay
        muted
        playsInline
        aria-hidden
        className={`absolute inset-0 h-full w-full scale-110 object-cover blur-2xl transition-opacity duration-500 ${
          avatar.status === "live" ? "opacity-70" : "opacity-0"
        }`}
      />
      <video
        ref={avatar.videoRef}
        autoPlay
        playsInline
        className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-500 ${
          avatar.status === "live" ? "opacity-100" : "opacity-0"
        }`}
      />
      <audio ref={avatar.audioRef} autoPlay />
      {avatar.freeActive && (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,#134e4a_0%,#0f172a_55%,#020617_100%)]" />
      )}
      {avatar.freeActive && (
        <FreeAvatar
          stream={avatar.freeStream}
          gender={character.gender}
          onError={avatar.onFreeError}
        />
      )}
      {avatar.status === "live" && (
        <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/80 to-transparent" />
      )}
      <div
        className={`absolute z-20 flex flex-col items-center gap-1 transition-all duration-700 ease-out ${lectureStarted ? "left-4 top-4" : "left-1/2 top-[22%] -translate-x-1/2"}`}
      >
        <button
          type="button"
          onClick={avatar.onToggleMode}
          disabled={
            !lectureStarted ||
            (!avatar.freeActive && avatar.status !== "live")
          }
          title={
            lectureStarted &&
            (avatar.freeActive || avatar.status === "live")
              ? "Avatar mode badlo (Simli / Free)"
              : "Pehle lesson aur avatar ON karo"
          }
          className={`flex items-center justify-center rounded-full bg-emerald-700 font-bold text-white shadow-lg ring-2 ring-white/20 transition-all duration-700 ease-out hover:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:ring-white/20 ${lectureStarted ? "h-14 w-14 text-xl" : "h-28 w-28 text-4xl"}`}
        >
          {character.name.charAt(0)}
        </button>
        {lectureStarted && (
          <span className="rounded-md bg-black/60 px-2 py-0.5 text-xs font-medium text-zinc-200">
            {avatar.callTime}
          </span>
        )}
      </div>
      <div className={`absolute z-10 px-6 text-center transition-all duration-700 ease-out ${lectureStarted ? "inset-x-0 top-5 px-24" : "inset-x-0 top-[48%]"}`}>
        <p className={`font-semibold transition-all duration-700 [text-shadow:0_1px_8px_rgba(0,0,0,0.9)] ${lectureStarted ? "text-xl" : "text-lg"}`}>
          {lesson ? lesson.title : character.name}
        </p>
        {currentStep ? (
          <p className="mt-1 text-sm font-medium text-emerald-400 [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]">
            Step {stepIndex + 1}/{lesson?.steps.length} • {currentStep.title}
          </p>
        ) : (
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
            {planning ? "Teacher tumhare topic ka lesson bana rahi hai, thora intezar karo..." : hasTopic ? `Topic tayyar hai: "${topic.trim()}" — Start Lesson dabao.` : "Upar topic likho, teacher Urdu mein step by step samjhayegi."}
          </p>
        )}
        {lessonError && <p className="mx-auto mt-4 max-w-md rounded-xl border border-red-900 bg-red-950/60 px-4 py-3 text-sm text-red-200">{lessonError}</p>}
        {avatar.freeError && <p className="mx-auto mt-4 max-w-md rounded-xl border border-amber-900 bg-amber-950/60 px-4 py-3 text-sm text-amber-200">{avatar.freeError}</p>}
        {avatar.error && avatar.status === "error" && !avatar.freeActive && <p className="mx-auto mt-4 max-w-md rounded-xl border border-amber-900 bg-amber-950/60 px-4 py-3 text-sm text-amber-200">{avatar.error}</p>}
        {voiceError && <p className="mx-auto mt-4 max-w-md rounded-xl border border-red-900 bg-red-950/60 px-4 py-3 text-sm text-red-200">{voiceError}</p>}
      </div>

      {lesson && suggestions.length > 0 && (
        <div className={`absolute inset-x-0 z-20 flex flex-wrap justify-center gap-1.5 px-3 transition-all duration-300 sm:gap-2 sm:px-4 ${controlsOpen ? "bottom-20" : "bottom-4"}`}>
          {suggestions.map((suggestion) => (
            <button key={suggestion} type="button" onClick={() => onSelectSuggestion(suggestion)} title="Is par wazahat suno"
              className={`max-w-[92%] truncate rounded-full border px-2.5 py-1 text-[11px] font-medium backdrop-blur transition-all hover:scale-[1.03] sm:px-3.5 sm:py-1.5 sm:text-xs ${queuedSuggestion === suggestion ? "border-emerald-400 bg-emerald-600 text-white" : "border-zinc-600 bg-black/60 text-zinc-100 hover:border-emerald-500"}`}>
              {queuedSuggestion === suggestion ? "⏳ " : ""}{suggestion}
            </button>
          ))}
        </div>
      )}

      <span className="absolute right-4 top-4 rounded-md bg-black/60 px-2.5 py-1 text-xs text-zinc-300">
        {lesson
          ? `Step ${stepIndex + 1}/${lesson.steps.length}`
          : planning
            ? "Planning..."
            : hasTopic
              ? "Topic set"
              : "Waiting for topic"}
      </span>

      {captionsOn && (captionText || currentStep) && (
        <div className={`absolute inset-x-0 z-20 flex justify-center px-3 transition-all duration-300 sm:px-4 ${controlsOpen ? "bottom-36 sm:bottom-40" : "bottom-20 sm:bottom-24"}`}>
          <p
            dir={captionText ? "rtl" : "ltr"}
            lang={captionText ? "ur" : "en"}
            className="line-clamp-3 w-auto max-w-[94%] overflow-hidden rounded-md bg-black/70 px-2.5 py-1 text-center text-xs leading-5 text-zinc-200 sm:line-clamp-2 sm:max-w-xl sm:px-3 sm:py-1.5 sm:text-sm sm:leading-6"
          >
            {captionText || currentStep?.title}
          </p>
        </div>
      )}

            {stepImage && imageExpanded && (
        <button
          type="button"
          onClick={() => setImageExpanded(false)}
          className="absolute inset-0 z-30 cursor-zoom-out"
          title="Chhoti karo"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={stepImage}
            alt="Lesson ki tasveer"
            className="h-full w-full object-contain bg-black"
          />
        </button>
      )}
      {stepImage && !imageExpanded && (
        <button
          type="button"
          onPointerDown={onImagePointerDown}
          onPointerMove={onImagePointerMove}
          onPointerUp={onImagePointerUp}
          style={imagePos ? { left: imagePos.x, top: imagePos.y } : undefined}
          className={`absolute z-[5] touch-none transition-all duration-700 ease-out ${avatar.status === "live" || avatar.freeActive ? "w-[min(15rem,46%)]" : "w-[min(20rem,72%)]"}` + " " + ` overflow-hidden rounded-2xl border border-zinc-700 shadow-2xl ${imagePos ? "" : avatar.status === "live" || avatar.freeActive ? "right-4 top-1/2 -translate-y-1/2" : "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"} cursor-grab active:cursor-grabbing`}
          title="Drag karke jagah badlo, click karke bari karo"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={stepImage}
            alt="Lesson ki tasveer"
            draggable={false} className="pointer-events-none max-h-[38vh] w-full select-none object-cover"
          />
        </button>
      )}
      {!stepImage && stepImageLoading && lesson && (
        <div className="absolute bottom-4 right-4 z-20 flex w-56 items-center justify-center gap-1.5 rounded-2xl border border-zinc-800 bg-black/60 px-4 py-6">
          <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-400 [animation-delay:0ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-400 [animation-delay:150ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-400 [animation-delay:300ms]" />
          <span className="ml-1 text-xs text-zinc-300">Tasveer ban rahi hai</span>
        </div>
      )}
      <ControlsBar {...controls} onOpenChange={setControlsOpen} />
    </div>
  );
}
