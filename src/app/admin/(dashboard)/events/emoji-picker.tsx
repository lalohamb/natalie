"use client";

import { useState } from "react";

const SKIN_TONES = ["", "\u{1F3FB}", "\u{1F3FC}", "\u{1F3FD}", "\u{1F3FE}", "\u{1F3FF}"];
const SKIN_SWATCHES = ["🟡", "🏻", "🏼", "🏽", "🏾", "🏿"];

const CATEGORIES: { label: string; emojis: string[] }[] = [
  {
    label: "Faith",
    emojis: ["🙏","✝️","⛪","📖","🕊️","✨","🌟","🔥","💫","👑","🕯️","🫶","🙌","🤲","🤍","💛","❤️","🌿","🌸","☀️"],
  },
  {
    label: "Music",
    emojis: ["🎶","🎤","🎺","🥁","🎸","🎹","🎵","🎼","📣","📢","🗣️","🎻","🪗","🪘","🎷"],
  },
  {
    label: "Events",
    emojis: ["📅","🗓️","📍","🏛️","🏟️","🎭","🎪","🎉","🎊","🎗️","🏆","🎖️","🥇","🎀","🎁"],
  },
  {
    label: "People",
    emojis: ["👋","🤝","👏","💪","🙋","🧑","👩","👨","🧒","👶","🧓","👴","👵","🧑‍🤝‍🧑","👫"],
  },
  {
    label: "Gestures",
    emojis: ["👍","👎","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","👇","☝️","🫵","🖐️","✋","🖖","🤚","🫱","🫲","🫳"],
  },
  {
    label: "Smileys",
    emojis: ["😊","😇","🥰","😍","🤗","😄","🙂","😌","😁","😀","🥹","😂","🤣","😅","😆","🤩","😎","🥳","😏","🫠"],
  },
  {
    label: "Nature",
    emojis: ["🌙","⭐","🌊","🌲","🦋","🌹","🍃","🌴","🌵","🌾","🍀","🌺","🌻","🌼","🌷","🦅","🦁","🐦","🕊️","🌈"],
  },
  {
    label: "Symbols",
    emojis: ["✅","☑️","🔔","💬","📌","🔑","💎","⚡","🛡️","⚓","🔱","♾️","☮️","✡️","☯️","🔯","✴️","🆕","💯","🔝"],
  },
  {
    label: "Food",
    emojis: ["🍞","🍷","🥂","🎂","🍰","☕","🫖","🍵","🧁","🍫","🍇","🍎","🫒","🥖","🍯"],
  },
  {
    label: "Travel",
    emojis: ["✈️","🚌","🌍","🌎","🌏","🗺️","🏙️","🌆","🌇","🌉","🏕️","⛺","🚂","🚢","🚁"],
  },
];

// Emojis that support skin tone modifiers
const SKIN_TONE_SUPPORT = new Set([
  "🙏","🫶","🙌","🤲","👋","🤝","👏","💪","🙋","🧑","👩","👨","🧒","👶","🧓","👴","👵",
  "👍","👎","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","👇","☝️","🫵","🖐️","✋","🖖","🤚","🫱","🫲","🫳",
]);

function applyTone(emoji: string, tone: string) {
  if (!tone || !SKIN_TONE_SUPPORT.has(emoji)) return emoji;
  return emoji + tone;
}

export function EmojiPicker({ onPick, defaultTone = "" }: { onPick: (emoji: string) => void; defaultTone?: string }) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState(0);
  const [tone, setTone] = useState(defaultTone);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="mt-1 font-sans text-[0.625rem] font-semibold tracking-[0.08em] text-mist uppercase hover:text-ivory transition-colors"
      >
        {open ? "Hide emoji picker ▲" : "Insert emoji ▼"}
      </button>

      {open && (
        <div className="mt-2 rounded border border-ivory/10 bg-[#1a1a1a] p-3">
          {/* Skin tone */}
          <div className="mb-3 flex items-center gap-2">
            <span className="font-sans text-[0.625rem] text-mist">Skin tone:</span>
            {SKIN_SWATCHES.map((swatch, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setTone(SKIN_TONES[i])}
                title={i === 0 ? "Default" : `Tone ${i}`}
                className={[
                  "flex size-6 items-center justify-center rounded text-sm transition-colors",
                  tone === SKIN_TONES[i] ? "ring-2 ring-gold" : "hover:bg-ivory/10",
                ].join(" ")}
              >
                {swatch}
              </button>
            ))}
          </div>

          {/* Category tabs */}
          <div className="mb-2 flex gap-1 overflow-x-auto scrollbar-none">
            {CATEGORIES.map((cat, i) => (
              <button
                key={cat.label}
                type="button"
                onClick={() => setCategory(i)}
                className={[
                  "shrink-0 rounded px-2 py-1 font-sans text-[0.625rem] font-semibold transition-colors",
                  category === i ? "bg-gold text-espresso" : "text-mist hover:bg-ivory/10 hover:text-ivory",
                ].join(" ")}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Emoji grid */}
          <div className="grid grid-cols-10 gap-0.5">
            {CATEGORIES[category].emojis.map((emoji) => {
              const final = applyTone(emoji, tone);
              return (
                <button
                  key={emoji}
                  type="button"
                  title={emoji}
                  onClick={() => onPick(final)}
                  className="flex size-8 items-center justify-center rounded text-lg transition-colors hover:bg-ivory/10"
                >
                  {final}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
