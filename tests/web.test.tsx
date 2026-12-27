// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHandler } from "../api/lookup";
import { App } from "../frontend/App";
import { SAMPLE } from "../frontend/components/InputPanel";

// The real function over the real built data.
const handler = createHandler("data");
const real = async (url: string, init?: RequestInit) =>
  handler(new Request(`http://test${url}`, { method: "POST", body: init!.body }));

const originalUrlMethods = new Map([
  ["createObjectURL", Object.getOwnPropertyDescriptor(URL, "createObjectURL")],
  ["revokeObjectURL", Object.getOwnPropertyDescriptor(URL, "revokeObjectURL")],
]);

beforeEach(() => vi.stubGlobal("fetch", vi.fn(real)));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const [name, descriptor] of originalUrlMethods) {
    if (descriptor) Object.defineProperty(URL, name, descriptor);
    else Reflect.deleteProperty(URL, name);
  }
});

const input = () => screen.getByLabelText("Identifiers, one per line") as HTMLTextAreaElement;
const check = (text: string) => {
  fireEvent.change(input(), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Check identifiers" }));
};
const bodyRows = () => document.querySelectorAll("tr.result");
const done = () => waitFor(() => expect(screen.queryAllByText("Looking up…")).toHaveLength(0));

describe("App with the real lookup function and data", () => {
  it("shows format results, reasons and records for the sample", async () => {
    render(<App />);
    check(SAMPLE);
    expect(bodyRows()).toHaveLength(9);
    await screen.findByText("BAJAJ CONSUMER CARE LIMITED");
    expect(screen.getAllByText("Not found in current dataset", { selector: "td" })).toHaveLength(2);
    expect(screen.getByText(/Year 9999 is in the future/)).toBeTruthy();
    expect(screen.getByText("SIKANDRABAD MOREWATER PIPES PVT LTD")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Use AAB-1234" })).toBeTruthy();
  });

  it("expands details with separate sources", async () => {
    render(<App />);
    check("L01110RJ2006PLC047173");
    await done();
    const toggle = await screen.findByRole("button", { name: /Show details for line 1/ });
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("heading", { name: "From the ID" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "From dataset snapshot" })).toBeTruthy();
  });

  it("applies a suggestion only when asked", async () => {
    render(<App />);
    check("AAB1234");
    expect(input().value).toBe("AAB1234");
    fireEvent.click(screen.getByRole("button", { name: "Use AAB-1234" }));
    expect(input().value).toBe("AAB-1234");
    await done();
    expect(screen.getByText("Valid", { selector: ".badge" })).toBeTruthy();
  });

  it("keeps format results when lookup fails, then retries", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { status: 500 })));
    render(<App />);
    check("AAA-0001");
    await screen.findByRole("button", { name: "Retry lookup" });
    expect(screen.getByText("Valid", { selector: ".badge" })).toBeTruthy();
    expect(screen.queryByText("Not found in current dataset", { selector: "td" })).toBeNull();
    vi.stubGlobal("fetch", vi.fn(real));
    fireEvent.click(screen.getByRole("button", { name: "Retry lookup" }));
    await screen.findByText(/HANDOO & HANDOO/);
  });

  it("filters, searches, pages and clears", async () => {
    render(<App />);
    check([...Array.from({ length: 60 }, (_, i) => `AAA-${String(i + 1).padStart(4, "0")}`), "junk"].join("\n"));
    await done();
    expect(bodyRows()).toHaveLength(50);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(bodyRows()).toHaveLength(11);
    fireEvent.click(screen.getByRole("button", { name: "Invalid 1" }));
    expect(bodyRows()).toHaveLength(1);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(bodyRows()).toHaveLength(50);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(bodyRows()).toHaveLength(0);
  });

  it("ignores a stale reply after Clear", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    vi.stubGlobal("fetch", vi.fn(async (u: string, i?: RequestInit) => { await gate; return real(u, i); }));
    render(<App />);
    check("AAA-0001");
    expect(screen.getByText("Looking up…")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    release();
    await new Promise((r) => setTimeout(r, 50));
    expect(bodyRows()).toHaveLength(0);
  });

  it("explains empty and oversized input", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Check identifiers" }));
    expect(within(screen.getByRole("alert")).getByText(/at least one/)).toBeTruthy();
    check("A".repeat(1_000_001));
    expect(screen.getByRole("alert").textContent).toMatch(/too large/);
  });

  it("exports escaped CSV", async () => {
    let blob!: Blob;
    URL.createObjectURL = (b) => ((blob = b as Blob), "blob:x");
    URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<App />);
    check("=1+1");
    await waitFor(() => expect((screen.getByRole("button", { name: "Export all to CSV" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Export all to CSV" }));
    const text = await new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(f.result as string); f.readAsText(blob); });
    expect(text).toContain(`"'=1+1"`);
    expect(screen.getByRole("status").textContent).toContain("CSV downloaded.");
  });

  it("reports duplicate identifiers in the batch summary", async () => {
    render(<App />);
    check("AAA-0001\nAAA-0001");
    await done();
    expect(screen.getByRole("status").textContent).toContain("1 unique entry; 1 duplicate.");
    expect(screen.getByText(/Same as line 1/)).toBeTruthy();
  });

  it("directs missing-record users to verify the identifier through MCA", async () => {
    render(<App />);
    check("U72200ZZ2015PTC012345");
    await done();
    fireEvent.click(await screen.findByRole("button", { name: /Show details for line 1/ }));
    const link = screen.getByRole("link", { name: "MCA portal" });
    expect(screen.getAllByText(/This does not affect the format result/)).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "MCA portal" })).toHaveLength(1);
    expect(link.getAttribute("href")).toBe("https://www.mca.gov.in/content/mca/global/en/home.html");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("announces CSV export failure and keeps the results available", async () => {
    URL.createObjectURL = () => { throw new Error("download unavailable"); };
    render(<App />);
    check("AAA-0001");
    await done();
    fireEvent.click(screen.getByRole("button", { name: "Export all to CSV" }));
    expect(screen.getByRole("status").textContent).toContain("CSV download failed.");
    expect(bodyRows()).toHaveLength(1);
  });

  it("explains snapshot limits and links the developer safely", () => {
    render(<App />);
    expect(screen.getByText(/Format checks do not depend on this/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    expect(screen.getByText(/Format checks are not live MCA verification/)).toBeTruthy();
    expect(screen.getByText(/640,378 records/)).toBeTruthy();
    expect(screen.getByText(/dataset download date is unknown/i)).toBeTruthy();
    expect(screen.getByText(/FCRN format support is inferred from the dataset/)).toBeTruthy();
    expect(screen.getByText(/Foreign LLP numbers \(FLLPIN\) are not supported/)).toBeTruthy();
    const github = screen.getByRole("link", { name: "GitHub profile" });
    expect(github.getAttribute("href")).toBe("https://github.com/Sanjay-jat");
    expect(github.getAttribute("rel")).toContain("noopener");
    expect(github.getAttribute("target")).toBe("_blank");
    expect(screen.getByRole("link", { name: "Project repository" }).getAttribute("href")).toBe("https://github.com/Sanjay-jat/filesure");
  });
});
