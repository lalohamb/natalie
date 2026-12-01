"use client";

import type { EventBooking } from "@/lib/stripe";
import type { AdminEvent } from "@/lib/event-store";

function fmt(amount: number | null, currency: string | null) {
  if (amount === null || !currency) return "";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);
}

function fmtDate(unix: number) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(unix * 1000));
}

function toCSV(rows: EventBooking[], events: AdminEvent[]): string {
  const eventMap = new Map(events.map((e) => [e.id, e.title]));
  const header = ["Date", "Event", "Name", "Email", "Amount", "Status", "Session ID"];
  const lines = rows.map((r) => [
    fmtDate(r.created),
    eventMap.get(r.eventId) ?? r.eventId,
    r.name ?? "",
    r.email ?? "",
    fmt(r.amountTotal, r.currency),
    r.paymentStatus,
    r.sessionId,
  ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
  return [header.join(","), ...lines].join("\n");
}

export function ExportBookingsButton({ bookings, events }: { bookings: EventBooking[]; events: AdminEvent[] }) {
  const handleExport = () => {
    const csv = toCSV(bookings, events);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `event-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={bookings.length === 0}
      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-sm border border-ivory/25 px-4 font-sans text-xs font-semibold tracking-[0.06em] text-ivory uppercase transition-colors hover:bg-ivory/10 disabled:pointer-events-none disabled:opacity-40"
    >
      Export CSV
    </button>
  );
}
