import { describe, expect, it, vi } from "vitest";
import { annotateLookup, checkBatch, lookupKey, lookupRows, toCsv } from "../src";
import type { DatasetRecord } from "../src/shard";

const now = new Date("2026-12-26T00:00:00Z");
const rows = (text: string) => checkBatch(text, now).rows;
const record = (extra: Partial<DatasetRecord> = {}): DatasetRecord => ({
  name: "A", status: "Active", incorporationDate: "2015-01-02", placeholderDate: false,
  companyClass: "Private", subCategory: null, listing: "Unlisted", state: "Delhi", ...extra,
});
const CIN = "U72200DL2015PTC012345";
const server = (records: Record<string, DatasetRecord>) =>
  vi.fn(async () => Response.json({ snapshot: { latestRegistration: "2026-08-05", downloadDate: null }, records }));
const run = async (text: string, records: Record<string, DatasetRecord> = {}) =>
  (await lookupRows(rows(text), { fetch: server(records) })).rows[0]!;

describe("lookup eligibility", () => {
  it.each([CIN, "U72200ZZ2015PTC012345", "F12345", "AAB-1234", "U72200DL9999PTC012345", "U2001DDL1995PTC067683", "U3410DDL2001PTC110644", "U3691.DL1986PTC025643"])(
    "looks up %s", (id) => expect(lookupKey(rows(id)[0]!)).toBe(id));
  it.each(["junk", "U72200DL2027PTC012345", "U7220ADL2015PTC012345", "U72200DL2015PTC012345,", "A".repeat(201)])(
    "does not look up %s", (id) => expect(lookupKey(rows(id)[0]!)).toBeNull());
});

describe("merge", () => {
  it("keeps format status and warns for a found placeholder year", async () => {
    const row = await run("U72200DL9999PTC012345", { U72200DL9999PTC012345: record() });
    expect(row).toMatchObject({ status: "invalid", lookup: "found", details: null });
    expect(row.notes.join()).toMatch(/not a valid identifier format.*placeholder year 9999/s);
  });
  it("never corrects a malformed CIN", async () => {
    const id = "U3691.DL1986PTC025643";
    expect(await run(id, { [id]: record() })).toMatchObject({ status: "invalid", normalized: id, lookup: "found" });
  });
  it("flags disagreements and placeholder dates", async () => {
    const mismatch = await run(CIN, { [CIN]: record({ incorporationDate: "2016-01-01", listing: "Listed" }) });
    expect(mismatch.notes.join()).toMatch(/year.*listing/is);
    const placeholder = await run(CIN, { [CIN]: record({ incorporationDate: null, placeholderDate: true }) });
    expect(placeholder.notes.join()).toMatch(/placeholder/);
  });
  it("explains Not found without calling the ID invalid", async () => {
    const row = await run(CIN);
    expect(row).toMatchObject({ status: "valid", lookup: "not-found" });
    expect(row.notes.join()).toMatch(/Verify the entered identifier directly through the MCA portal/);
  });
});

describe("requests", () => {
  const many = Array.from({ length: 4001 }, (_, i) => `F${String(i).padStart(5, "0")}`).join("\n");
  it("sends unique IDs in batches of 2,000", async () => {
    const fetch = server({});
    await lookupRows(rows(many + "\nF00000"), { fetch });
    expect(fetch.mock.calls.map((c: any) => JSON.parse(c[1].body).ids.length)).toEqual([2000, 2000, 1]);
  });
  it("retries once, then recovers", async () => {
    const ok = server({ [CIN]: record() });
    const fetch = vi.fn().mockRejectedValueOnce(new Error("net")).mockImplementation(ok);
    expect((await lookupRows(rows(CIN), { fetch })).rows[0]!.lookup).toBe("found");
  });
  it.each([
    ["network error", async () => { throw new Error("net"); }],
    ["server error", async () => new Response("x", { status: 500 })],
    ["bad body", async () => Response.json({})],
  ])("keeps format results on %s", async (_n, fetch) => {
    const row = (await lookupRows(rows(CIN), { fetch })).rows[0]!;
    expect(row).toMatchObject({ status: "valid", lookup: "unavailable" });
  });
  it("times out", async () => {
    const hang = (_u: unknown, init?: RequestInit) =>
      new Promise<Response>((_r, reject) => init!.signal!.addEventListener("abort", () => reject(new Error("timeout"))));
    expect((await lookupRows(rows(CIN), { fetch: hang, timeoutMs: 5 })).rows[0]!.lookup).toBe("unavailable");
  });
  it("sends nothing when nothing is eligible", async () => {
    const fetch = server({});
    await lookupRows(rows("junk"), { fetch });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("CSV with dataset columns", () => {
  it("escapes dataset names and states the unknown download date", async () => {
    const csv = toCsv([await run(CIN, { [CIN]: record({ name: "=cmd()" }) })]);
    expect(csv).toContain(`"'=cmd()"`);
    expect(csv).toContain("Status in snapshot");
    expect(csv).toContain("Unknown");
  });
  it("still exports without lookup", () => expect(toCsv(annotateLookup(rows(CIN), () => false))).toContain(CIN));
});
