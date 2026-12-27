import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createHandler } from "../api/lookup";
import { shardFile, shardOf } from "../src/shard";

const tuple = ["A", "Active", "2015-01-02", "Private", "NA", "Unlisted", "delhi"];
const ids = ["U72200DL9999PTC012345", "U2001DDL1995PTC067683", "AAB-1234", "F12345"];
let dir: string;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "lookup-"));
  mkdirSync(join(dir, "shards"));
  const shards = new Map<number, Record<string, unknown>>();
  for (const id of [...ids, "F99999"]) shards.set(shardOf(id), { ...shards.get(shardOf(id)), [id]: tuple });
  for (let i = 0; i < 256; i++) writeFileSync(join(dir, "shards", shardFile(i)), gzipSync(JSON.stringify(shards.get(i) ?? {})));
  writeFileSync(join(dir, "manifest.json"), JSON.stringify({ latestRegistration: "2026-08-05", downloadDate: null }));
});

const post = (body: unknown, root = dir) =>
  createHandler(root)(new Request("http://x/api/lookup", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

describe("POST /api/lookup", () => {
  it("returns only requested exact matches", async () => {
    const res = await post({ ids: [...ids, "F00000"] });
    const json = await res.json();
    expect(Object.keys(json.records).sort()).toEqual([...ids].sort());
    expect(json.snapshot).toEqual({ latestRegistration: "2026-08-05", downloadDate: null });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
  it.each([
    "not json", {}, { ids: "F12345" }, { ids: [] }, { ids: [1] }, { ids: ["__proto__"] },
    { ids: ["constructor"] }, { ids: ["../etc"] }, { ids: ["f12345"] }, { ids: Array(2001).fill("F12345") },
  ])("rejects bad input %#", async (body) => expect((await post(body)).status).toBe(400));
  it("rejects an oversized body", async () => expect((await post("x".repeat(100_001))).status).toBe(413));
  it("fails without details or IDs when data is missing", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post({ ids: ["F12345"] }, "/nonexistent");
    expect([res.status, await res.json()]).toEqual([500, { error: "Lookup unavailable" }]);
    expect(JSON.stringify(log.mock.calls)).not.toContain("F12345");
    log.mockRestore();
  });
});
