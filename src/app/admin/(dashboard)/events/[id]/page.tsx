import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { readEvents } from "@/lib/event-store";
import { listFiles } from "@/lib/media-store";
import { AdminPageHeader } from "../../../_components/admin-ui";
import { EventForm } from "../event-form";

export const metadata: Metadata = { title: "Edit event" };
export const instant = false;

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [events, files] = await Promise.all([readEvents(), listFiles()]);
  const event = events.find((e) => e.id === id);
  if (!event) notFound();

  return (
    <>
      <AdminPageHeader title="Edit event" description={event.title} />
      <EventForm event={event} files={files} />
    </>
  );
}
