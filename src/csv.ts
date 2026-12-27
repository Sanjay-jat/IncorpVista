import type { Row } from "./batch.js";
import type { LookedUpRow } from "./lookup.js";

/** Neutralises spreadsheet formulas, then quotes the cell. */
export function escapeCsvCell(value: string): string {
  const safe = /^(\s*[=+\-@]|[\t\r])/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(rows: (Row | LookedUpRow)[], downloadDate: string | null = null): string {
  const header = ["Line", "Input", "Format status", "Type", "Company type (from ID)", "Listing (from ID)",
    "State (from ID)", "Year (from ID)", "Notes", "Suggestion", "Dataset lookup", "Name", "Status in snapshot",
    "Incorporation date (dataset)", "Class (dataset)", "Listing (dataset)", "State (dataset)", "Data download date"];
  const body = rows.map((r) => {
    const { lookup = null, record = null, notes = [] } = r as Partial<LookedUpRow>;
    return [
      String(r.line), r.input, r.status, r.kind, r.details?.companyType ?? "", r.details?.listed ?? "",
      r.details?.state ?? "", String(r.details?.year ?? ""), [...r.errors, ...r.warnings, ...notes].join(" "),
      r.suggestion ?? "", lookup ?? "", record?.name ?? "", record?.status ?? "", record?.incorporationDate ?? "",
      record?.companyClass ?? "", record?.listing ?? "", record?.state ?? "", downloadDate ?? "Unknown",
    ];
  });
  return [header, ...body].map((cells) => cells.map(escapeCsvCell).join(",")).join("\r\n");
}
