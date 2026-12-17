"use client";

import { memo } from "react";

import type { Lesson, LessonStep } from "../lib/types";

type DiagramPanelProps = {
  open: boolean;
  lesson: Lesson | null;
  currentStep: LessonStep | null;
  stepIndex: number;
  planning: boolean;
  hasTopic: boolean;
  onPrevious: () => void;
  onNext: () => void;
  images: string[];
  selectedImage: string;
  onSelectImage: (image: string) => void;
  onSelectNode: (label: string, detail: string) => void;
  onQuiz: () => void;
  onNotes: () => void;
  quizLoading: boolean;
  notesLoading: boolean;
};

/** Concept/diagram box under the teacher tile; hideable from the controls. */
function DiagramPanel({
  open,
  lesson,
  currentStep,
  stepIndex,
  planning,
  hasTopic,
  onPrevious,
  onNext,
  images,
  selectedImage,
  onSelectImage,
  onSelectNode,
  onQuiz,
  onNotes,
  quizLoading,
  notesLoading,
}: DiagramPanelProps) {
  return (
    <div
      className={`grid transition-all duration-300 ease-out ${
        open
          ? "grid-rows-[1fr] opacity-100"
          : "pointer-events-none grid-rows-[0fr] opacity-0"
      }`}
    >
      <div className="overflow-hidden">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-300">
              {currentStep ? currentStep.diagram.title : "Diagram"}
            </h2>
            {lesson && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onQuiz}
                  disabled={quizLoading}
                  className="rounded-full bg-zinc-800 px-3.5 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-zinc-700 disabled:text-zinc-600"
                >
                  {quizLoading ? "Quiz ban raha hai..." : "Quiz"}
                </button>
                <button
                  type="button"
                  onClick={onNotes}
                  disabled={notesLoading}
                  className="rounded-full bg-zinc-800 px-3.5 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-zinc-700 disabled:text-zinc-600"
                >
                  {notesLoading ? "Notes ban rahay hain..." : "Notes"}
                </button>
                <button
                  type="button"
                  onClick={onPrevious}
                  disabled={stepIndex === 0}
                  className="rounded-full bg-zinc-800 px-3.5 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:text-zinc-600"
                >
                  ← Previous
                </button>
                <span className="text-xs text-zinc-500">
                  {stepIndex + 1} / {lesson.steps.length}
                </span>
                <button
                  type="button"
                  onClick={onNext}
                  disabled={stepIndex === lesson.steps.length - 1}
                  className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-600"
                >
                  Next →
                </button>
              </div>
            )}
          </div>

          {images.length > 0 && (
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {images.map((image, index) => (
                <button
                  key={`${index}-${image.slice(-24)}`}
                  type="button"
                  onClick={() => onSelectImage(image)}
                  className={`shrink-0 overflow-hidden rounded-xl border-2 transition-colors ${
                    image === selectedImage
                      ? "border-emerald-500"
                      : "border-zinc-800 hover:border-zinc-600"
                  }`}
                  title="Teacher tile mein dikhao"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt={`Section image ${index + 1}`} className="h-16 w-24 object-cover" />
                </button>
              ))}
            </div>
          )}

          {currentStep ? (
            <div className="mt-4 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
              {currentStep.diagram.nodes.map((node, index) => (
                <div
                  key={`${node.label}-${index}`}
                  className="flex flex-1 items-center gap-2"
                >
                  <button type="button" onClick={() => onSelectNode(node.label, node.detail)} title="Is sub-topic par discussion karo" className="flex-1 rounded-xl border border-emerald-900 bg-emerald-950/40 px-4 py-3 text-center transition-all hover:scale-[1.02] hover:border-emerald-500">
                    <p className="text-sm font-semibold text-emerald-300">
                      {node.label}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-zinc-400">
                      {node.detail}
                    </p>
                  </button>
                  {index < currentStep.diagram.nodes.length - 1 && (
                    <span className="hidden shrink-0 text-zinc-500 sm:block">
                      →
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 flex min-h-[120px] items-center justify-center rounded-xl border border-dashed border-zinc-700 px-6 text-center">
              <p className="max-w-md text-sm text-zinc-500">
                {planning
                  ? "Diagram ban raha hai..."
                  : hasTopic
                    ? "Start Lesson dabao, is topic ka diagram yahan bane ga."
                    : "Topic likhne ke baad diagram yahan nazar aayega."}
              </p>
            </div>
          )}
          {lesson && (
            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{
                  width: `${((stepIndex + 1) / lesson.steps.length) * 100}%`,
                }}
              />
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default memo(DiagramPanel);
