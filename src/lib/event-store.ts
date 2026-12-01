import "server-only";

import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import { cacheTag } from "next/cache";
import { z } from "zod";
import { STORAGE_DIR, dataPath, writeFileAtomic } from "@/lib/storage";

const MANIFEST_PATH = dataPath(STORAGE_DIR, "events.json");

export const EVENTS_CACHE_TAG = "admin-events";

const eventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(160),
  description: z.string(),
  imageUrl: z.string().optional(),
  imageAlt: z.string().max(300).optional(),
  imagePosition: z.string().optional(),
  imageFit: z.enum(["cover", "contain"]).optional(),
  color: z.string().optional(),
  stripeProductId: z.string().optional(),
  stripePriceId: z.string().optional(),
  priceCents: z.number().int().optional(),
  registrationUrl: z.string().optional(),
  registrationLabel: z.string().max(60).optional(),
  /** ISO 8601 date string "YYYY-MM-DD" — event is hidden after this date */
  eventDate: z.string().optional(),
  published: z.boolean(),
  displayOrder: z.number().int(),
  createdAt: z.string(),
});

const manifestSchema = z.object({
  events: z.array(eventSchema),
});

export type AdminEvent = z.infer<typeof eventSchema>;

export async function readEvents(): Promise<AdminEvent[]> {
  "use cache";
  cacheTag(EVENTS_CACHE_TAG);
  let raw: string;
  try {
    raw = await fs.readFile(MANIFEST_PATH, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
  return manifestSchema.parse(JSON.parse(raw)).events.sort((a, b) => a.displayOrder - b.displayOrder);
}

/** Returns published events that have not yet expired, for public pages. */
export async function readActiveEvents(): Promise<AdminEvent[]> {
  "use cache";
  cacheTag(EVENTS_CACHE_TAG);
  let raw: string;
  try {
    raw = await fs.readFile(MANIFEST_PATH, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
  const all = manifestSchema.parse(JSON.parse(raw)).events.sort((a, b) => a.displayOrder - b.displayOrder);
  const today = new Date().toISOString().slice(0, 10);
  return all.filter((e) => e.published && (!e.eventDate || e.eventDate >= today));
}

let writeQueue: Promise<unknown> = Promise.resolve();

export function updateEvents<T>(mutate: (events: AdminEvent[]) => T | Promise<T>): Promise<T> {
  const run = writeQueue.then(async () => {
    const events = await readEvents();
    const result = await mutate(events);
    events.sort((a, b) => a.displayOrder - b.displayOrder).forEach((e, i) => (e.displayOrder = i + 1));
    await writeFileAtomic(MANIFEST_PATH, JSON.stringify({ events }, null, 2) + "\n");
    return result;
  });
  writeQueue = run.catch(() => {});
  return run;
}

export const newEventId = () => `ev-${randomUUID().slice(0, 8)}`;

/** Returns true if the event should be visible today (no date set, or date is today or in the future).
 * Must only be called inside a "use cache" boundary or after instant = false, as it reads the current date. */
export function isEventActive(event: AdminEvent, today: string): boolean {
  if (!event.eventDate) return true;
  return event.eventDate >= today;
}
