"use client";

export function CopyUrlButton({ id }: { id: string }) {
  const url = `${process.env.NEXT_PUBLIC_SITE_URL || ""}/events/${id}`;
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(url)}
      title={`Copy public URL: ${url}`}
      className="font-sans text-xs text-mist hover:text-ivory underline-offset-4 hover:underline"
    >
      Copy URL
    </button>
  );
}
