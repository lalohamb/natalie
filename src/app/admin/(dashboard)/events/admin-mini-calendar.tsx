"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getCalendarMonth, type MiniCalEvent } from "./calendar-actions";

const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function toUtcDate(month: string, day: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

function daysInMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function firstDayOffset(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
}

function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthTitle(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}

function ymd(month: string, day: number) {
  const [y, m] = month.split("-").map(Number);
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function AdminMiniCalendar({
  selectedDate,
  onSelect,
}: {
  selectedDate: string;
  onSelect: (date: string) => void;
}) {
  const todayMonth = new Date().toISOString().slice(0, 7);
  const [month, setMonth] = useState(selectedDate ? selectedDate.slice(0, 7) : todayMonth);
  const [events, setEvents] = useState<MiniCalEvent[]>([]);
  const [timeZone, setTimeZone] = useState("UTC");
  const [loading, setLoading] = useState(false);

  // Follow selectedDate month changes from the date input
  useEffect(() => {
    if (selectedDate && selectedDate.slice(0, 7) !== month) {
      setMonth(selectedDate.slice(0, 7));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getCalendarMonth(month).then((result) => {
      if (cancelled) return;
      setEvents(result.events);
      setTimeZone(result.timeZone);
      setLoading(false);
    }).catch(() => setLoading(false));
    return () => { cancelled = true; };
  }, [month]);

  const eventDates = new Map<string, MiniCalEvent[]>();
  for (const e of events) {
    const date = e.allDay ? e.start : e.start.slice(0, 10);
    if (!eventDates.has(date)) eventDates.set(date, []);
    eventDates.get(date)!.push(e);
  }

  const offset = firstDayOffset(month);
  const total = daysInMonth(month);
  const cells: (number | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="rounded border border-ivory/10 bg-espresso/30 p-4">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMonth((m) => addMonths(m, -1))}
          className="flex size-7 items-center justify-center rounded text-mist hover:bg-ivory/10 hover:text-ivory"
        >
          <ChevronLeft className="size-4" strokeWidth={1.75} />
        </button>
        <span className="font-sans text-xs font-semibold text-ivory">
          {monthTitle(month)}
          {loading && <span className="ml-1.5 text-mist opacity-60">…</span>}
        </span>
        <button
          type="button"
          onClick={() => setMonth((m) => addMonths(m, 1))}
          className="flex size-7 items-center justify-center rounded text-mist hover:bg-ivory/10 hover:text-ivory"
        >
          <ChevronRight className="size-4" strokeWidth={1.75} />
        </button>
      </div>

      {/* Weekday headers */}
      <div className="mb-1 grid grid-cols-7 text-center">
        {DAYS.map((d) => (
          <span key={d} className="font-sans text-[0.625rem] font-semibold text-mist/60 uppercase">
            {d}
          </span>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map((day, i) => {
          if (!day) return <span key={i} />;
          const date = ymd(month, day);
          const dayEvents = eventDates.get(date) ?? [];
          const hasEvent = dayEvents.length > 0;
          const isSelected = date === selectedDate;

          return (
            <button
              key={date}
              type="button"
              title={hasEvent ? dayEvents.map((e) => e.title).join(", ") : undefined}
              onClick={() => onSelect(date)}
              className={[
                "relative flex flex-col items-center justify-center gap-0.5 rounded py-1 font-sans text-xs transition-colors",
                isSelected
                  ? "bg-gold text-espresso font-semibold"
                  : hasEvent
                    ? "bg-ivory/10 text-ivory hover:bg-ivory/20"
                    : "text-mist hover:bg-ivory/10 hover:text-ivory",
              ].join(" ")}
            >
              {day}
              {hasEvent && !isSelected && (
                <span className="size-1 rounded-full bg-ember" />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-3 flex items-center justify-between border-t border-ivory/10 pt-3">
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-ember" />
          <span className="font-sans text-[0.625rem] text-mist">iCal event · {timeZone}</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/admin/calendar"
            className="font-sans text-[0.625rem] text-mist underline underline-offset-2 hover:text-ivory"
          >
            Manage calendar →
          </Link>
          <a
            href="https://calendar.google.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-sans text-[0.625rem] text-mist underline underline-offset-2 hover:text-ivory"
          >
            Google Calendar ↗
          </a>
        </div>
      </div>
    </div>
  );
}
