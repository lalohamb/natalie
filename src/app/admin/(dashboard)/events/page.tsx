import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { readEvents } from "@/lib/event-store";
import { AdminPageHeader, StatusPill, adminButton } from "../../_components/admin-ui";
import { EventRowActions } from "./event-row-actions";
import { CopyUrlButton } from "./copy-url-button";

export const metadata: Metadata = { title: "Events" };
export const instant = false;

export default async function AdminEventsPage({ searchParams }: { searchParams: Promise<{ added?: string }> }) {
  await requireAdmin();
  const [events, { added }] = await Promise.all([readEvents(), searchParams]);

  return (
    <>
      <AdminPageHeader
        title="Events"
        description="Manage ministry events shown on the Events page."
        actions={
          <Link href="/admin/events/new" className={adminButton.primary}>
            Add event
          </Link>
        }
      />

      {added && (
        <p role="status" className="mb-6 rounded border border-green-800/50 bg-green-950/40 px-4 py-3 font-sans text-sm text-green-300">
          Event added successfully.
        </p>
      )}

      {events.length === 0 ? (
        <div className="rounded border border-ivory/10 bg-ivory/5 px-6 py-12 text-center">
          <p className="font-sans text-sm text-mist">No events yet. Add one to get started.</p>
        </div>
      ) : (
        <ol className="flex flex-col gap-2" role="list">
          {events.map((event, index) => (
            <li key={event.id} className="flex flex-wrap items-center gap-4 rounded border border-ivory/10 bg-ivory/5 p-4">
              <span className="w-6 text-center font-sans text-xs text-mist tabular-nums">{index + 1}</span>
              {event.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={event.imageUrl} alt="" aria-hidden className="h-12 w-16 rounded object-cover border border-ivory/10 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/events/${event.id}`}
                    className="font-sans text-sm font-semibold text-ivory underline-offset-4 hover:underline"
                  >
                    {event.title}
                  </Link>
                  <StatusPill tone={event.published ? "green" : "muted"}>
                    {event.published ? "published" : "draft"}
                  </StatusPill>
                  {event.stripeProductId && <StatusPill tone="gold">Stripe</StatusPill>}
                </div>
                <p className="mt-1 truncate font-sans text-xs text-mist">
                  {event.stripeProductId ? `Product: ${event.stripeProductId}` : "No Stripe product"}
                  {event.priceCents !== undefined ? ` · $${(event.priceCents / 100).toFixed(2)}` : ""}
                  {event.eventDate ? ` · ${event.eventDate}` : ""}
                </p>
                <CopyUrlButton id={event.id} />
              </div>
              <EventRowActions id={event.id} title={event.title} published={event.published} />
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
