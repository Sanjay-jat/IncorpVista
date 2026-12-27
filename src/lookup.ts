import type { Row } from "./batch.js";
import type { DatasetRecord } from "./shard.js";

export type Lookup = "found" | "not-found" | "unavailable" | null;
export type LookedUpRow = Row & { lookup: Lookup; record: DatasetRecord | null; notes: string[] };
export interface Snapshot { latestRegistration: string; downloadDate: string | null }

const BATCH = 2_000;

/** Source values that are not valid CINs. Listed exactly; never corrected. */
export const KNOWN_MALFORMED: readonly string[] = [
  "U2001DDL1995PTC067683", "U3410DDL2001PTC110644", "U3691.DL1986PTC025643",
];

const isPlaceholderYear = (row: Row) =>
  row.kind === "CIN" && row.errors.length === 1 && row.errors[0] === "Year 9999 is in the future.";

/** The exact ID to look up, or null. */
export function lookupKey(row: Row): string | null {
  if (row.status === "valid" || row.status === "check") return row.normalized;
  if (row.status === "invalid" && (isPlaceholderYear(row) || KNOWN_MALFORMED.includes(row.normalized))) {
    return row.normalized;
  }
  return null;
}

function notesFor(row: Row, lookup: Lookup, record: DatasetRecord | null): string[] {
  if (lookup === "not-found") {
    return ["Not in this dataset snapshot. This does not affect the format result. Verify the entered identifier directly through the MCA portal."];
  }
  if (!record) return [];
  const notes: string[] = [];
  if (row.status === "invalid") {
    notes.push("Found in the dataset snapshot, but this is not a valid identifier format. Nothing was corrected.");
    if (isPlaceholderYear(row)) notes.push("The CIN carries the placeholder year 9999.");
  }
  if (record.placeholderDate) notes.push("The incorporation date in the source is a placeholder.");
  const year = row.details?.year;
  if (year && record.incorporationDate && Number(record.incorporationDate.slice(0, 4)) !== year) {
    notes.push("The year in the ID differs from the year in the dataset.");
  }
  const listed = row.details?.listed;
  if ((listed === "listed" || listed === "unlisted") && record.listing && record.listing.toLowerCase() !== listed) {
    notes.push("The listing indicator in the ID differs from the dataset.");
  }
  return notes;
}

function merge(row: Row, lookup: Lookup, record: DatasetRecord | null = null): LookedUpRow {
  return { ...row, lookup, record, notes: notesFor(row, lookup, record) };
}

export function annotateLookup(rows: Row[], has: (id: string) => boolean): LookedUpRow[] {
  return rows.map((row) => {
    const key = lookupKey(row);
    return merge(row, key === null ? null : has(key) ? "found" : "not-found");
  });
}

export interface LookupOptions {
  fetch?: (url: string, init?: RequestInit) => Promise<Response>;
  url?: string;
  timeoutMs?: number;
}

interface Reply { snapshot: Snapshot; records: Record<string, DatasetRecord> }

async function request(ids: string[], options: LookupOptions): Promise<Reply | null> {
  const { fetch: send = fetch, url = "/api/lookup", timeoutMs = 15_000 } = options;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await send(url, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids }), signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.status >= 400 && response.status < 500) return null;
      if (!response.ok) continue;
      const body = (await response.json()) as Partial<Reply>;
      if (body.records && body.snapshot) return body as Reply;
    } catch {
      // Network failure, timeout or unreadable body: try once more.
    }
  }
  return null;
}

/** Never throws for lookup failures, and never changes a format result. */
export async function lookupRows(rows: Row[], options: LookupOptions = {}) {
  const ids = [...new Set(rows.map(lookupKey).filter((id): id is string => id !== null))];
  const found = new Map<string, DatasetRecord>();
  const failed = new Set<string>();
  let snapshot: Snapshot | null = null;

  for (let start = 0; start < ids.length; start += BATCH) {
    const batch = ids.slice(start, start + BATCH);
    const reply = await request(batch, options);
    if (!reply) {
      batch.forEach((id) => failed.add(id));
      continue;
    }
    snapshot = reply.snapshot;
    for (const id of batch) if (Object.hasOwn(reply.records, id)) found.set(id, reply.records[id]!);
  }

  return {
    snapshot,
    rows: rows.map((row) => {
      const key = lookupKey(row);
      if (key === null) return merge(row, null);
      if (failed.has(key)) return merge(row, "unavailable");
      const record = found.get(key);
      return record ? merge(row, "found", record) : merge(row, "not-found");
    }),
  };
}
