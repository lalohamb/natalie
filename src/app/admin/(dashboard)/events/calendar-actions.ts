"use server";

import { getPublicCalendar } from "@/lib/google-calendar";

export type MiniCalEvent = { id: string; title: string; start: string; allDay: boolean };

/** Returns iCal events that touch the given month (YYYY-MM). */
export async function getCalendarMonth(month: string): Promise<{ timeZone: string; events: MiniCalEvent[] }> {
  const calendar = await getPublicCalendar();
  if (!calendar) return { timeZone: "UTC", events: [] };

  const events = calendar.events.filter((e) => {
    const start = e.allDay ? e.start : e.start.slice(0, 7);
    const end = e.allDay ? e.end : e.end.slice(0, 7);
    return start.slice(0, 7) <= month && end.slice(0, 7) >= month;
  });

  return {
    timeZone: calendar.timeZone,
    events: events.map((e) => ({ id: e.id, title: e.title, start: e.start, allDay: e.allDay })),
  };
}
