"use client";

import { useState } from "react";

export type QuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

/** Quiz overlay: answer, see result and explanation, final score. */
export default function QuizPanel({
  questions,
  onClose,
}: {
  questions: QuizQuestion[];
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const current = questions[index];

  function choose(optionIndex: number) {
    if (selected !== null) return;
    setSelected(optionIndex);
    if (optionIndex === current.correctIndex) setScore((value) => value + 1);
  }

  function next() {
    if (index + 1 >= questions.length) {
      setFinished(true);
    } else {
      setIndex(index + 1);
      setSelected(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Quiz</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-zinc-800 px-3 py-1 text-xs hover:bg-zinc-700"
          >
            Band karo
          </button>
        </div>
        {finished ? (
          <div className="py-8 text-center">
            <p className="text-3xl font-bold text-emerald-400">
              {score} / {questions.length}
            </p>
            <p className="mt-2 text-sm text-zinc-400">
              {score === questions.length
                ? "Zabardast! Poora lesson samajh aa gaya."
                : "Acha try tha. Galat walay points dobara parh lo."}
            </p>
          </div>
        ) : (
          <>
            <p className="mt-4 text-xs text-zinc-500">
              Sawal {index + 1} / {questions.length}
            </p>
            <p className="mt-2 text-base font-medium">{current.question}</p>
            <div className="mt-4 flex flex-col gap-2">
              {current.options.map((option, optionIndex) => (
                <button
                  key={optionIndex}
                  type="button"
                  onClick={() => choose(optionIndex)}
                  className={`rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                    selected === null
                      ? "border-zinc-700 hover:border-emerald-500"
                      : optionIndex === current.correctIndex
                        ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                        : optionIndex === selected
                          ? "border-red-500 bg-red-950/60 text-red-200"
                          : "border-zinc-800 text-zinc-500"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
            {selected !== null && (
              <>
                <p className="mt-4 rounded-xl bg-zinc-800/70 px-4 py-3 text-sm text-zinc-300">
                  {current.explanation}
                </p>
                <button
                  type="button"
                  onClick={next}
                  className="mt-4 w-full rounded-full bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-500"
                >
                  {index + 1 >= questions.length ? "Result dekho" : "Agla sawal"}
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
