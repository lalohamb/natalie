"use client";

import { useTransition, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Trash2, UserPlus } from "lucide-react";
import { deleteSubscriber, assignSubscriberToGroup } from "../../actions";
import { adminButton, adminInput } from "../../_components/admin-ui";

// ---------------------------------------------------------------------------
// Guidance panel — remembers collapsed state in localStorage
// ---------------------------------------------------------------------------

export function GuidancePanel({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("nl-guidance-open");
    if (stored === "false") setOpen(false);
  }, []);

  function toggle() {
    setOpen((v) => {
      localStorage.setItem("nl-guidance-open", String(!v));
      return !v;
    });
  }

  return (
    <details open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)} className="mb-8 rounded border border-ivory/10 bg-ivory/5">
      <summary onClick={(e) => { e.preventDefault(); toggle(); }} className="cursor-pointer px-5 py-4 font-sans text-sm font-semibold text-ivory select-none">
        How to use MailerLite (free plan) ▾
      </summary>
      {open && <div className="border-t border-ivory/10">{children}</div>}
    </details>
  );
}

// ---------------------------------------------------------------------------
// Status + search filter bar
// ---------------------------------------------------------------------------

export function SubscriberFilters({ status, search }: { status: string; search: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchRef = useRef<HTMLInputElement>(null);

  function apply(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value); else params.delete(key);
    params.delete("cursor");
    params.delete("prev");
    router.push(`${pathname}?${params}`);
  }

  return (
    <div className="mb-4 flex flex-wrap gap-3">
      <select
        defaultValue={status}
        onChange={(e) => apply("status", e.target.value)}
        className="rounded-sm border border-ivory/20 bg-espresso px-3 py-2 font-sans text-sm text-ivory focus:border-gold-light focus:outline-none"
      >
        <option value="">All statuses</option>
        <option value="active">Active</option>
        <option value="unconfirmed">Unconfirmed</option>
        <option value="unsubscribed">Unsubscribed</option>
        <option value="bounced">Bounced</option>
        <option value="junk">Junk</option>
      </select>
      <form
        onSubmit={(e) => { e.preventDefault(); apply("search", searchRef.current?.value ?? ""); }}
        className="flex gap-2"
      >
        <input
          ref={searchRef}
          defaultValue={search}
          placeholder="Search email…"
          className={`${adminInput} w-56`}
        />
        <button type="submit" className={adminButton.secondary}>Search</button>
        {(status || search) && (
          <button
            type="button"
            onClick={() => { router.push(pathname); }}
            className={adminButton.secondary}
          >
            Clear
          </button>
        )}
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Per-row action buttons
// ---------------------------------------------------------------------------

export function DeleteSubscriberButton({ id, email }: { id: string; email: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => {
        if (!confirm(`Remove ${email} from MailerLite? This cannot be undone.`)) return;
        startTransition(() => deleteSubscriber(id));
      }}
      className={adminButton.danger}
      aria-label={`Delete ${email}`}
    >
      <Trash2 aria-hidden className="size-4" strokeWidth={1.75} />
    </button>
  );
}

export function AddToGroupButton({ id, email, inGroup }: { id: string; email: string; inGroup: boolean }) {
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(inGroup);
  if (done) return <span className="font-sans text-[0.65rem] text-green-400">In group</span>;
  return (
    <button
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          const res = await assignSubscriberToGroup(id);
          if (res.ok) setDone(true);
          else alert(res.message);
        });
      }}
      className={adminButton.icon}
      title={`Add ${email} to active group`}
    >
      <UserPlus aria-hidden className="size-4" strokeWidth={1.75} />
    </button>
  );
}


