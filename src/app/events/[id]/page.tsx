import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { readEvents, isEventActive } from "@/lib/event-store";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const today = new Date().toISOString().slice(0, 10);
  const events = await readEvents();
  const event = events.find((e) => e.id === id && e.published && isEventActive(e, today));
  if (!event) return {};
  return {
    title: event.title,
    description: event.description?.slice(0, 160) || undefined,
  };
}

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const today = new Date().toISOString().slice(0, 10);
  const events = await readEvents();
  const event = events.find((e) => e.id === id && e.published && isEventActive(e, today));
  if (!event) notFound();

  return (
    <>
      {event.imageUrl && (
        <div className="relative aspect-[3/1] w-full overflow-hidden border-b border-sand bg-linen">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={event.imageUrl}
            alt={event.imageAlt ?? event.title}
            className="h-full w-full object-cover"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-espresso/60 to-transparent" />
        </div>
      )}

      <section className="py-section">
        <Container className="max-w-3xl">
          <div className="flex flex-col gap-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <h1 className="font-display text-display-lg font-medium text-espresso text-balance">
                {event.title}
              </h1>
              {event.priceCents !== undefined && (
                <p className="font-display text-display-md font-medium text-ember shrink-0">
                  ${(event.priceCents / 100).toFixed(2)}
                </p>
              )}
            </div>

            {event.eventDate && (
              <p className="font-sans text-sm font-semibold text-gold-ink">
                {new Date(`${event.eventDate}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
              </p>
            )}

            {event.description && (
              <div className="flex flex-col gap-4 text-pretty text-stone">
                {event.description.split(/\n\s*\n/).map((p, i) => (
                  <p key={i}>{p.trim()}</p>
                ))}
              </div>
            )}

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
          </div>
        </Container>
      </section>
    </>
  );
}
