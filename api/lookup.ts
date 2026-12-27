import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { shardFile, shardOf, toRecord, type DatasetRecord, type Tuple } from "../src/shard.js";

const MAX_IDS = 2_000;
const MAX_BODY = 100_000;
// CIN-shaped (including the malformed source values), LLPIN or FCRN.
const ACCEPTED = /^([LU][A-Z0-9.]{20}|[A-Z]{3}-[0-9]{4}|F[0-9]{5})$/;

const reply = (status: number, body: unknown): Response =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export function createHandler(dataDir: string) {
  const cache = new Map<number, Record<string, Tuple>>();
  const load = (index: number) => {
    let shard = cache.get(index);
    if (!shard) {
      shard = JSON.parse(gunzipSync(readFileSync(join(dataDir, "shards", shardFile(index)))).toString()) as Record<string, Tuple>;
      cache.set(index, shard);
    }
    return shard;
  };

  return async (request: Request): Promise<Response> => {
    const text = await request.text();
    if (text.length > MAX_BODY) return reply(413, { error: "Request too large" });
    let ids: unknown;
    try {
      ids = (JSON.parse(text) as { ids?: unknown })?.ids;
    } catch {
      return reply(400, { error: "Invalid JSON" });
    }
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > MAX_IDS
      || !ids.every((id): id is string => typeof id === "string" && ACCEPTED.test(id))) {
      return reply(400, { error: `Send 1 to ${MAX_IDS} valid identifiers` });
    }
    try {
      const manifest = JSON.parse(readFileSync(join(dataDir, "manifest.json"), "utf8"));
      const records: Record<string, DatasetRecord> = {};
      for (const id of new Set(ids)) {
        const shard = load(shardOf(id));
        if (Object.hasOwn(shard, id)) records[id] = toRecord(shard[id]!);
      }
      return reply(200, {
        snapshot: { latestRegistration: manifest.latestRegistration, downloadDate: manifest.downloadDate },
        records,
      });
    } catch (error) {
      console.error("lookup failed", error instanceof Error ? error.name : "unknown");
      return reply(500, { error: "Lookup unavailable" });
    }
  };
}

export const POST = createHandler(join(process.cwd(), "data"));
