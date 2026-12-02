import "server-only";

/*
 * Order / registration confirmation emails via Resend.
 *
 * Triggered by the Stripe webhook (checkout.session.completed), never by the
 * success-page redirect, so the email fires even if the buyer closes the tab.
 *
 * Env vars (shared with contact-email.ts):
 *   RESEND_API_KEY
 *   CONTACT_EMAIL_FROM   sender address on a Resend-verified domain
 */

export type BookConfirmationData = {
  kind: "book";
  to: string;
  name: string | null;
  items: { description: string; amountTotal: number }[];
  amountTotal: number | null;
  currency: string | null;
  receiptUrl: string | null;
};

export type EventConfirmationData = {
  kind: "event";
  to: string;
  name: string | null;
  eventTitle: string;
  eventDate: string | null;
  amountTotal: number | null;
  currency: string | null;
  receiptUrl: string | null;
};

export type ConfirmationData = BookConfirmationData | EventConfirmationData;
export type ConfirmationResult = "sent" | "not-configured" | "error";

const DEFAULT_FROM = "Natalie Flemons Ministries <onboarding@resend.dev>";

function fmt(cents: number | null, currency: string | null) {
  if (cents === null) return "";
  const code = (currency ?? "usd").toUpperCase();
  return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).format(cents / 100);
}

function buildEmail(data: ConfirmationData): { subject: string; text: string; html: string } {
  const firstName = data.name?.split(" ")[0] ?? null;
  const greeting = firstName ? `Hi ${firstName},` : "Hello,";

  if (data.kind === "book") {
    const lines = data.items.map((i) => `  ${i.description}  ${fmt(i.amountTotal, data.currency)}`).join("\n");
    const total = data.amountTotal !== null ? `\nTotal: ${fmt(data.amountTotal, data.currency)}` : "";
    const receipt = data.receiptUrl ? `\n\nView your receipt: ${data.receiptUrl}` : "";
    const text = [
      greeting,
      "",
      "Thank you for your order! Natalie will ship your book within 7–10 business days.",
      "",
      "Order summary:",
      lines,
      total,
      receipt,
      "",
      "— Natalie Flemons Ministries",
    ].join("\n");

    const itemRows = data.items
      .map(
        (i) =>
          `<tr><td style="padding:4px 0;color:#3d2b1f">${i.description}</td><td style="padding:4px 0;text-align:right;color:#3d2b1f">${fmt(i.amountTotal, data.currency)}</td></tr>`,
      )
      .join("");
    const totalRow =
      data.amountTotal !== null
        ? `<tr style="border-top:1px solid #d9cfc7"><td style="padding:8px 0 0;font-weight:600;color:#3d2b1f">Total</td><td style="padding:8px 0 0;text-align:right;font-weight:600;color:#3d2b1f">${fmt(data.amountTotal, data.currency)}</td></tr>`
        : "";
    const receiptLink = data.receiptUrl
      ? `<p style="margin:24px 0 0"><a href="${data.receiptUrl}" style="color:#8a6f3e">View receipt →</a></p>`
      : "";

    const html = `<!DOCTYPE html><html><body style="font-family:Georgia,serif;background:#faf7f4;margin:0;padding:32px 16px">
<div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e8e0d8;border-radius:4px;padding:40px">
<p style="margin:0 0 8px;font-family:sans-serif;font-size:11px;font-weight:600;letter-spacing:.15em;text-transform:uppercase;color:#8a6f3e">Order Confirmed</p>
<h1 style="margin:0 0 20px;font-size:24px;font-weight:500;color:#3d2b1f">Thank you${firstName ? `, ${firstName}` : ""}!</h1>
<p style="color:#5a4a3a;line-height:1.6">Your order is confirmed. Natalie will ship your book within 7–10 business days.</p>
<table style="width:100%;border-collapse:collapse;margin:24px 0">${itemRows}${totalRow}</table>
${receiptLink}
<p style="margin:32px 0 0;font-family:sans-serif;font-size:12px;color:#8a8078">— Natalie Flemons Ministries</p>
</div></body></html>`;

    return { subject: "Your order is confirmed — Natalie Flemons Ministries", text, html };
  }

  // event
  const dateStr = data.eventDate
    ? new Date(`${data.eventDate}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })
    : null;
  const amountLine = data.amountTotal !== null ? `\nAmount paid: ${fmt(data.amountTotal, data.currency)}` : "";
  const receipt = data.receiptUrl ? `\n\nView your receipt: ${data.receiptUrl}` : "";
  const text = [
    greeting,
    "",
    `You're registered for: ${data.eventTitle}`,
    ...(dateStr ? [`Date: ${dateStr}`] : []),
    amountLine,
    receipt,
    "",
    "We look forward to seeing you there!",
    "",
    "— Natalie Flemons Ministries",
  ].join("\n");

  const dateRow = dateStr
    ? `<p style="margin:4px 0;font-family:sans-serif;font-size:13px;color:#8a6f3e;font-weight:600">${dateStr}</p>`
    : "";
  const amountRow =
    data.amountTotal !== null
      ? `<p style="margin:16px 0 0;color:#5a4a3a">Amount paid: <strong>${fmt(data.amountTotal, data.currency)}</strong></p>`
      : "";
  const receiptLink = data.receiptUrl
    ? `<p style="margin:24px 0 0"><a href="${data.receiptUrl}" style="color:#8a6f3e">View receipt →</a></p>`
    : "";

  const html = `<!DOCTYPE html><html><body style="font-family:Georgia,serif;background:#faf7f4;margin:0;padding:32px 16px">
<div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e8e0d8;border-radius:4px;padding:40px">
<p style="margin:0 0 8px;font-family:sans-serif;font-size:11px;font-weight:600;letter-spacing:.15em;text-transform:uppercase;color:#8a6f3e">Registration Confirmed</p>
<h1 style="margin:0 0 20px;font-size:24px;font-weight:500;color:#3d2b1f">You're registered${firstName ? `, ${firstName}` : ""}!</h1>
<p style="margin:0 0 4px;font-size:18px;font-weight:500;color:#3d2b1f">${data.eventTitle}</p>
${dateRow}
${amountRow}
${receiptLink}
<p style="margin:32px 0 0;color:#5a4a3a;line-height:1.6">We look forward to seeing you there!</p>
<p style="margin:32px 0 0;font-family:sans-serif;font-size:12px;color:#8a8078">— Natalie Flemons Ministries</p>
</div></body></html>`;

  return { subject: `You're registered: ${data.eventTitle}`, text, html };
}

export async function sendConfirmationEmail(data: ConfirmationData): Promise<ConfirmationResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return "not-configured";

  const { subject, text, html } = buildEmail(data);

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      from: process.env.CONTACT_EMAIL_FROM || DEFAULT_FROM,
      to: [data.to],
      subject,
      text,
      html,
    }),
  });

  if (!res.ok) {
    console.error("[confirmation-email] Resend error", res.status, await res.text());
    return "error";
  }
  return "sent";
}
