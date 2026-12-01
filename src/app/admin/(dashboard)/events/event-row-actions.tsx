"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteEvent, setEventPublished } from "../../actions";
import { adminButton } from "../../_components/admin-ui";

export function EventRowActions({ id, title, published }: { id: string; title: string; published: boolean }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-1">
      <button
        disabled={pending}
        onClick={() => startTransition(() => setEventPublished(id, !published))}
        className={adminButton.secondary + " !min-h-8 !px-3 !text-[0.7rem]"}
      >
        {published ? "Unpublish" : "Publish"}
      </button>
      <button
        disabled={pending}
        onClick={() => {
          if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
          startTransition(() => deleteEvent(id));
        }}
        className={adminButton.danger}
        aria-label={`Delete ${title}`}
      >
        <Trash2 aria-hidden className="size-4" strokeWidth={1.75} />
      </button>
    </div>
  );
}
