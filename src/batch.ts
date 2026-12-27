import { trimEdges, validateId, type Status, type Validation } from "./validate.js";

/** Resource limits, not format rules (specification section 9). */
export const LIMITS = { paste: 1_000_000, lines: 10_000, line: 200 };

export interface Row extends Omit<Validation, "status"> {
  line: number;
  input: string;
  status: Status | "not-processed";
  duplicateOf?: number;
}

export interface Batch {
  rows: Row[];
  uniqueCount: number;
  leftOut: number;
  rejected?: string;
}

export function checkBatch(text: string, now: Date = new Date()): Batch {
  if (text.length > LIMITS.paste) {
    return { rows: [], uniqueCount: 0, leftOut: 0, rejected: "Paste is too large. Send a smaller batch." };
  }
  const rows: Row[] = [];
  const firstSeen = new Map<string, number>();
  let leftOut = 0;

  text.split(/\r\n|\r|\n/).forEach((input, index) => {
    const value = trimEdges(input);
    if (!value) return;
    if (rows.length === LIMITS.lines) {
      leftOut++;
      return;
    }
    const line = index + 1;
    if (value.length > LIMITS.line) {
      rows.push({
        line, input: `${value.slice(0, 50)}…`, status: "not-processed", kind: "unknown",
        normalized: "", errors: ["Line is too long to process."], warnings: [], details: null,
      });
      return;
    }
    const result = validateId(value, now);
    const duplicateOf = firstSeen.get(result.normalized);
    if (duplicateOf === undefined) firstSeen.set(result.normalized, line);
    rows.push({ ...result, line, input, duplicateOf });
  });

  return { rows, uniqueCount: firstSeen.size, leftOut };
}
