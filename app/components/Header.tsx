"use client";

import { memo, useState } from "react";
import Image from "next/image";
import logo from "../icon.svg";

import { LIVE_MODELS, TEACHER_CHARACTERS, TEACHER_PERSONALITIES } from "../lib/models";
import type { VoiceStatus } from "../lib/types";
import { SparklesIcon } from "./icons";
import SelectMenu from "./SelectMenu";

type HeaderProps = {
  topic: string;
  onTopicChange: (topic: string) => void;
  onStartLesson: () => void;
  planning: boolean;
  hasTopic: boolean;
  hasLesson: boolean;
  voiceStatus: VoiceStatus;
  micOn: boolean;
  modelId: string;
  onModelChange: (modelId: string) => void;
  characterId: string;
  onCharacterChange: (characterId: string) => void;
  personalityId: string;
  onPersonalityChange: (personalityId: string) => void;
};

function Header({
  topic,
  onTopicChange,
  onStartLesson,
  planning,
  hasTopic,
  hasLesson,
  voiceStatus,
  micOn,
  modelId,
  onModelChange,
  characterId,
  personalityId,
  onPersonalityChange,
  onCharacterChange,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const statusText =
    voiceStatus === "connecting"
      ? "Voice connecting"
      : voiceStatus === "live"
        ? micOn
          ? "Teacher live"
          : "Mic muted"
        : planning
          ? "Planning"
          : hasLesson
            ? "Lesson ready"
            : "Ready";

  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-zinc-800 px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        <Image
          src={logo}
          alt="Ezoi Agent logo"
          width={40}
          height={40}
          className="h-10 w-10 rounded-xl object-contain"
          priority
        />
        <div>
          <h1 className="text-base font-semibold leading-tight">Ezoi Agent</h1>
          <p className="text-xs text-zinc-400">Live AI Teacher</p>
        </div>
      </div>

      <div className="order-3 flex w-full items-center gap-2 sm:order-2 sm:mx-6 sm:w-auto sm:flex-1">
        <input
          value={topic}
          onChange={(event) => onTopicChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onStartLesson();
          }}
          placeholder="Aaj kya seekhna hai? Topic likho, masalan: How a car engine works"
          className="w-full rounded-full border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={onStartLesson}
          disabled={!hasTopic || planning}
          className="flex shrink-0 items-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
        >
          <SparklesIcon className="h-4 w-4" />
          {planning ? "Lesson ban raha hai..." : "Start Lesson"}
        </button>
      </div>

      <div className="relative order-2 ml-auto flex items-center gap-2 sm:order-3 sm:ml-0">
        <span
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
            voiceStatus === "live"
              ? "bg-emerald-500"
              : planning || voiceStatus === "connecting"
                ? "animate-pulse bg-amber-400"
                : "bg-zinc-500"
          }`}
        />
        <span className="whitespace-nowrap text-sm text-zinc-400">
          {statusText}
        </span>
        <button
          type="button"
          onClick={() => setMenuOpen((value) => !value)}
          aria-expanded={menuOpen}
          title="Model, character aur personality"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-lg text-zinc-200 transition-colors hover:border-emerald-500"
        >
          ☰
        </button>
        {menuOpen && (
          <div className="absolute right-0 top-12 z-50 flex w-64 flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 shadow-2xl">
            <label className="flex flex-col gap-1 text-xs text-zinc-400">
              Character
              <SelectMenu
                title="Teacher ka character chuno"
                value={characterId}
                onChange={onCharacterChange}
                options={TEACHER_CHARACTERS.map((character) => ({
                  id: character.id,
                  label: character.name,
                  sublabel: character.gender,
                }))}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-400">
              Personality
              <SelectMenu
                title="Teacher ki personality chuno"
                value={personalityId}
                onChange={onPersonalityChange}
                options={TEACHER_PERSONALITIES.map((personality) => ({
                  id: personality.id,
                  label: personality.label,
                }))}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-400">
              Model
              <SelectMenu
                title="Teacher ka model chuno"
                value={modelId}
                onChange={onModelChange}
                options={LIVE_MODELS.map((model) => ({
                  id: model.id,
                  label: model.label,
                }))}
              />
            </label>
          </div>
        )}
      </div>
    </header>
  );
}

export default memo(Header);
