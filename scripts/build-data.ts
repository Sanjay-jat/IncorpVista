import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { parse } from "csv-parse/sync";
import { FCRN } from "../src/fcrn.js";
import { SHARD_COUNT, shardFile, shardOf, type Tuple } from "../src/shard.js";

const FIELDS = ["CompanyName", "CompanyStatus", "CompanyRegistrationdate_date", "CompanyClass",
  "CompanySubCategory", "Listingstatus", "CompanyStateCode"];
const CIN = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
const LLPIN = /^[A-Z]{3}-[0-9]{4}$/;

export function buildShards(rows: Iterable<Record<string, string>>) {
  const shards: Record<string, Tuple>[] = Array.from({ length: SHARD_COUNT }, () => ({}));
  const manifest = {
    records: 0, companies: 0, llps: 0, fcrns: 0, malformed: [] as string[],
    latestRegistration: "", downloadDate: null as string | null,
  };
  for (const row of rows) {
    for (const column of ["CIN", ...FIELDS]) {
      if (row[column] === undefined) throw new Error(`Missing column ${column}`);
    }
    const id = row.CIN!;
    const shard = shards[shardOf(id)]!;
    if (Object.hasOwn(shard, id)) throw new Error(`Duplicate ID ${id}`);
    shard[id] = FIELDS.map((f) => row[f]!) as Tuple;

    manifest.records++;
    if (LLPIN.test(id)) manifest.llps++;
    else if (FCRN.test(id)) manifest.fcrns++;
    else {
      manifest.companies++;
      if (!CIN.test(id)) manifest.malformed.push(id);
    }
    const date = row.CompanyRegistrationdate_date!;
    if (date > manifest.latestRegistration) manifest.latestRegistration = date;
  }
  manifest.malformed.sort();
  return { shards, manifest };
}

function main() {
  const files = readdirSync("data/raw").filter((f) => f.endsWith(".csv")).sort();
  if (!files.length) throw new Error("Put the source CSVs in data/raw/");
  const rows: Record<string, string>[] = [];
  const sources = files.map((file) => {
    const buffer = readFileSync(join("data/raw", file));
    for (const row of parse(buffer, { columns: true, bom: true }) as Record<string, string>[]) rows.push(row);
    return { file, bytes: buffer.length, sha256: createHash("sha256").update(buffer).digest("hex") };
  });
  const { shards, manifest } = buildShards(rows);
  rmSync("data/shards", { recursive: true, force: true });
  mkdirSync("data/shards", { recursive: true });
  shards.forEach((shard, i) => writeFileSync(join("data/shards", shardFile(i)), gzipSync(JSON.stringify(shard), { level: 9 })));
  writeFileSync("data/manifest.json", JSON.stringify({ ...manifest, sources }, null, 2) + "\n");
  console.log(manifest);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
