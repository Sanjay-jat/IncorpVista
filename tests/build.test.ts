import { describe, expect, it } from "vitest";
import { buildShards } from "../scripts/build-data";
import { isPlaceholderDate, shardOf, toRecord } from "../src/shard";

const row = (CIN: string, extra: Record<string, string> = {}) => ({
  CIN, CompanyName: "A", CompanyStatus: "Active", CompanyRegistrationdate_date: "2015-01-02",
  CompanyClass: "Private", CompanySubCategory: "NA", Listingstatus: "Unlisted", CompanyStateCode: "rajasthan",
  Registered_Office_Address: "SECRET", AuthorizedCapital: "999", ...extra,
});

describe("data build", () => {
  it("keeps only the needed fields", () => {
    const { shards, manifest } = buildShards([row("AAB-1234"), row("F12345")]);
    expect(shards[shardOf("AAB-1234")]!["AAB-1234"]).toEqual(["A", "Active", "2015-01-02", "Private", "NA", "Unlisted", "rajasthan"]);
    expect(JSON.stringify(shards)).not.toMatch(/SECRET|999/);
    expect(manifest).toMatchObject({ records: 2, llps: 1, fcrns: 1, companies: 0, downloadDate: null });
  });
  it("lists malformed IDs without changing them", () => {
    const bad = "U2001DDL1995PTC067683";
    const { shards, manifest } = buildShards([row(bad)]);
    expect(shards[shardOf(bad)]![bad]).toBeDefined();
    expect(manifest.malformed).toEqual([bad]);
  });
  it("fails on duplicates and missing columns", () => {
    expect(() => buildShards([row("F12345"), row("F12345")])).toThrow(/Duplicate/);
    expect(() => buildShards([{ CIN: "F12345" }])).toThrow(/column/);
  });
  it("treats only the two observed dates as placeholders", () => {
    expect(["1111-11-11", "1111-01-01", "1849-05-05"].map(isPlaceholderDate)).toEqual([true, true, false]);
    expect(toRecord(["A", "Active", "1111-01-01", "NA", "", "NA", "delhi"])).toEqual({
      name: "A", status: "Active", incorporationDate: null, placeholderDate: true,
      companyClass: null, subCategory: null, listing: null, state: "Delhi",
    });
  });
});
