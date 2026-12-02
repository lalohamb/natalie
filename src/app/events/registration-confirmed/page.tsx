import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button-link";
import { getCheckoutSession } from "@/lib/stripe";
import { readEvents } from "@/lib/event-store";
import { formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Registration Confirmed" };
export const instant = false;

type Props = { searchParams: Promise<{ session_id?: string; checkout?: string }> };

export default async function RegistrationConfirmedPage({ searchParams }: Props) {
  const { session_id, checkout } = await searchParams;

  if (checkout === "unavailable" || checkout === "busy") {
    const message =
      checkout === "busy"
        ? "Too many checkout attempts in a short time. You have not been charged — please wait a few minutes and try again."
        : "Checkout isn't available right now and you have not been charged. Please try again in a few minutes, or email info@natalieflemons.com and we will help you register.";
    return (
      <Container className="py-section max-w-xl">
        <p role="alert" className="border-l-2 border-ember bg-linen px-5 py-4 text-sm text-espresso">
          {message}
        </p>
        <div className="mt-8">
          <ButtonLink href="/events">Back to Events</ButtonLink>
        </div>
      </Container>
    );
  }

  if (!session_id) redirect("/events");

  let session;
  try {
    session = await getCheckoutSession(session_id);
  } catch {
    redirect("/events");
  }

  if (!session || session.payment_status !== "paid") redirect("/events");

  const eventId = session.metadata?.book_slug;
  const events = await readEvents();
  const adminEvent = eventId ? events.find((e) => e.id === eventId) : null;

  const name = session.customer_details?.name;
  const firstName = name?.split(" ")[0] ?? null;

  const eventDate = adminEvent?.eventDate
    ? new Date(`${adminEvent.eventDate}T00:00:00`).toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  return (
    <Container className="py-section max-w-xl">
      <div className="flex flex-col gap-8">
        <div>
          <p className="font-sans text-eyebrow font-semibold uppercase text-gold-ink tracking-[0.22em]">
            Registration Confirmed
          </p>
          <h1 className="mt-4 font-display text-display-md font-medium text-espresso">
            You&apos;re registered{firstName ? `, ${firstName}` : ""}!
          </h1>
          <p className="mt-4 text-stone">
            A confirmation email has been sent to {session.customer_details?.email ?? "your email address"}.
            You will also receive a separate receipt from Stripe.
          </p>
        </div>

        <div className="rounded border border-sand bg-linen p-6 flex flex-col gap-2">
          <p className="font-sans text-xs font-semibold uppercase tracking-widest text-stone mb-2">Event details</p>
          <p className="font-display text-lg font-medium text-espresso">
            {adminEvent?.title ?? "Event"}
          </p>
          {eventDate && (
            <p className="font-sans text-sm font-semibold text-[#8a6f3e]">{eventDate}</p>
          )}
          {session.amount_total !== null && (
            <p className="mt-2 text-sm text-espresso">
              Amount paid: <span className="font-semibold">{formatPrice(session.amount_total)}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-4">
          <ButtonLink href="/events">Back to Events</ButtonLink>
          <Link
            href="/events"
            className="self-center font-sans text-sm text-stone underline underline-offset-4 hover:text-espresso"
          >
            View all events
          </Link>
        </div>
      </div>
    </Container>
  );
}
