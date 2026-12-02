import { type NextRequest, NextResponse } from "next/server";
import { readEvents } from "@/lib/event-store";
import { getCheckoutSession } from "@/lib/stripe";
import { sendConfirmationEmail } from "@/lib/confirmation-email";

/*
 * POST /api/webhooks/stripe
 *
 * Receives Stripe webhook events and sends branded confirmation emails via
 * Resend. Only `checkout.session.completed` with payment_status "paid" is
 * acted on; everything else returns 200 immediately.
 *
 * Stripe signature verification uses the raw request body and
 * STRIPE_WEBHOOK_SECRET (whsec_… from the Stripe Dashboard → Webhooks).
 *
 * Register this endpoint in Stripe Dashboard → Developers → Webhooks:
 *   Endpoint URL:  https://<your-domain>/api/webhooks/stripe
 *   Events:        checkout.session.completed
 */

// Stripe's HMAC-SHA256 signature verification — no SDK needed.
async function verifyStripeSignature(
  body: string,
  header: string,
  secret: string,
): Promise<boolean> {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  const timestamp = parts["t"];
  const sig = parts["v1"];
  if (!timestamp || !sig) return false;

  // Reject payloads older than 5 minutes to prevent replay attacks.
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const expected = Buffer.from(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${body}`)),
  ).toString("hex");

  return expected === sig;
}

type StripeSession = {
  id: string;
  payment_status: string;
  customer_details: { name: string | null; email: string | null } | null;
  amount_total: number | null;
  currency: string | null;
  metadata: Record<string, string>;
};

export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[webhook/stripe] STRIPE_WEBHOOK_SECRET is not set");
    return new NextResponse("Webhook secret not configured", { status: 500 });
  }

  const body = await request.text();
  const sig = request.headers.get("stripe-signature") ?? "";

  const valid = await verifyStripeSignature(body, sig, secret);
  if (!valid) {
    console.warn("[webhook/stripe] invalid signature");
    return new NextResponse("Invalid signature", { status: 400 });
  }

  let event: { type: string; data: { object: StripeSession } };
  try {
    event = JSON.parse(body);
  } catch {
    return new NextResponse("Invalid JSON", { status: 400 });
  }

  if (event.type !== "checkout.session.completed") {
    return new NextResponse("OK", { status: 200 });
  }

  const session = event.data.object;
  if (session.payment_status !== "paid") return new NextResponse("OK", { status: 200 });

  const email = session.customer_details?.email;
  if (!email) return new NextResponse("OK", { status: 200 });

  const name = session.customer_details?.name ?? null;
  const slug = session.metadata?.book_slug ?? "";

  // Determine if this is an event registration (ev-…) or a book order.
  if (slug.startsWith("ev-")) {
    const events = await readEvents();
    const adminEvent = events.find((e) => e.id === slug);

    await sendConfirmationEmail({
      kind: "event",
      to: email,
      name,
      eventTitle: adminEvent?.title ?? "Event",
      eventDate: adminEvent?.eventDate ?? null,
      amountTotal: session.amount_total,
      currency: session.currency,
      receiptUrl: await getReceiptUrl(session.id),
    });
  } else {
    // Book order — fetch line items for the order summary.
    let fullSession: Awaited<ReturnType<typeof getCheckoutSession>> = null;
    try {
      fullSession = await getCheckoutSession(session.id);
    } catch {
      // Non-fatal: send without line items.
    }
    const items = (fullSession?.line_items?.data ?? []).map((li) => ({
      description: li.description ?? "Book",
      amountTotal: li.amount_total,
    }));

    await sendConfirmationEmail({
      kind: "book",
      to: email,
      name,
      items,
      amountTotal: session.amount_total,
      currency: session.currency,
      receiptUrl: await getReceiptUrl(session.id),
    });
  }

  return new NextResponse("OK", { status: 200 });
}

/** Fetches the Stripe receipt URL from the payment intent's latest charge. */
async function getReceiptUrl(sessionId: string): Promise<string | null> {
  try {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) return null;
    const res = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=payment_intent.latest_charge`,
      { headers: { Authorization: `Bearer ${key}`, "Stripe-Version": "2025-06-30.basil" }, cache: "no-store" },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      payment_intent?: { latest_charge?: { receipt_url?: string | null } | null } | null;
    };
    return data.payment_intent?.latest_charge?.receipt_url ?? null;
  } catch {
    return null;
  }
}
