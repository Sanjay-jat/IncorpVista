import type { RefObject } from "react";

export const SAMPLE = [
  "L01110RJ2006PLC047173", "L15201DC1982PLC469647", "AAA-0001", "F00003",
  "U99999DL9999PLC002043", "U74999MH2021PTC361204", "U72200ZZ2015PTC012345", "AAB1234", "U7290RJ2018PTC123",
].join("\n");

interface Props {
  text: string;
  error: string;
  collapsed: boolean;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onChange(text: string): void;
  onCheck(): void;
  onClear(): void;
  onSample(): void;
  onExpand(): void;
}

export function InputPanel(p: Props) {
  const lines = p.text.split("\n").filter((l) => l.trim()).length;
  if (p.collapsed) {
    return (
      <section className="card input-collapsed">
        <span>{lines} lines checked</span>
        <button type="button" onClick={p.onExpand}>Edit input</button>
        <p className="coverage">Company records currently cover Rajasthan and Delhi. Format checks do not depend on this.</p>
      </section>
    );
  }
  return (
    <section className="card input-panel">
      <label htmlFor="ids">Identifiers, one per line</label>
      <textarea
        id="ids" ref={p.inputRef} value={p.text} rows={7} spellCheck={false} autoCapitalize="characters" autoComplete="off"
        placeholder="Paste CINs, LLPINs or FCRNs here" aria-invalid={!!p.error} aria-describedby="coverage input-error"
        onChange={(e) => p.onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); p.onCheck(); } }}
      />
      <p id="input-error" className="error-text" role="alert">{p.error}</p>
      <div className="input-actions">
        <span className="muted">{lines} {lines === 1 ? "line" : "lines"} <span className="shortcut">(Ctrl or ⌘ + Enter to check)</span></span>
        <button type="button" onClick={p.onClear}>Clear</button>
        <button type="button" onClick={p.onSample}>Load sample</button>
        <button type="button" className="primary" onClick={p.onCheck}>Check identifiers</button>
      </div>
      <p id="coverage" className="coverage">
        <span aria-hidden="true">ⓘ </span>Company records currently cover Rajasthan and Delhi. Format checks do not depend on this.
        Identifiers are sent to our server to look up records. Up to 10,000 lines, 200 characters per line, and 1,000,000 characters per check.
      </p>
    </section>
  );
}
