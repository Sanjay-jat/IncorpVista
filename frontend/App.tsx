import { useEffect, useRef, useState } from "react";
import { About } from "./components/About";
import { InputPanel, SAMPLE } from "./components/InputPanel";
import { Results } from "./components/Results";
import { useChecker } from "./useChecker";
import { applySuggestion } from "./view";

const isNarrow = () => window.matchMedia?.("(max-width: 1023px)").matches ?? false;

export function App() {
  const [view, setView] = useState<"checker" | "about">("checker");
  const [text, setText] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [runs, setRuns] = useState(0);
  const { run, error, check, retry, clear } = useChecker();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => { if (runs) headingRef.current?.focus(); }, [runs]);

  function submit(value = text) {
    if (!check(value)) return;
    setCollapsed(isNarrow());
    setRuns((n) => n + 1);
  }

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="top">
        <div className="brand">
          <img src="/incorpvista-mark.svg" alt="" aria-hidden="true" />
          <strong>IncorpVista</strong>
        </div>
        <nav aria-label="Main navigation">
          {(["checker", "about"] as const).map((v) => (
            <button type="button" key={v} aria-current={view === v ? "page" : undefined} onClick={() => setView(v)}>
              {v === "checker" ? "Checker" : "About"}
            </button>
          ))}
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        {view === "about" && <About />}
        <div hidden={view !== "checker"}>
          <p className="eyebrow">Corporate Identity &amp; Registry Intelligence</p>
          <h1>Check CINs, LLPINs and FCRNs in bulk.</h1>
          <p className="lead">Format checks work independently of dataset coverage. Company details are matched against our available snapshot.</p>
          <InputPanel
            text={text} error={error} collapsed={collapsed} inputRef={inputRef}
            onChange={setText} onCheck={() => submit()} onExpand={() => setCollapsed(false)}
            onClear={() => { setText(""); clear(); inputRef.current?.focus(); }}
            onSample={() => { setText(SAMPLE); inputRef.current?.focus(); }}
          />
          {run ? (
            <Results key={runs} run={run} pageSize={isNarrow() ? 25 : 50} headingRef={headingRef} onRetry={retry}
              onUseSuggestion={(line, suggestion) => {
                const next = applySuggestion(run.text, line, suggestion);
                setText(next);
                submit(next);
              }} />
          ) : (
            <p className="card empty">Results appear here. Each line gets its own format result and reason.</p>
          )}
        </div>
      </main>
    </>
  );
}
