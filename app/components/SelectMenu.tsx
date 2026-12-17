"use client";

import { useState } from "react";
import { CheckIcon, ChevronDownIcon } from "./icons";

export type SelectOption = {
  id: string;
  label: string;
  sublabel?: string;
};

type SelectMenuProps = {
  options: SelectOption[];
  value: string;
  onChange: (id: string) => void;
  title: string;
};

/** Animated dropdown used for model and character selection. */
export default function SelectMenu({
  options,
  value,
  onChange,
  title,
}: SelectMenuProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.id === value);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        title={title}
        className="flex items-center gap-2 rounded-full border border-zinc-700 bg-zinc-900 py-2 pl-3.5 pr-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        <span className="max-w-[170px] truncate">{selected?.label}</span>
        <ChevronDownIcon
          className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-300 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <button
          type="button"
          aria-label="Menu band karo"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 cursor-default"
        />
      )}

      <div
        className={`absolute right-0 top-full z-40 mt-2 w-72 origin-top-right rounded-2xl border border-zinc-700 bg-zinc-900 p-1.5 shadow-2xl shadow-black/60 transition-all duration-200 ease-out ${
          open
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none -translate-y-1 scale-95 opacity-0"
        }`}
      >
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => {
              setOpen(false);
              onChange(option.id);
            }}
            className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
              option.id === value
                ? "bg-emerald-600/15 font-medium text-emerald-300"
                : "text-zinc-200 hover:bg-zinc-800"
            }`}
          >
            <span>
              <span className="block">{option.label}</span>
              {option.sublabel && (
                <span className="block text-xs font-normal text-zinc-500">
                  {option.sublabel}
                </span>
              )}
            </span>
            {option.id === value && (
              <CheckIcon className="h-4 w-4 shrink-0" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
