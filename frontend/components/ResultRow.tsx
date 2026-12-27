import { lookupKey, type LookedUpRow } from "../../src/lookup";
import { fromId, reasonFor, STATUS_LABEL } from "../view";

const MCA_PORTAL_LABEL = "MCA portal";

interface Props {
  row: LookedUpRow;
  loading: boolean;
  open: boolean;
  onToggle(): void;
  onUseSuggestion(): void;
}

function lookupText(row: LookedUpRow, loading: boolean): string {
  if (loading && lookupKey(row)) return "Looking up…";
  if (row.lookup === "found") return row.record!.name;
  if (row.lookup === "not-found") return "Not found in current dataset";
  if (row.lookup === "unavailable") return "Lookup unavailable";
  return "Not looked up";
}

const Cell = ({ label, children, className = "", span }: { label: string; children: React.ReactNode; className?: string; span?: number }) => (
  <td role="cell" className={className} data-label={label} colSpan={span}>{children}</td>
);

function Facts({ title, items }: { title: string; items: [string, string | number | null | undefined][] }) {
  return (
    <section>
      <h3>{title}</h3>
      <dl>{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v ?? "Not available"}</dd></div>)}</dl>
    </section>
  );
}

export function ResultRow({ row, loading, open, onToggle, onUseSuggestion }: Props) {
  const id = fromId(row);
  const detailsId = `details-${row.line}`;
  const r = row.record;
  return (
    <>
      <tr role="row" className={`result ${row.status}`}>
        <Cell label="Identifier" className="id-cell">
          <code>{row.normalized || row.input}</code>
          <span className="muted">Line {row.line}, {row.kind === "unknown" ? "unrecognised" : row.kind}
            {row.duplicateOf ? `. Same as line ${row.duplicateOf}` : ""}</span>
        </Cell>
        <Cell label="Format" className="format-cell">
          <span className={`badge ${row.status}`}>{STATUS_LABEL[row.status]}</span>
          {id && <span className="reason">{reasonFor(row)}</span>}
        </Cell>
        {id ? (
          <>
            <Cell label="Type">{id.type}</Cell>
            <Cell label="State">{id.state}</Cell>
            <Cell label="Year">{id.year}</Cell>
            <Cell label="Listing">{id.listing}</Cell>
          </>
        ) : (
          <Cell label="Reason" className="reason-cell" span={4}>
            {reasonFor(row)}
            {row.suggestion && (
              <button type="button" className="suggestion" onClick={onUseSuggestion}>Use {row.suggestion}</button>
            )}
          </Cell>
        )}
        <Cell label="Record" className={`name-cell ${row.lookup ?? ""}`}>{lookupText(row, loading)}</Cell>
        <Cell label="Status in snapshot">{r?.status ?? "–"}</Cell>
        <Cell label="Details" className="toggle-cell">
          <button type="button" aria-expanded={open} aria-controls={detailsId} onClick={onToggle}
            aria-label={`${open ? "Hide" : "Show"} details for line ${row.line}, ${row.normalized || row.input}`}>
            {open ? "Hide" : "Details"}
          </button>
        </Cell>
      </tr>
      {open && (
        <tr role="row" className="details-row" id={detailsId}>
          <td role="cell" colSpan={9}>
            <div className="details">
              <section>
                <h3>Result</h3>
                <p>{reasonFor(row)}</p>
                {row.notes.map((n) => {
                  const portalIndex = n.indexOf(MCA_PORTAL_LABEL);
                  return (
                    <p key={n} className="note">
                      {row.lookup === "not-found" && portalIndex >= 0 ? (
                        <>
                          {n.slice(0, portalIndex)}
                          <a href="https://www.mca.gov.in/content/mca/global/en/home.html" target="_blank" rel="noopener noreferrer">
                            {MCA_PORTAL_LABEL}
                          </a>
                          {n.slice(portalIndex + MCA_PORTAL_LABEL.length)}
                        </>
                      ) : n}
                    </p>
                  );
                })}
                <p className="muted">As entered: <code>{row.input}</code></p>
              </section>
              {row.details && id && (
                <Facts title="From the ID" items={[
                  ["Classification", row.details.classification], ["Company type", id.type],
                  ["Public or private", row.details.visibility], ["Listing", id.listing], ["State", id.state],
                  ["RoC", row.details.roc ?? row.details.rocCode], ["Year", id.year],
                  ["Industry code", row.details.industryCode], ["Registration number", row.details.registrationNumber],
                ]} />
              )}
              {r && (
                <Facts title="From dataset snapshot" items={[
                  ["Name", r.name], ["Status in snapshot", r.status],
                  ["Incorporation date", r.placeholderDate ? "Not available (placeholder in source)" : r.incorporationDate],
                  ["Class", r.companyClass], ["Subcategory", r.subCategory], ["Listing", r.listing], ["State", r.state],
                ]} />
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
