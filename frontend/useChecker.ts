import { useRef, useState } from "react";
import { checkBatch, type Row } from "../src/batch";
import { lookupRows, type LookedUpRow, type Snapshot } from "../src/lookup";

export interface Run {
  text: string;
  rows: LookedUpRow[];
  leftOut: number;
  unique: number;
  loading: boolean;
  snapshot: Snapshot | null;
}

const plain = (rows: Row[]): LookedUpRow[] => rows.map((r) => ({ ...r, lookup: null, record: null, notes: [] }));

export function useChecker() {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState("");
  const latest = useRef(0);

  async function lookup(base: Run) {
    const id = ++latest.current;
    setRun({ ...base, loading: true });
    const result = await lookupRows(base.rows);
    // A newer check or Clear makes this reply stale.
    if (id === latest.current) setRun({ ...base, rows: result.rows, snapshot: result.snapshot, loading: false });
  }

  function check(text: string): boolean {
    const batch = checkBatch(text);
    const problem = batch.rejected ?? (batch.rows.length ? "" : "Enter at least one identifier, or load the sample.");
    setError(problem);
    if (problem) return false;
    void lookup({ text, rows: plain(batch.rows), leftOut: batch.leftOut, unique: batch.uniqueCount, loading: true, snapshot: null });
    return true;
  }

  return {
    run, error, check,
    retry: () => run && void lookup(run),
    clear: () => { latest.current++; setRun(null); setError(""); },
  };
}
