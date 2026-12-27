// Pure presentation logic: no rules are re-implemented here.
import type { LookedUpRow } from "../src/lookup";

export type StatusFilter = "all" | LookedUpRow["status"];
export type LookupFilter = "all" | "found" | "not-found" | "unavailable";
export type SortKey = "line" | "identifier" | "status" | "name" | "year";
export interface Query { search: string; status: StatusFilter; lookup: LookupFilter; sort: SortKey; descending: boolean }

export const DEFAULT_QUERY: Query = { search: "", status: "all", lookup: "all", sort: "line", descending: false };
export const STATUS_LABEL = { valid: "Valid", check: "Check", invalid: "Invalid", "not-processed": "Not processed" };
const STATUS_ORDER = { invalid: 0, check: 1, "not-processed": 2, valid: 3 };

const yearOf = (r: LookedUpRow) => r.details?.year ?? Number(r.record?.incorporationDate?.slice(0, 4) ?? 0);

export function selectRows(rows: LookedUpRow[], q: Query): LookedUpRow[] {
  const needle = q.search.trim().toLowerCase();
  const value = (r: LookedUpRow): string | number =>
    q.sort === "identifier" ? r.normalized : q.sort === "status" ? STATUS_ORDER[r.status]
      : q.sort === "name" ? (r.record?.name ?? "") : q.sort === "year" ? yearOf(r) : r.line;
  const sorted = rows
    .filter((r) => (q.status === "all" || r.status === q.status)
      && (q.lookup === "all" || r.lookup === q.lookup)
      && (!needle || `${r.input} ${r.normalized} ${r.record?.name ?? ""}`.toLowerCase().includes(needle)))
    .sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      // Rows without a value stay last in both directions.
      if ((x === "" || x === 0) !== (y === "" || y === 0)) return x === "" || x === 0 ? 1 : -1;
      const order = typeof x === "number" ? x - (y as number) : x.localeCompare(y as string);
      return (q.descending ? -order : order) || a.line - b.line;
    });
  return sorted;
}

export function reasonFor(r: LookedUpRow): string {
  const messages = [...r.errors, ...r.warnings];
  return messages.length ? messages.join(" ") : `Matches the ${r.kind} format.`;
}

export function fromId(r: LookedUpRow) {
  const d = r.details;
  if (!d) return null;
  if (r.kind === "CIN") {
    return {
      type: d.companyType ?? `Unknown (${r.normalized.slice(12, 15)})`,
      state: d.state ?? `Unknown (${d.rocCode})`,
      year: String(d.year).padStart(4, "0"),
      listing: d.listed === "listed" ? "Listed" : "Unlisted",
    };
  }
  return {
    type: d.classification,
    state: "Not in ID",
    year: "Not in ID",
    listing: r.kind === "LLPIN" ? "Not applicable" : "Not in ID",
  };
}

/** Replaces one line of the checked input, only when the person asks. */
export function applySuggestion(text: string, line: number, suggestion: string): string {
  const lines = text.split(/\r\n|\r|\n/);
  lines[line - 1] = suggestion;
  return lines.join("\n");
}
