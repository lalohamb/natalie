import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { readEvents } from "@/lib/event-store";
import { listEventBookings } from "@/lib/stripe";
import { AdminPageHeader, StatusPill } from "../../_components/admin-ui";
import { TableFilters, TablePagination } from "../../_components/table-controls";
import { ExportBookingsButton } from "./export-button";

export const metadata: Metadata = { title: "Bookings" };
export const instant = false;

const PAGE_SIZE = 25;

const STATUS_TONE: Record<string, "green" | "amber" | "muted"> = {
  paid: "green",
  unpaid: "amber",
  no_payment_required: "muted",
};

const STATUS_OPTIONS = [
  { value: "paid", label: "Paid" },
  { value: "unpaid", label: "Unpaid" },
  { value: "no_payment_required", label: "No payment required" },
];

function fmt(amount: number | null, currency: string | null) {
  if (amount === null || !currency) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);
}

function fmtDate(unix: number) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(unix * 1000));
}

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await requireAdmin();

  const configured = !!process.env.STRIPE_SECRET_KEY;
  if (!configured) {
    return (
      <>
        <AdminPageHeader title="Bookings" description="Event registration bookings from Stripe." />
        <p className="rounded border border-amber-700/40 bg-amber-900/20 px-4 py-3 font-sans text-sm text-amber-300">
          <code className="font-mono">STRIPE_SECRET_KEY</code> is not set. Add it to your environment and restart the server.
        </p>
      </>
    );
  }

  const sp = await searchParams;
  const eventFilter = sp.event ?? "";
  const statusFilter = sp.status ?? "";
  const q = (sp.q ?? "").toLowerCase();
  const page = Math.max(1, parseInt(sp.page ?? "1", 10));

  const [events, bookingsResult] = await Promise.all([
    readEvents(),
    listEventBookings().catch((err: unknown) => ({ data: [], truncated: false, error: String(err instanceof Error ? err.message : err) })),
  ]);

  const error = "error" in bookingsResult ? bookingsResult.error : null;
  const { data: allBookings, truncated } = bookingsResult;

  const eventMap = new Map(events.map((e) => [e.id, e.title]));
  const eventOptions = events.map((e) => ({ value: e.id, label: e.title }));

  const filtered = allBookings.filter((b) => {
    if (eventFilter && b.eventId !== eventFilter) return false;
    if (statusFilter && b.paymentStatus !== statusFilter) return false;
    if (q) {
      const name = (b.name ?? "").toLowerCase();
      const email = (b.email ?? "").toLowerCase();
      if (!name.includes(q) && !email.includes(q)) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Stats: paid bookings per event
  const statsByEvent = new Map<string, { count: number; revenue: number; currency: string }>();
  for (const b of allBookings) {
    if (b.paymentStatus !== "paid") continue;
    const existing = statsByEvent.get(b.eventId) ?? { count: 0, revenue: 0, currency: b.currency ?? "usd" };
    existing.count++;
    existing.revenue += b.amountTotal ?? 0;
    statsByEvent.set(b.eventId, existing);
  }

  return (
    <>
      <AdminPageHeader
        title="Bookings"
        description="Event registrations collected through Stripe Checkout."
        actions={<ExportBookingsButton bookings={filtered} events={events} />}
      />

      {error && (
        <p role="alert" className="mb-6 rounded border border-red-800/50 bg-red-950/40 px-4 py-3 font-sans text-sm text-red-300">
          Stripe API error: {error}
        </p>
      )}

      {truncated && (
        <p role="status" className="mb-6 rounded border border-amber-700/40 bg-amber-900/20 px-4 py-3 font-sans text-sm text-amber-300">
          Showing the most recent 1,000 checkout sessions. Older bookings are in the Stripe Dashboard.
        </p>
      )}

      {/* Per-event stats */}
      {statsByEvent.size > 0 && (
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[...statsByEvent.entries()].map(([eventId, stat]) => (
            <div key={eventId} className="flex flex-col rounded border border-ivory/10 bg-ivory/5 p-4">
              <span className="truncate font-sans text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-mist" title={eventMap.get(eventId)}>
                {eventMap.get(eventId) ?? eventId}
              </span>
              <span className="mt-1 font-display text-2xl font-medium text-ivory">
                {new Intl.NumberFormat("en-US", { style: "currency", currency: stat.currency.toUpperCase() }).format(stat.revenue / 100)}
              </span>
              <span className="font-sans text-xs text-mist">{stat.count} booking{stat.count !== 1 ? "s" : ""}</span>
            </div>
          ))}
        </div>
      )}

      {allBookings.length === 0 && !error ? (
        <p className="font-sans text-sm text-mist">No event bookings found. Bookings appear here once a customer completes checkout.</p>
      ) : (
        <>
          <div className="mb-4">
            <TableFilters
              q={sp.q ?? ""}
              status={statusFilter}
              book={eventFilter}
              statusOptions={STATUS_OPTIONS}
              bookOptions={eventOptions}
              searchPlaceholder="Search name or email…"
            />
          </div>

          {rows.length === 0 ? (
            <p className="font-sans text-sm text-mist">No bookings match the current filters.</p>
          ) : (
            <>
              <div className="overflow-x-auto rounded border border-ivory/10">
                <table className="w-full font-sans text-sm">
                  <thead>
                    <tr className="border-b border-ivory/10 text-left">
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-mist">Date</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-mist">Event</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-mist">Name</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-mist">Email</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-mist">Amount</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-mist">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory/10">
                    {rows.map((b) => (
                      <tr key={b.sessionId} className="hover:bg-ivory/5">
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums text-mist">{fmtDate(b.created)}</td>
                        <td className="max-w-[180px] truncate px-4 py-3 text-ivory" title={eventMap.get(b.eventId)}>
                          {eventMap.get(b.eventId) ?? b.eventId}
                        </td>
                        <td className="px-4 py-3 text-ivory">{b.name ?? "—"}</td>
                        <td className="px-4 py-3 text-mist">{b.email ?? "—"}</td>
                        <td className="px-4 py-3 font-semibold tabular-nums text-ivory">{fmt(b.amountTotal, b.currency)}</td>
                        <td className="px-4 py-3">
                          <StatusPill tone={STATUS_TONE[b.paymentStatus] ?? "muted"}>{b.paymentStatus}</StatusPill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 flex items-center justify-between gap-4">
                <p className="font-sans text-xs text-mist">
                  {filtered.length} booking{filtered.length !== 1 ? "s" : ""}
                </p>
                <Suspense><TablePagination page={safePage} totalPages={totalPages} /></Suspense>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
