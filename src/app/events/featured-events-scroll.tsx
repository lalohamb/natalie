"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { AdminEvent } from "@/lib/event-store";

const BASE_SPEED = 0.2; // px per frame
const WHEEL_BOOST = 3;  // multiplier while scrolling
const BOOST_DECAY = 80; // frames until boost fades

export function FeaturedEventsScroll({ events }: { events: AdminEvent[] }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const boost = useRef(0);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner || events.length <= 2) return;

    let raf: number;
    const pos = { current: 0 };

    const step = () => {
      if (!paused.current || boost.current > 0) {
        const speed = BASE_SPEED + (boost.current > 0 ? BASE_SPEED * WHEEL_BOOST : 0);
        if (boost.current > 0) boost.current--;
        pos.current += speed;
        const half = inner.scrollHeight / 2;
        if (pos.current >= half) pos.current = 0;
        inner.style.transform = `translateY(-${pos.current}px)`;
      }
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      paused.current = false;
      pos.current += e.deltaY * 0.5;
      const half = inner.scrollHeight / 2;
      if (pos.current >= half) pos.current = 0;
      if (pos.current < 0) pos.current = half;
      inner.style.transform = `translateY(-${pos.current}px)`;
      boost.current = BOOST_DECAY;
    };

    outer.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      outer.removeEventListener("wheel", onWheel);
    };
  }, [events.length]);

  if (events.length === 0) return null;

  const cards = events.length > 2 ? [...events, ...events] : events;

  return (
    <div
      ref={outerRef}
      className="max-h-[640px] overflow-hidden relative"
      onMouseEnter={() => { paused.current = true; }}
      onMouseLeave={() => { paused.current = false; }}
    >
      <div ref={innerRef} className="flex flex-col gap-4">
        {cards.map((event, i) => (
          <Link
            key={`${event.id}-${i}`}
            href={`/events/${event.id}`}
            className="group flex flex-col overflow-hidden rounded-sm border border-sand bg-linen transition-colors hover:border-gold/60"
            style={event.color ? { borderTopColor: event.color, borderTopWidth: 3 } : undefined}
          >
            {event.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={event.imageUrl}
                alt={event.imageAlt ?? event.title}
                className="aspect-video w-full"
                style={{ objectFit: event.imageFit ?? "cover", objectPosition: event.imagePosition ?? "center" }}
              />
            )}
            <div className="flex flex-col gap-2 p-4">
              <h3 className="font-display text-lg font-medium text-espresso leading-snug group-hover:text-ember transition-colors">
                {event.title}
              </h3>
              {event.eventDate && (
                <p className="font-sans text-xs font-semibold text-gold-ink" style={event.color ? { color: event.color } : undefined}>
                  {new Date(`${event.eventDate}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
                </p>
              )}
              {event.description && (
                <p className="line-clamp-2 text-xs text-stone">{event.description}</p>
              )}
              <div className="mt-1 flex items-center justify-between gap-2">
                {event.priceCents !== undefined ? (
                  <span className="font-sans text-sm font-semibold text-ember">
                    ${(event.priceCents / 100).toFixed(2)}
                  </span>
                ) : <span />}
                <span className="font-sans text-xs font-semibold text-gold-ink uppercase tracking-[0.08em] group-hover:text-ember transition-colors">
                  {event.registrationLabel ?? "Learn more"} →
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
