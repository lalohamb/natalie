import "server-only";

const BASE = "https://connect.mailerlite.com/api";

function headers() {
  const key = process.env.MAILERLITE_API_KEY;
  if (!key) throw new Error("MAILERLITE_API_KEY is not set");
  return { "Content-Type": "application/json", Authorization: `Bearer ${key}` };
}

export type MLSubscriber = {
  id: string;
  email: string;
  status: string;
  subscribed_at: string | null;
  fields: Record<string, string | null>;
};

export type MLGroup = {
  id: string;
  name: string;
  active_count: number;
  unsubscribed_count: number;
  unconfirmed_count: number;
  bounced_count: number;
  junk_count: number;
  total: number;
};

export type MLStats = {
  total: number;
  active: number;
  unsubscribed: number;
  unconfirmed: number;
  bounced: number;
  junk: number;
};

export async function getStats(): Promise<MLStats> {
  const statuses = ["active", "unsubscribed", "unconfirmed", "bounced", "junk"] as const;
  const [totalRes, ...statusRes] = await Promise.all([
    fetch(`${BASE}/subscribers?limit=0`, { headers: headers(), cache: "no-store" }),
    ...statuses.map((s) => fetch(`${BASE}/subscribers?limit=0&filter[status]=${s}`, { headers: headers(), cache: "no-store" })),
  ]);
  if (!totalRes.ok) throw new Error(`MailerLite /subscribers error ${totalRes.status}`);
  const totalJson = (await totalRes.json()) as { total?: number };
  const counts = await Promise.all(statusRes.map((r) => r.json() as Promise<{ total?: number }>));
  return {
    total: totalJson.total ?? 0,
    active: counts[0].total ?? 0,
    unsubscribed: counts[1].total ?? 0,
    unconfirmed: counts[2].total ?? 0,
    bounced: counts[3].total ?? 0,
    junk: counts[4].total ?? 0,
  };
}

export async function listGroups(): Promise<MLGroup[]> {
  const res = await fetch(`${BASE}/groups?limit=100`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`MailerLite /groups error ${res.status}`);
  const json = (await res.json()) as { data: MLGroup[] };
  return json.data;
}

export async function listSubscribers(
  cursor?: string,
  limit = 25,
  status?: string,
  search?: string,
  groupId?: string,
): Promise<{ data: MLSubscriber[]; nextCursor: string | null; prevCursor: string | null }> {
  const params = new URLSearchParams({ limit: String(limit), sort: "-subscribed_at" });
  if (cursor) params.set("cursor", cursor);
  if (status) params.set("filter[status]", status);
  if (search) params.set("filter[email]", search);
  const base = groupId ? `${BASE}/groups/${groupId}/subscribers` : `${BASE}/subscribers`;
  const res = await fetch(`${base}?${params}`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`MailerLite /subscribers error ${res.status}`);
  const json = (await res.json()) as { data: MLSubscriber[]; meta: { next_cursor: string | null; prev_cursor: string | null } };
  return { data: json.data, nextCursor: json.meta.next_cursor, prevCursor: json.meta.prev_cursor };
}

export async function deleteSubscriber(id: string): Promise<void> {
  const res = await fetch(`${BASE}/subscribers/${id}`, {
    method: "DELETE",
    headers: headers(),
  });
  if (!res.ok && res.status !== 404) throw new Error(`MailerLite DELETE /subscribers/${id} error ${res.status}`);
}

export async function addSubscriberToGroup(subscriberId: string, groupId: string): Promise<void> {
  const res = await fetch(`${BASE}/subscribers/${subscriberId}/groups/${groupId}`, {
    method: "POST",
    headers: headers(),
  });
  if (!res.ok) throw new Error(`MailerLite add-to-group error ${res.status}`);
}

/** Fetches all active subscribers for CSV export (up to 1000). */
export async function listAllActiveSubscribers(): Promise<MLSubscriber[]> {
  const all: MLSubscriber[] = [];
  let cursor: string | null = null;
  while (all.length < 1000) {
    const params = new URLSearchParams({ limit: "100", "filter[status]": "active", sort: "-subscribed_at" });
    if (cursor) params.set("cursor", cursor);
    const res = await fetch(`${BASE}/subscribers?${params}`, {
      headers: headers(),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`MailerLite /subscribers error ${res.status}`);
    const json = (await res.json()) as { data: MLSubscriber[]; meta: { next_cursor: string | null } };
    all.push(...json.data);
    if (!json.meta.next_cursor) break;
    cursor = json.meta.next_cursor;
  }
  return all;
}
