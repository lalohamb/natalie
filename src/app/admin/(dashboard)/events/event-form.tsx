"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useReducer, useRef, useState } from "react";
import type { AdminEvent } from "@/lib/event-store";
import type { MediaFile } from "@/lib/media-store";
import type { StripePrice, StripeProduct } from "@/lib/stripe";
import { saveEvent, getStripeProductsForPicker, type FormState } from "../../actions";
import { adminButton, adminInput } from "../../_components/admin-ui";
import { AdminMiniCalendar } from "./admin-mini-calendar";
import { EmojiPicker } from "./emoji-picker";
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

  // Live preview state — mirrors the form fields
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [eventDate, setEventDate] = useState(event?.eventDate ?? "");
  const [registrationLabel, setRegistrationLabel] = useState(event?.registrationLabel ?? "");
  const [imageUrl, setImageUrl] = useState(event?.imageUrl ?? "");
  const [imagePosition, setImagePosition] = useState(event?.imagePosition ?? "center");
  const [imageFit, setImageFit] = useState<"cover" | "contain">(event?.imageFit ?? "cover");
  const [color, setColor] = useState(event?.color ?? "");
  const [showPreview, setShowPreview] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  // priceCents comes from Stripe — track the selected price's amount for preview
  const [previewPrice, setPreviewPrice] = useState<number | undefined>(event?.priceCents);

  const [stripe, dispatchStripe] = useReducer(stripeReducer, {
    products: [],
    prices: [],
    selectedProductId: event?.stripeProductId ?? "",
    selectedPriceId: event?.stripePriceId ?? "",
    loading: false,
    error: null,
  });

  useEffect(() => {
    dispatchStripe({ type: "loading" });
    getStripeProductsForPicker(event?.stripeProductId || undefined)
      .then(({ products, prices }) => dispatchStripe({ type: "products_loaded", products, prices }))
      .catch((err: unknown) => dispatchStripe({ type: "error", message: String(err instanceof Error ? err.message : err) }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep previewPrice in sync when a price is selected
  useEffect(() => {
    if (!stripe.selectedPriceId) { setPreviewPrice(undefined); return; }
    const p = stripe.prices.find((p) => p.id === stripe.selectedPriceId);
    setPreviewPrice(p?.unit_amount ?? undefined);
  }, [stripe.selectedPriceId, stripe.prices]);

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

  const formattedDate = eventDate
    ? new Date(`${eventDate}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })
    : null;

  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:gap-10">
      {/* ── Form ── */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const formData = new FormData(e.currentTarget);
          startTransition(() => action(formData));
        }}
        className="flex flex-col gap-6 w-full max-w-2xl"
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
          <input
            ref={titleRef}
            id="title" name="title" defaultValue={event?.title} required maxLength={160}
            className={adminInput}
            onChange={(e) => setTitle(e.target.value)}
          />
          <EmojiPicker
            onPick={(emoji) => {
              const input = titleRef.current;
              if (!input) return;
              const start = input.selectionStart ?? input.value.length;
              const end = input.selectionEnd ?? input.value.length;
              const next = input.value.slice(0, start) + emoji + input.value.slice(end);
              input.value = next;
              setTitle(next);
              input.focus();
              input.setSelectionRange(start + emoji.length, start + emoji.length);
            }}
          />
        </Field>

        <Field label="Event date" htmlFor="eventDate" hint="Event is automatically hidden after this date. Leave blank to show indefinitely.">
          <input
            id="eventDate" name="eventDate" type="date" defaultValue={event?.eventDate ?? ""}
            className={`${adminInput} max-w-xs`}
            onChange={(e) => setEventDate(e.target.value)}
          />
          <div className="mt-3 max-w-xs">
            <p className="mb-2 font-sans text-[0.625rem] font-semibold tracking-[0.1em] text-mist uppercase">iCal schedule — pick a date</p>
            <AdminMiniCalendar
              selectedDate={eventDate}
              onSelect={(date) => {
                setEventDate(date);
                const input = document.getElementById("eventDate") as HTMLInputElement | null;
                if (input) input.value = date;
              }}
            />
          </div>
        </Field>

        <Field label="Description" htmlFor="description" hint="Full description. Separate paragraphs with a blank line." error={errors.description}>
          <textarea
            ref={descriptionRef}
            id="description" name="description" defaultValue={event?.description} rows={6}
            className={adminInput}
            onChange={(e) => setDescription(e.target.value)}
          />
          <EmojiPicker
            onPick={(emoji) => {
              const ta = descriptionRef.current;
              if (!ta) return;
              const start = ta.selectionStart ?? ta.value.length;
              const end = ta.selectionEnd ?? ta.value.length;
              const next = ta.value.slice(0, start) + emoji + ta.value.slice(end);
              ta.value = next;
              setDescription(next);
              ta.focus();
              ta.setSelectionRange(start + emoji.length, start + emoji.length);
            }}
          />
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
                    className="h-full w-full"
                    style={{ objectFit: imageFit, objectPosition: imagePosition }}
                  />
                </div>
                <div className="flex flex-wrap gap-4">
                  <div>
                    <p className="mb-2 font-sans text-xs font-semibold text-ivory">Image fit</p>
                    <select
                      value={imageFit}
                      onChange={(e) => setImageFit(e.target.value as "cover" | "contain")}
                      className={adminInput}
                    >
                      <option value="cover">Cover — fill, crop edges</option>
                      <option value="contain">Contain — show full image</option>
                    </select>
                    <input type="hidden" name="imageFit" value={imageFit} />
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
              <input
                id="registrationLabel" name="registrationLabel" defaultValue={event?.registrationLabel}
                placeholder="Register" maxLength={60} className={adminInput}
                onChange={(e) => setRegistrationLabel(e.target.value)}
              />
            </Field>
          </div>
        </fieldset>

        <fieldset className="rounded border border-ivory/10 p-5">
          <legend className="px-1 font-sans text-xs font-semibold text-ivory">Card accent color</legend>
          <p className="mb-3 font-sans text-xs text-mist">Shown as a top border on the event card. Leave unset for the default gold.</p>
          <div className="flex flex-wrap gap-2">
            {[
              { value: "",        label: "Default", bg: "bg-gold" },
              { value: "#dc2626", label: "Red",     bg: "bg-[#dc2626]" },
              { value: "#ea580c", label: "Orange",  bg: "bg-[#ea580c]" },
              { value: "#ca8a04", label: "Yellow",  bg: "bg-[#ca8a04]" },
              { value: "#16a34a", label: "Green",   bg: "bg-[#16a34a]" },
              { value: "#2563eb", label: "Blue",    bg: "bg-[#2563eb]" },
              { value: "#7c3aed", label: "Purple",  bg: "bg-[#7c3aed]" },
              { value: "#db2777", label: "Pink",    bg: "bg-[#db2777]" },
              { value: "#0f766e", label: "Teal",    bg: "bg-[#0f766e]" },
            ].map(({ value, label, bg }) => (
              <button
                key={label}
                type="button"
                title={label}
                onClick={() => setColor(value)}
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${
                  color === value ? "ring-2 ring-offset-2 ring-offset-espresso ring-ivory scale-110" : "opacity-70 hover:opacity-100"
                } ${bg}`}
              />
            ))}
          </div>
          <input type="hidden" name="color" value={color} />
        </fieldset>

        <label className="flex items-start gap-2.5 font-sans text-sm text-ivory">
          <input type="checkbox" name="published" defaultChecked={event?.published ?? false} className="mt-0.5 size-4 accent-gold-light" />
          Published — visible on the Events page
        </label>

        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={pending} className={adminButton.primary}>
            {pending ? "Saving…" : event ? "Save changes" : "Add event"}
          </button>
          <button type="button" onClick={() => setShowPreview((v) => !v)} className={adminButton.secondary}>
            {showPreview ? "Hide preview" : "Show preview"}
          </button>
          <Link href="/admin/events" className={adminButton.secondary}>Cancel</Link>
        </div>
      </form>

      {/* ── Live preview ── */}
      {showPreview && (
        <div className="w-full xl:sticky xl:top-24 xl:max-w-lg">
          <p className="mb-3 font-sans text-xs font-semibold tracking-[0.12em] text-gold-light uppercase">Page preview</p>
          <div className="overflow-hidden rounded border border-ivory/10 bg-[#f5f0eb] text-espresso">
            {/* Hero */}
            {imageUrl ? (
              <div className="w-full bg-linen flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt=""
                  className="max-w-2xl w-full h-auto block"
                />
              </div>
            ) : (
              <div className="h-24 w-full bg-linen/60 border-b border-sand" />
            )}

            {/* Content */}
            <div className="flex flex-col gap-4 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h2 className="font-display text-xl font-medium text-balance leading-snug">
                  {title || <span className="italic text-stone/50">Event title</span>}
                </h2>
                {previewPrice !== undefined && (
                  <p className="font-display text-lg font-medium text-ember shrink-0">
                    ${(previewPrice / 100).toFixed(2)}
                  </p>
                )}
              </div>

              {formattedDate && (
                <p className="font-sans text-xs font-semibold text-[#8a6f3e]">{formattedDate}</p>
              )}

              {description ? (
                <div className="flex flex-col gap-2 text-sm text-stone">
                  {description.split(/\n\s*\n/).map((p, i) => (
                    <p key={i}>{p.trim()}</p>
                  ))}
                </div>
              ) : (
                <p className="text-sm italic text-stone/40">Description will appear here…</p>
              )}

              {stripe.selectedPriceId && (
                <div className="mt-2">
                  <div className="inline-flex min-h-10 items-center justify-center rounded-sm bg-ember px-6 font-sans text-xs font-semibold tracking-[0.06em] text-ivory uppercase">
                    {registrationLabel || "Register"}
                    {previewPrice !== undefined && ` — $${(previewPrice / 100).toFixed(2)}`}
                  </div>
                </div>
              )}
            </div>
          </div>
          <p className="mt-2 font-sans text-xs text-mist">Preview updates as you type. Save to publish.</p>
        </div>
      )}
    </div>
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
