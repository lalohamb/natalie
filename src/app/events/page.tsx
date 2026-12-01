import type { Metadata } from "next";
export const instant = false;
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { MonthCalendar } from "@/components/calendar/month-calendar";
import { Reveal } from "@/components/motion/reveal";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Eyebrow } from "@/components/ui/eyebrow";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicCalendar } from "@/lib/google-calendar";
import { readActiveEvents } from "@/lib/event-store";

export const metadata: Metadata = {
  title: "Events",
  description:
    "Upcoming events for Natalie Flemons Ministries — conferences, services, workshops, and appearances.",
  alternates: { canonical: "/events" },
  openGraph: { url: "/events" },
};

async function EventsCalendar({ adminEvents }: { adminEvents: { eventDate?: string; color?: string }[] }) {
  const calendar = await getPublicCalendar();

  if (!calendar) {
    return (
      <Reveal>
        <div className="rounded-sm border border-sand bg-linen px-8 py-12 text-center">
          <span aria-hidden className="mx-auto block h-px w-8 bg-gold" />
          <p className="mt-6 font-display text-display-sm font-medium text-espresso">
            The upcoming schedule is being finalised.
          </p>
          <p className="mt-3 text-stone">
            Check back soon, or{" "}
            <Link href="#invite" className="text-ember underline underline-offset-4 hover:decoration-2">
              invite Natalie to your event
            </Link>
            .
          </p>
        </div>
      </Reveal>
    );
  }

  // `calendar.currentMonth` is already the current month in the calendar's own time zone.
  return (
    <div className="rounded-sm bg-linen p-4 sm:p-6">
      <MonthCalendar calendar={calendar} adminEvents={adminEvents} />
    </div>
  );
}

export default async function EventsPage() {
  const publishedEvents = await readActiveEvents();

  return (
    <>
      {/* ── Header ── */}
      <section aria-labelledby="events-heading" className="relative border-b border-sand">
        <div className="relative w-full h-[300px] sm:h-[420px] lg:h-[500px]">
          <Image
            src="/Open Bible Overlooking Golden Cityscape.png"
            alt=""
            aria-hidden
            fill
            fetchPriority="high"
            loading="eager"
            quality={85}
            sizes="100vw"
            className="object-cover object-bottom"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-espresso/80 via-espresso/40 to-transparent" />
          <div className="absolute inset-0 flex items-start pt-16">
            <div className="w-full pl-26 pr-[var(--spacing-gutter)]">
              <div className="max-w-xl">
                <p className="flex items-center gap-4 font-sans text-eyebrow font-semibold uppercase text-gold-light">
                  <span aria-hidden className="rule-gold" />
                  Upcoming Schedule
                </p>
                <h1 id="events-heading" className="mt-4 font-display text-display-lg font-medium text-ivory motion-safe:animate-rise">
                  Events &amp; Appearances
                </h1>
                <p className="mt-4 max-w-prose text-lede text-mist">
                  Conferences, services, workshops, and ministry appearances.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Schedule + Featured Events ── */}
      <section className="pt-8 pb-section">
        <Container>
          <div className="mb-8 flex justify-end">
            <ButtonLink
              href="#invite"
              variant="secondary"
              className="shrink-0 motion-safe:animate-rise [animation-delay:120ms]"
            >
              Invite Natalie
            </ButtonLink>
          </div>

          <div className={publishedEvents.length > 0 ? "grid gap-8 lg:grid-cols-[1fr_320px] lg:items-start" : ""}>
            {/* Calendar */}
            <Suspense>
              <EventsCalendar adminEvents={publishedEvents} />
            </Suspense>

            {/* Featured events sidebar */}
            {publishedEvents.length > 0 && (
              <aside aria-labelledby="featured-events-heading">
                <h2 id="featured-events-heading" className="mb-4 font-sans text-xs font-semibold tracking-[0.14em] text-gold-ink uppercase">
                  Featured Events
                </h2>
                <div className="flex flex-col gap-4">
                  {publishedEvents.map((event) => (
                    <Link
                      key={event.id}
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
              </aside>
            )}
          </div>
        </Container>
      </section>

      {/* ── Invite Natalie ── */}
      <section
        id="invite"
        aria-labelledby="invite-heading"
        className="scroll-mt-24 bg-forest py-section text-ivory"
      >
        <Container className="grid gap-12 lg:grid-cols-12 lg:items-end lg:gap-8">
          <Reveal className="lg:col-span-7">
            <Eyebrow tone="dark">Speaking &amp; Ministry</Eyebrow>
            <h2
              id="invite-heading"
              className="mt-6 font-display text-display-xl font-medium uppercase"
            >
              Invite Natalie
            </h2>
            <p className="mt-8 max-w-xl text-lede text-pretty text-mist">
              Natalie is a sought-after speaker, spiritual advisor and builder of God&apos;s Kingdom.
              Churches, ministries, organizations and event coordinators are invited to share the
              details of their gathering.
            </p>
          </Reveal>

          <Reveal className="lg:col-span-4 lg:col-start-9" delay={0.1}>
            <ul className="border-t border-ivory/20">
              {["Churches", "Ministries", "Organizations", "Event coordinators"].map((audience) => (
                <li
                  key={audience}
                  className="border-b border-ivory/20 py-3.5 font-display text-xl text-ivory italic"
                >
                  {audience}
                </li>
              ))}
            </ul>
            <ButtonLink href="/contact" variant="inverse" arrow className="mt-10 w-full sm:w-auto">
              Submit an Inquiry
            </ButtonLink>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
