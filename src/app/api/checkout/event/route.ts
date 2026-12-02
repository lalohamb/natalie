import { type NextRequest, NextResponse } from "next/server";
import { readEvents } from "@/lib/event-store";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { createCheckoutSession } from "@/lib/stripe";

/*
 * POST /api/checkout/event — starts Stripe Checkout for one admin-managed event.
 *
 * The browser sends only the event `id`. The Stripe price is looked up here
 * from the event store — a price id sent by the browser is never used.
 *
 * Outcomes:
 *   303 → Stripe Checkout URL          session created
 *   303 → /events?checkout=unavailable Stripe not configured or refused
 *   303 → /events?checkout=busy        rate limit reached
 *   404                                no such published event with a price
 *   400                                missing id
 */

const limiter = createRateLimiter({ limit: 10, windowMs: 10 * 60 * 1000 });

export async function POST(request: NextRequest) {
  let id: string;
  try {
    id = String((await request.formData()).get("id") ?? "");
  } catch {
    return NextResponse.json({ error: "Expected a form submission." }, { status: 400 });
  }
  if (!id) return NextResponse.json({ error: "Missing event id." }, { status: 400 });

  const events = await readEvents();
  const event = events.find((e) => e.id === id && e.published && e.stripePriceId);
  if (!event?.stripePriceId) {
    return NextResponse.json({ error: "This event is not available for registration." }, { status: 404 });
  }

  const origin = (process.env.NEXT_PUBLIC_SITE_URL ?? request.nextUrl.origin).replace(/\/$/, "");
  const back = (state: string) => NextResponse.redirect(`${origin}/events/registration-confirmed?checkout=${state}`, 303);

  if (!limiter.hit(clientIp(request.headers))) return back("busy");

  if (!process.env.STRIPE_SECRET_KEY) {
    console.error("[checkout/event] STRIPE_SECRET_KEY is not set");
    return back("unavailable");
  }

  let result;
  try {
    result = await createCheckoutSession({
      priceId: event.stripePriceId,
      successUrl: `${origin}/events/registration-confirmed?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/events`,
      bookSlug: event.id,
      fulfilment: { shippingCountries: ["US"], automaticTax: false },
    });
  } catch (err) {
    console.error("[checkout/event] could not reach Stripe", err);
    return back("unavailable");
  }

  if (!result.ok) return back("unavailable");
  return NextResponse.redirect(result.url, 303);
}
