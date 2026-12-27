import { useState, type RefObject } from "react";
import { toCsv } from "../../src/csv";
import type { Run } from "../useChecker";
import { DEFAULT_QUERY, selectRows, STATUS_LABEL, type LookupFilter, type Query, type SortKey, type StatusFilter } from "../view";
import { ResultRow } from "./ResultRow";

interface Props {
  run: Run;
  pageSize: number;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onRetry(): void;
  onUseSuggestion(line: number, suggestion: string): void;
}

export function Results({ run, pageSize, headingRef, onRetry, onUseSuggestion }: Props) {
  const [query, setQuery] = useState<Query>(DEFAULT_QUERY);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  const update = (change: Partial<Query>) => { setQuery({ ...query, ...change }); setPage(0); };
  const rows = selectRows(run.rows, query);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages - 1);
  const count = (s: string) => run.rows.filter((r) => r.status === s).length;
  const unavailable = run.rows.filter((r) => r.lookup === "unavailable").length;
  const duplicates = run.rows.filter((r) => r.duplicateOf !== undefined).length;
  const summary = `${run.rows.length} checked: ${count("valid")} valid, ${count("check")} to check, ${count("invalid")} invalid. ${run.unique} unique ${run.unique === 1 ? "entry" : "entries"}; ${duplicates} ${duplicates === 1 ? "duplicate" : "duplicates"}.`;

  function exportCsv() {
    let url: string | undefined;
    try {
      url = URL.createObjectURL(new Blob(["\ufeff", toCsv(run.rows, run.snapshot?.downloadDate)], { type: "text/csv;charset=utf-8" }));
      const link = Object.assign(document.createElement("a"), { href: url, download: "incorpvista-results.csv" });
      link.click();
      setMessage("CSV downloaded.");
    } catch {
      setMessage("CSV download failed. Your results are still available to retry.");
    } finally {
      const downloadUrl = url;
      if (downloadUrl) window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
    }
  }

  return (
    <section className="results">
      <div className="results-head">
        <h2 ref={headingRef} tabIndex={-1}>Results</h2>
        <p role="status">{summary}{run.loading ? " Looking up records…" : ""} {message}</p>
        <button type="button" onClick={exportCsv} disabled={run.loading}>Export all to CSV</button>
      </div>

      {run.leftOut > 0 && <p className="banner">Only the first 10,000 lines were processed. {run.leftOut} were left out.</p>}
      {unavailable > 0 && (
        <div className="banner" role="alert">
          <span>Record lookup failed for {unavailable} {unavailable === 1 ? "row" : "rows"}. Format results are unaffected.</span>
          <button type="button" onClick={onRetry}>Retry lookup</button>
        </div>
      )}

      <div className="toolbar">
        <div className="chips" role="group" aria-label="Filter by format status">
          {(["all", "valid", "check", "invalid", "not-processed"] as StatusFilter[])
            .filter((s) => s !== "not-processed" || count(s))
            .map((s) => (
              <button type="button" key={s} aria-pressed={query.status === s} onClick={() => update({ status: s })}>
                {s === "all" ? `All ${run.rows.length}` : `${STATUS_LABEL[s]} ${count(s)}`}
              </button>
            ))}
        </div>
        <input type="search" aria-label="Search identifier or name" placeholder="Search identifier or name"
          value={query.search} onChange={(e) => update({ search: e.target.value })} />
        <select aria-label="Filter by dataset lookup" value={query.lookup} onChange={(e) => update({ lookup: e.target.value as LookupFilter })}>
          <option value="all">Any lookup result</option>
          <option value="found">Record found</option>
          <option value="not-found">Not found in dataset</option>
          <option value="unavailable">Lookup unavailable</option>
        </select>
        <select aria-label="Sort by" value={query.sort} onChange={(e) => update({ sort: e.target.value as SortKey })}>
          <option value="line">Sort: input order</option>
          <option value="identifier">Sort: identifier</option>
          <option value="status">Sort: problems first</option>
          <option value="name">Sort: name</option>
          <option value="year">Sort: year</option>
        </select>
        <button type="button" onClick={() => update({ descending: !query.descending })}>
          {query.descending ? "Descending" : "Ascending"}
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="card empty" aria-busy={run.loading}>
          <p>No rows match these filters.</p>
          <button type="button" onClick={() => update(DEFAULT_QUERY)}>Clear filters</button>
        </div>
      ) : (
        <div className="table-wrap" aria-busy={run.loading}>
          <table role="table">
            <thead role="rowgroup">
              <tr role="row" className="groups">
                <td colSpan={2} />
                <th role="columnheader" colSpan={4} scope="colgroup">From the ID</th>
                <th role="columnheader" colSpan={2} scope="colgroup">From dataset snapshot</th>
                <td />
              </tr>
              <tr role="row">
                {["Identifier", "Format", "Type", "State", "Year", "Listing", "Name", "Status", "Details"].map((h) => (
                  <th role="columnheader" scope="col" key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.slice(current * pageSize, (current + 1) * pageSize).map((row) => (
                <ResultRow key={row.line} row={row} loading={run.loading} open={open === row.line}
                  onToggle={() => setOpen(open === row.line ? null : row.line)}
                  onUseSuggestion={() => onUseSuggestion(row.line, row.suggestion!)} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav className="pager" aria-label="Result pages">
          <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
          <span>Page {current + 1} of {pages}</span>
          <button type="button" disabled={current === pages - 1} onClick={() => setPage(current + 1)}>Next</button>
        </nav>
      )}
    </section>
  );
}
