// Run after build:data. Checks every built record against the lookup function.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHandler } from "../api/lookup.js";
import { checkBatch, KNOWN_MALFORMED, lookupKey, lookupRows } from "../src/index.js";

const manifest = JSON.parse(readFileSync("data/manifest.json", "utf8"));
const ids = readdirSync("data/shards").flatMap((f) =>
  Object.keys(JSON.parse(gunzipSync(readFileSync(`data/shards/${f}`)).toString())));
assert.equal(ids.length, manifest.records);
assert.deepEqual(manifest.malformed, [...KNOWN_MALFORMED].sort(), "malformed list is out of date");

let eligible = 0;
const skipped: Record<string, number> = {};
for (const id of ids) {
  const row = checkBatch(id).rows[0]!;
  if (lookupKey(row) === id) eligible++;
  else skipped[row.errors[0]!] = (skipped[row.errors[0]!] ?? 0) + 1;
}

const handler = createHandler("data");
let largest = 0;
const send = async (url: string, init?: RequestInit) => {
  const response = await handler(new Request(`http://local${url}`, init));
  largest = Math.max(largest, (await response.clone().arrayBuffer()).byteLength);
  return response;
};
const step = Math.floor(ids.length / 10_000);
const sample = Array.from({ length: 10_000 }, (_, i) => ids[i * step]!).concat(manifest.malformed);
const input = sample.slice(-10_000).join("\n");
const start = performance.now();
const result = await lookupRows(checkBatch(input).rows, { fetch: send });
const ms = Math.round(performance.now() - start);
const states: Record<string, number> = {};
for (const r of result.rows) states[String(r.lookup)] = (states[String(r.lookup)] ?? 0) + 1;

console.log({ records: ids.length, eligible, skipped, run10k: states, ms, largestReplyBytes: largest,
  rssMB: Math.round(process.memoryUsage().rss / 1e6) });
