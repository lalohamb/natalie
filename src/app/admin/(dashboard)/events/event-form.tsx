"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useReducer, useState } from "react";
import type { AdminEvent } from "@/lib/event-store";
import type { MediaFile } from "@/lib/media-store";
import type { StripePrice, StripeProduct } from "@/lib/stripe";
import { saveEvent, getStripeProductsForPicker, type FormState } from "../../actions";
import { adminButton, adminInput } from "../../_components/admin-ui";
import { FileUploader } from "../../_components/file-uploader";

const initial: FormState = { status: "idle" };

type StripeState = {
  products: StripeProduct[];
  prices: StripePrice[];
  selectedProductId: string;
  selectedPriceId: string;
  loading: boolean;
  error: string | null;
};
type StripeAction =
  | { type: "loading" }
  | { type: "products_loaded"; products: StripeProduct[]; prices: StripePrice[] }
  | { type: "prices_loaded"; prices: StripePrice[]; productId: string }
  | { type: "select_price"; priceId: string }
  | { type: "clear_product" }
  | { type: "error"; message: string };

function stripeReducer(s: StripeState, a: StripeAction): StripeState {
  switch (a.type) {
    case "loading": return { ...s, loading: true, error: null };
    case "products_loaded": return { ...s, loading: false, products: a.products, prices: a.prices, error: null };
    case "prices_loaded": return { ...s, loading: false, prices: a.prices, selectedProductId: a.productId, selectedPriceId: "", error: null };
    case "select_price": return { ...s, selectedPriceId: a.priceId };
    case "clear_product": return { ...s, prices: [], selectedProductId: "", selectedPriceId: "", error: null };
    case "error": return { ...s, loading: false, error: a.message };
  }
}

const FOCAL_POINTS = [
  { value: "top left",     label: "↖" },
  { value: "top center",   label: "↑" },
  { value: "top right",    label: "↗" },
  { value: "left",         label: "←" },
  { value: "center",       label: "·" },
  { value: "right",        label: "→" },
  { value: "bottom left",  label: "↙" },
  { value: "bottom",       label: "↓" },
  { value: "bottom right", label: "↘" },
] as const;

export function EventForm({ event, files: initialFiles }: { event?: AdminEvent; files: MediaFile[] }) {
  const [state, action, pending] = useActionState(saveEvent.bind(null, event?.id ?? null), initial);
  const [files, setFiles] = useState(initialFiles);
  const [imageUrl, setImageUrl] = useState(event?.imageUrl ?? "");
  const [imagePosition, setImagePosition] = useState(event?.imagePosition ?? "center");

  const [stripe, dispatchStripe] = useReducer(stripeReducer, {
    products: [],
    prices: [],
    selectedProductId: event?.stripeProductId ?? "",
    selectedPriceId: event?.stripePriceId ?? "",
    loading: false,
    error: null,
  });

  // Load Stripe products on mount
  useEffect(() => {
    dispatchStripe({ type: "loading" });
    getStripeProductsForPicker(event?.stripeProductId || undefined)
      .then(({ products, prices }) => dispatchStripe({ type: "products_loaded", products, prices }))
      .catch((err: unknown) => dispatchStripe({ type: "error", message: String(err instanceof Error ? err.message : err) }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onProductChange = (productId: string) => {
    if (!productId) { dispatchStripe({ type: "clear_product" }); return; }
    dispatchStripe({ type: "loading" });
    getStripeProductsForPicker(productId)
      .then(({ prices }) => dispatchStripe({ type: "prices_loaded", prices, productId }))
      .catch((err: unknown) => dispatchStripe({ type: "error", message: String(err instanceof Error ? err.message : err) }));
  };

  const imageFiles = files.filter((f) => f.kind === "image");
  const errors = state.fieldErrors ?? {};

  const onUploaded = (file: MediaFile) => {
    setFiles((prev) => [file, ...prev.filter((f) => f.url !== file.url)]);
    if (file.kind === "image") setImageUrl(file.url);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => action(formData));
      }}
      className="flex flex-col gap-6 max-w-2xl"
      noValidate
    >
      {state.status === "error" && state.message && (
        <p role="alert" className="rounded border border-red-800/50 bg-red-950/40 px-4 py-3 font-sans text-sm text-red-300">
          {state.message}
        </p>
      )}
      {state.status === "success" && state.message && (
        <p role="status" className="rounded border border-green-800/50 bg-green-950/40 px-4 py-3 font-sans text-sm text-green-300">
          {state.message}{" "}
          <Link href="/admin/events" className="underline underline-offset-4 hover:text-ivory">Back to events →</Link>
        </p>
      )}

      <Field label="Title" htmlFor="title" error={errors.title}>
        <input id="title" name="title" defaultValue={event?.title} required maxLength={160} className={adminInput} />
      </Field>

      <Field label="Event date" htmlFor="eventDate" hint="Event is automatically hidden after this date. Leave blank to show indefinitely.">
        <input id="eventDate" name="eventDate" type="date" defaultValue={event?.eventDate ?? ""} className={`${adminInput} max-w-xs`} />
      </Field>

      <Field label="Description" htmlFor="description" hint="Full description. Separate paragraphs with a blank line." error={errors.description}>
        <textarea id="description" name="description" defaultValue={event?.description} rows={6} className={adminInput} />
      </Field>

      {/* Image */}
      <fieldset className="rounded border border-ivory/10 p-5">
        <legend className="px-1 font-sans text-xs font-semibold text-ivory">Event image</legend>
        <div className="flex flex-col gap-4">
          <Field label="Image" htmlFor="imageUrl" hint="Choose an uploaded image or upload a new one below.">
            <select
              id="imageUrl"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className={adminInput}
            >
              <option value="">— no image —</option>
              {imageFiles.map((f) => (
                <option key={f.url} value={f.url}>{f.name}</option>
              ))}
            </select>
            <input type="hidden" name="imageUrl" value={imageUrl} />
          </Field>

          {imageUrl && (
            <div className="flex flex-col gap-3">
              <div className="relative h-44 w-full overflow-hidden rounded border border-ivory/10 bg-ivory/5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Event image preview"
                  className="h-full w-full object-cover"
                  style={{ objectPosition: imagePosition }}
                />
              </div>
              <div>
                <p className="mb-2 font-sans text-xs font-semibold text-ivory">Focal point</p>
                <div className="grid w-[6.5rem] grid-cols-3 gap-0.5">
                  {FOCAL_POINTS.map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setImagePosition(value)}
                      title={value}
                      className={`flex h-8 w-8 items-center justify-center rounded font-sans text-sm transition-colors ${
                        imagePosition === value
                          ? "bg-gold text-espresso"
                          : "bg-ivory/10 text-mist hover:bg-ivory/20"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <input type="hidden" name="imagePosition" value={imagePosition} />
              </div>
            </div>
          )}

          <Field label="Image alt text" htmlFor="imageAlt" hint="Describe the image for screen readers.">
            <input id="imageAlt" name="imageAlt" defaultValue={event?.imageAlt} maxLength={300} className={adminInput} />
          </Field>

          <div>
            <p className="mb-2 font-sans text-xs font-semibold text-ivory">Upload a new image</p>
            <FileUploader compact onUploaded={onUploaded} />
          </div>
        </div>
      </fieldset>

      {/* Stripe */}
      <fieldset className="rounded border border-ivory/10 p-5">
        <legend className="px-1 font-sans text-xs font-semibold text-ivory">Stripe event product</legend>
        <div className="flex flex-col gap-4">
          <Field
            label="Product"
            htmlFor="stripeProductPicker"
            hint={stripe.loading ? "Loading…" : stripe.products.length === 0 && !stripe.loading ? "No active Stripe products found. Check STRIPE_SECRET_KEY." : "Select the Stripe product for this event."}
            error={stripe.error ?? undefined}
          >
            <select
              id="stripeProductPicker"
              value={stripe.selectedProductId}
              onChange={(e) => onProductChange(e.target.value)}
              disabled={stripe.loading}
              className={adminInput}
            >
              <option value="">— no Stripe product —</option>
              {stripe.products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <input type="hidden" name="stripeProductId" value={stripe.selectedProductId} />
          </Field>

          {stripe.selectedProductId && (
            <Field
              label="Price"
              htmlFor="stripePricePicker"
              hint={stripe.selectedProductId && stripe.prices.length === 0 && !stripe.loading ? "No active prices for this product." : "The price shown to attendees at checkout."}
            >
              <select
                id="stripePricePicker"
                value={stripe.selectedPriceId}
                onChange={(e) => dispatchStripe({ type: "select_price", priceId: e.target.value })}
                disabled={stripe.loading || !stripe.selectedProductId}
                className={adminInput}
              >
                <option value="">— choose a price —</option>
                {stripe.prices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nickname ? `${p.nickname} — ` : ""}
                    {p.unit_amount !== null ? `$${(p.unit_amount / 100).toFixed(2)} ${p.currency.toUpperCase()}` : "variable"} ({p.id})
                  </option>
                ))}
              </select>
              <input type="hidden" name="stripePriceId" value={stripe.selectedPriceId} />
            </Field>
          )}

          <Field label="Registration button label" htmlFor="registrationLabel" hint='Defaults to "Register". Shown on the event card.'>
            <input id="registrationLabel" name="registrationLabel" defaultValue={event?.registrationLabel} placeholder="Register" maxLength={60} className={adminInput} />
          </Field>
        </div>
      </fieldset>

      <label className="flex items-start gap-2.5 font-sans text-sm text-ivory">
        <input type="checkbox" name="published" defaultChecked={event?.published ?? false} className="mt-0.5 size-4 accent-gold-light" />
        Published — visible on the Events page
      </label>

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={adminButton.primary}>
          {pending ? "Saving…" : event ? "Save changes" : "Add event"}
        </button>
        <Link href="/admin/events" className={adminButton.secondary}>Cancel</Link>
      </div>
    </form>
  );
}

function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block font-sans text-xs font-semibold text-ivory">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 font-sans text-xs text-mist">{hint}</p>}
      {error && <p className="mt-1 font-sans text-xs text-red-300" role="alert">{error}</p>}
    </div>
  );
}
