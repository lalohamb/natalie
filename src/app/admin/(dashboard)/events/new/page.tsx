import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";
import { listFiles } from "@/lib/media-store";
import { AdminPageHeader } from "../../../_components/admin-ui";
import { EventForm } from "../event-form";

export const metadata: Metadata = { title: "Add event" };
export const instant = false;

export default async function NewEventPage() {
  await requireAdmin();
  const files = await listFiles();
  return (
    <>
      <AdminPageHeader title="Add event" />
      <EventForm files={files} />
    </>
  );
}
