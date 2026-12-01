"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";

export function ShareEventButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // user cancelled or share failed — fall through to clipboard
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      className="inline-flex items-center gap-2 min-h-10 rounded-sm border border-espresso/30 px-4 font-sans text-xs font-semibold tracking-[0.06em] text-espresso uppercase transition-colors hover:bg-espresso hover:text-ivory"
    >
      {copied ? (
        <>
          <Check aria-hidden className="size-4" strokeWidth={1.75} />
          Link copied
        </>
      ) : (
        <>
          <Share2 aria-hidden className="size-4" strokeWidth={1.75} />
          Share
        </>
      )}
    </button>
  );
}
