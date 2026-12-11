import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { getStats, listGroups, listSubscribers } from "@/lib/mailerlite";
import { AdminPageHeader, StatusPill } from "../../_components/admin-ui";
import {
  GuidancePanel,
  SubscriberFilters,
  DeleteSubscriberButton,
  AddToGroupButton,
} from "./newsletter-controls";

export const metadata: Metadata = { title: "Newsletter" };
export const instant = false;

const STATUS_TONE: Record<string, "green" | "amber" | "muted"> = {
  active: "green",
  unsubscribed: "muted",
  unconfirmed: "amber",
  bounced: "muted",
  junk: "muted",
};

export default async function AdminNewsletterPage({ searchParams }: PageProps<"/admin/newsletter">) {
  await requireAdmin();

  const params = await searchParams;
  const cursor = typeof params.cursor === "string" ? params.cursor : undefined;
  const prevCursor = typeof params.prev === "string" ? params.prev : undefined;
  const statusFilter = typeof params.status === "string" ? params.status : "";
  const searchFilter = typeof params.search === "string" ? params.search : "";
  const groupFilter = typeof params.group === "string" ? params.group : "";

  const configured = !!process.env.MAILERLITE_API_KEY;
  if (!configured) {
    return (
      <>
        <AdminPageHeader title="Newsletter" description="MailerLite subscriber management." />
        <p className="rounded border border-amber-700/40 bg-amber-900/20 px-4 py-3 font-sans text-sm text-amber-300">
          <code className="font-mono">MAILERLITE_API_KEY</code> is not set. Add it to your environment and restart the server.
        </p>
      </>
    );
  }

  let error: string | null = null;
  let stats = { total: 0, active: 0, unsubscribed: 0, unconfirmed: 0, bounced: 0, junk: 0 };
  let groups: Awaited<ReturnType<typeof listGroups>> = [];
  let subscribers: Awaited<ReturnType<typeof listSubscribers>> = { data: [], nextCursor: null, prevCursor: null };

  try {
    [stats, groups, subscribers] = await Promise.all([
      getStats(),
      listGroups(),
      listSubscribers(cursor, 25, statusFilter || undefined, searchFilter || undefined, groupFilter || undefined),
    ]);
  } catch (err) {
    error = err instanceof Error ? err.message : "Unknown error";
  }

  const groupId = process.env.MAILERLITE_GROUP_ID?.trim();
  const activeGroup = groups.find((g) => g.id === groupId);

  return (
    <>
      <AdminPageHeader
        title="Newsletter"
        description="MailerLite subscriber management."
        actions={
          <div className="flex gap-2">
            <a
              href="/api/admin/newsletter"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-sm border border-ivory/25 px-4 font-sans text-xs font-semibold tracking-[0.06em] text-ivory uppercase transition-colors hover:bg-ivory/10"
            >
              Export CSV ↓
            </a>
            <a
              href="https://dashboard.mailerlite.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-sm border border-ivory/25 px-4 font-sans text-xs font-semibold tracking-[0.06em] text-ivory uppercase transition-colors hover:bg-ivory/10"
            >
              Open MailerLite ↗
            </a>
          </div>
        }
      />

      {error && (
        <p role="alert" className="mb-6 rounded border border-red-800/50 bg-red-950/40 px-4 py-3 font-sans text-sm text-red-300">
          MailerLite API error: {error}
        </p>
      )}

      {/* Guidance panel — collapses state saved in localStorage */}
      <GuidancePanel>
        <div className="px-5 py-4 flex flex-col gap-4 font-sans text-sm text-mist">
          <div>
            <p className="font-semibold text-ivory mb-1">What this page does</p>
            <ul className="list-disc list-outside pl-4 space-y-1">
              <li>Shows all subscribers and their status (active, unconfirmed, unsubscribed)</li>
              <li>Filter by status or search by email</li>
              <li>Assign existing subscribers to the active group with the <strong className="text-ivory">+</strong> button</li>
              <li>Resend confirmation email to unconfirmed subscribers with the envelope button</li>
              <li>Delete individual subscribers</li>
              <li>Export active subscribers to CSV</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-ivory mb-1">What you do in MailerLite</p>
            <ul className="list-disc list-outside pl-4 space-y-1">
              <li><strong className="text-ivory">Send campaigns</strong> — go to Campaigns → Create campaign. The free plan allows up to 12,000 emails/month to 1,000 subscribers.</li>
              <li><strong className="text-ivory">Set up double opt-in</strong> — go to Settings → Double opt-in to require subscribers to confirm their email. Recommended to keep your list clean.</li>
              <li><strong className="text-ivory">Create a group</strong> — go to Subscribers → Groups → Add group. Copy the group ID into <code className="font-mono text-gold-light">MAILERLITE_GROUP_ID</code> so new sign-ups are added to it automatically.</li>
              <li><strong className="text-ivory">Design a welcome email</strong> — go to Automations → Create automation → trigger: &quot;Subscriber joins a group&quot;. Send a welcome email automatically when someone signs up.</li>
              <li><strong className="text-ivory">Unsubscribe handling</strong> — MailerLite handles this automatically. Unsubscribed contacts stay in your list but are never emailed.</li>
              <li>Ready to go further? Browse the MailerLite <a href="https://www.mailerlite.com/automation-examples" target="_blank" rel="noopener noreferrer" className="text-gold-light underline underline-offset-4 hover:text-ivory">automation examples</a>.</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-ivory mb-1">Current configuration</p>
            <ul className="list-disc list-outside pl-4 space-y-1">
              <li>API key: <span className="text-green-400">✓ configured</span></li>
              <li>
                Group ID:{" "}
                {groupId
                  ? <><span className="text-green-400">✓</span> <code className="font-mono text-gold-light">{groupId}</code>{activeGroup ? ` — "${activeGroup.name}" (${activeGroup.active_count} active)` : " — new sign-ups are added to this group"}</>
                  : <span className="text-amber-400">○ not set — new sign-ups are added to the account but no group. Set <code className="font-mono">MAILERLITE_GROUP_ID</code> to fix this.</span>
                }
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-ivory mb-1">Free plan limits</p>
            <ul className="list-disc list-outside pl-4 space-y-1">
              <li>Up to 1,000 subscribers and 12,000 emails/month</li>
              <li>Campaigns, automations, and landing pages included</li>
              <li>MailerLite branding in emails on the free plan</li>
              <li>Upgrade at <a href="https://www.mailerlite.com/pricing" target="_blank" rel="noopener noreferrer" className="text-gold-light underline underline-offset-4 hover:text-ivory">mailerlite.com/pricing</a></li>
            </ul>
          </div>
        </div>
      </GuidancePanel>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(["total", "active", "unsubscribed", "unconfirmed", "bounced", "junk"] as const).map((key) => (
          <div key={key} className="flex flex-col rounded border border-ivory/10 bg-ivory/5 p-4">
            <span className="font-sans text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-mist">{key}</span>
            <span className="mt-1 font-display text-2xl font-medium text-ivory">{stats[key].toLocaleString()}</span>
          </div>
        ))}
      </div>

      {/* Groups */}
      {groups.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-sans text-sm font-semibold text-ivory">Groups</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => {
              const isActive = groupFilter === g.id;
              return (
                <Link
                  key={g.id}
                  href={isActive ? "/admin/newsletter" : `/admin/newsletter?group=${g.id}`}
                  className={`flex items-start justify-between rounded border px-4 py-3 transition-colors hover:bg-ivory/10 ${
                    isActive ? "border-gold-light/50 bg-gold/10" : "border-ivory/10 bg-ivory/5"
                  }`}
                >
                  <div>
                    <span className="font-sans text-sm text-ivory">{g.name}</span>
                    {groupId === g.id && (
                      <span className="ml-2 font-sans text-[0.6rem] text-gold-light uppercase tracking-wide">active sign-up</span>
                    )}
                    <p className="font-mono text-[0.65rem] text-mist mt-0.5">{g.id}</p>
                    <div className="mt-1 flex gap-3 font-sans text-[0.65rem] text-mist">
                      {g.unconfirmed_count > 0 && <span>{g.unconfirmed_count} unconfirmed</span>}
                      {g.unsubscribed_count > 0 && <span>{g.unsubscribed_count} unsubscribed</span>}
                      {g.bounced_count > 0 && <span>{g.bounced_count} bounced</span>}
                    </div>
                  </div>
                  <span className="font-sans text-sm font-semibold text-gold-light shrink-0">{g.active_count.toLocaleString()} active</span>
                </Link>
              );
            })}
          </div>
          {groupFilter && (
            <p className="mt-2 font-sans text-xs text-mist">
              Showing subscribers in <span className="text-ivory">{groups.find(g => g.id === groupFilter)?.name}</span> —{" "}
              <Link href="/admin/newsletter" className="text-gold-light underline underline-offset-4 hover:text-ivory">view all</Link>
            </p>
          )}
        </section>
      )}

      {/* Subscribers table */}
      <section className="mt-8">
        <h2 className="mb-3 font-sans text-sm font-semibold text-ivory">
          Subscribers
        </h2>

        <SubscriberFilters status={statusFilter} search={searchFilter} />

        {subscribers.data.length === 0 ? (
          <p className="font-sans text-sm text-mist">No subscribers found.</p>
        ) : (
          <div className="overflow-x-auto rounded border border-ivory/10">
            <table className="w-full font-sans text-sm">
              <thead>
                <tr className="border-b border-ivory/10 text-left">
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-mist">Email</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-mist">Name</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-mist">Status</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-mist">Subscribed</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-mist sr-only">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory/10">
                {subscribers.data.map((sub) => {
                  const name = [sub.fields?.name, sub.fields?.last_name].filter(Boolean).join(" ") || null;
                  return (
                    <tr key={sub.id} className="hover:bg-ivory/5">
                      <td className="px-4 py-3 text-ivory">{sub.email}</td>
                      <td className="px-4 py-3 text-mist">{name ?? <span className="text-mist/40">—</span>}</td>
                      <td className="px-4 py-3">
                        <StatusPill tone={STATUS_TONE[sub.status] ?? "muted"}>{sub.status}</StatusPill>
                      </td>
                      <td className="px-4 py-3 text-mist tabular-nums">
                        {sub.subscribed_at
                          ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(sub.subscribed_at))
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {groupId && sub.status === "active" && (
                            <AddToGroupButton id={sub.id} email={sub.email} inGroup={false} />
                          )}
                          <DeleteSubscriberButton id={sub.id} email={sub.email} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {(subscribers.nextCursor || subscribers.prevCursor) && (
          <div className="mt-4 flex items-center gap-3">
            {subscribers.prevCursor && (
              <Link
                href={`/admin/newsletter?prev=${subscribers.prevCursor}${statusFilter ? `&status=${statusFilter}` : ""}${searchFilter ? `&search=${searchFilter}` : ""}${groupFilter ? `&group=${groupFilter}` : ""}`}
                className="font-sans text-xs font-semibold text-gold-light underline underline-offset-4 hover:text-ivory"
              >
                ← Previous
              </Link>
            )}
            {subscribers.nextCursor && (
              <Link
                href={`/admin/newsletter?cursor=${subscribers.nextCursor}${statusFilter ? `&status=${statusFilter}` : ""}${searchFilter ? `&search=${searchFilter}` : ""}${groupFilter ? `&group=${groupFilter}` : ""}`}
                className="font-sans text-xs font-semibold text-gold-light underline underline-offset-4 hover:text-ivory"
              >
                Next →
              </Link>
            )}
          </div>
        )}
      </section>
    </>
  );
}
