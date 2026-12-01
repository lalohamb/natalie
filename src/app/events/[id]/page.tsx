import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { readActiveEvents } from "@/lib/event-store";
import { ShareEventButton } from "./share-event-button";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const events = await readActiveEvents();
  const event = events.find((e) => e.id === id);
  if (!event) return {};
  return {
    title: event.title,
    description: event.description?.slice(0, 160) || undefined,
  };
}

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const events = await readActiveEvents();
  const event = events.find((e) => e.id === id);
  if (!event) notFound();

  const formattedDate = event.eventDate
    ? new Date(`${event.eventDate}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })
    : null;

  return (
    <section className="py-section">
      <Container className="max-w-16xl">
        <div className="grid gap-10 lg:grid-cols-[2fr_3fr] lg:items-start lg:gap-16">

          {/* Left — event details */}
          <div className="flex flex-col gap-6">
            <h1 className="font-display text-display-lg font-medium text-espresso text-balance">
              {event.title}
            </h1>

            {formattedDate && (
              <p className="font-sans text-sm font-semibold text-gold-ink">{formattedDate}</p>
            )}

            {event.priceCents !== undefined && (
              <p className="font-display text-display-md font-medium text-ember">
                ${(event.priceCents / 100).toFixed(2)}
              </p>
            )}

            {event.description && (
              <div className="flex flex-col gap-4 text-pretty text-stone">
                {event.description.split(/\n\s*\n/).map((p, i) => (
                  <p key={i}>{p.trim()}</p>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {event.stripePriceId && (
                <form method="POST" action="/api/checkout/event">
                  <input type="hidden" name="id" value={event.id} />
                  <button
                    type="submit"
                    className="inline-flex min-h-12 items-center justify-center rounded-sm bg-ember px-8 font-sans text-sm font-semibold tracking-[0.06em] text-ivory uppercase transition-colors hover:bg-ember-deep"
                  >
                    {event.registrationLabel ?? "Register"}
                    {event.priceCents !== undefined && ` — $${(event.priceCents / 100).toFixed(2)}`}
                  </button>
                </form>
              )}
              <ShareEventButton title={event.title} />
            </div>
          </div>

          {/* Right — image */}
          {event.imageUrl && (
            <div className="w-full bg-linen rounded-sm border border-sand overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={event.imageUrl}
                alt={event.imageAlt ?? event.title}
                className="w-full h-auto block"
              />
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
