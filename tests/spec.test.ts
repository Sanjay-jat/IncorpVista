import { describe, expect, it } from "vitest";
import { annotateLookup, checkBatch, escapeCsvCell, toCsv, validateId, type Status } from "../src";

// Fixed clock so year cases do not change on 1 January.
const now = new Date("2026-12-26T00:00:00Z");
const v = (s: string) => validateId(s, now);
const batch = (s: string) => checkBatch(s, now);
const cin = (roc = "RJ", year = "2015", type = "PTC") => `U72200${roc}${year}${type}012345`;
const BASE = cin();

// [spec #, input, status, expected text in errors + warnings, suggestion]
type Case = [number, string, Status, RegExp?, string?];
const cases: Case[] = [
  [1, BASE, "valid"],
  [2, "L17110MH1973PLC019786", "valid"],
  [3, "U25994DC2026PTC469262", "valid"],
  [4, cin("RJ", "2015", "FLC"), "valid", /Financial Lease/],
  [5, cin("RJ", "2015", "FTC"), "valid"],
  [6, "U00000RJ2015PTC012345", "valid"],
  [7, cin("ZZ"), "check", /ZZ is not recognised/],
  [8, cin("UW", "2026"), "check", /UW is not verified/],
  [9, cin("PN"), "check", /PN is not verified/],
  [10, cin("RJ", "2015", "XYZ"), "check", /XYZ is not recognised/],
  [11, cin("RJ", "1849"), "valid", /unusually early/i],
  [12, cin("RJ", "0000"), "invalid", /0000/],
  [13, cin("RJ", "2026"), "valid"],
  [14, cin("RJ", "2027"), "invalid", /future/],
  [15, cin("ZZ", "2027"), "invalid", /future/],
  [16, BASE.slice(0, 20), "invalid", /20 characters/],
  [17, BASE + "6", "invalid", /22 characters/],
  [18, "X" + BASE.slice(1), "invalid", /Position 1 /],
  [19, "U7220ARJ2015PTC012345", "invalid", /Position 6 /],
  [20, "U72200RJ2O15PTC012345", "invalid", /Position 10 /, BASE],
  [21, "U72200RJ2015PTC01234#", "invalid", /Position 21 /],
  [22, "U72200RJ2015PTC01234\uff15", "invalid", /Position 21 /],
  [23, "AAB-1234", "valid"],
  [24, "  aab-1234\u00a0\u200b", "valid"],
  [25, "AAB\u20131234", "valid", /dash/i],
  [26, "aab\u20141234", "valid", /dash/i],
  [27, "AAB1234", "invalid", /hyphen/, "AAB-1234"],
  [28, "AAB 1234", "invalid", /hyphen/, "AAB-1234"],
  [29, "AAB - 1234", "invalid", /Spaces/, "AAB-1234"],
  [30, "AA-1234", "invalid", /3 letters/],
  [31, "AAB-12345", "invalid", /4 digits/],
  [32, "AAB-I234", "invalid", /4 digits/, "AAB-1234"],
  [33, BASE.toLowerCase(), "valid"],
  [34, "U72200 RJ 2015 PTC 012345", "invalid", /inside/, BASE],
  [35, BASE + ",", "invalid", /punctuation/, BASE],
  [36, `${BASE} ${BASE}`, "invalid", /one ID per line/i],
  [39, '=HYPERLINK("x")', "invalid"],
  [40, "+1+1", "invalid"],
  [41, "-2+3", "invalid"],
  [42, "@SUM(A1)", "invalid"],
  [44, "<img src=x onerror=alert(1)>", "invalid"],
];

describe("spec: single identifiers", () => {
  it.each(cases)("#%i %j -> %s", (_n, input, status, message, suggestion) => {
    const r = v(input);
    expect(r.status).toBe(status);
    if (message) expect([...r.errors, ...r.warnings].join(" ")).toMatch(message);
    expect(r.suggestion).toBe(suggestion);
  });
});

describe("spec: batch, CSV, limits, lookup", () => {
  it("#37 marks duplicates and keeps line numbers", () => {
    const r = batch(`${BASE}\r\n\r\n${BASE.toLowerCase()}`);
    expect(r.rows.map((x) => [x.line, x.status, x.duplicateOf])).toEqual([[1, "valid", undefined], [3, "valid", 1]]);
    expect(r.uniqueCount).toBe(1);
  });
  it("#38 empty input gives no rows", () => expect(batch(" \n\n").rows).toEqual([]));
  it.each(['=HYPERLINK("x")', "+1+1", "-2+3", "@SUM(A1)", "  =1", "\tx", "\rx"])("#39-42 escapes %j", (s) => {
    expect(escapeCsvCell(s).startsWith(`"'`)).toBe(true);
  });
  it("#43 keeps commas and quotes in one cell", () => expect(escapeCsvCell('a,"b"')).toBe('"a,""b"""'));
  it("#39 escapes inside a full export", () => expect(toCsv(batch("=1+1").rows)).toContain(`"'=1+1"`));
  it("#44 returns markup as unchanged text", () => expect(batch("<b>x</b>").rows[0]!.input).toBe("<b>x</b>"));
  it("#45 processes 200 characters", () => expect(batch("A".repeat(200)).rows[0]!.status).toBe("invalid"));
  it("#46 skips 201 characters", () => {
    const row = batch("A".repeat(201)).rows[0]!;
    expect(row.status).toBe("not-processed");
    expect(row.input.length).toBeLessThan(60);
  });
  it.each([[47, 10000, 0], [48, 10001, 1]])("#%i handles %i lines", (_n, count, leftOut) => {
    const r = batch(Array(count).fill(BASE).join("\n"));
    expect(r.rows.length).toBe(10000);
    expect(r.leftOut).toBe(leftOut);
  });
  it("#49 refuses an oversized paste", () => {
    const r = batch("A".repeat(1_000_001));
    expect(r.rejected).toMatch(/too large/i);
    expect(r.rows).toEqual([]);
  });
  const lookup = (s: string, found: boolean) => annotateLookup(batch(s).rows, () => found)[0]!;
  it("#50 valid but absent", () => expect(lookup(BASE, false)).toMatchObject({ status: "valid", lookup: "not-found" }));
  it("#51 check but present", () => expect(lookup(cin("ZZ"), true)).toMatchObject({ status: "check", lookup: "found" }));
  it("#52 invalid is never looked up", () => {
    let calls = 0;
    const [row] = annotateLookup(batch("junk").rows, () => (calls++, true));
    expect([row!.lookup, calls]).toEqual([null, 0]);
  });
  it("reports an absent LLPIN as not found (LLP records are in the data)", () => expect(lookup("AAB-1234", false).lookup).toBe("not-found"));
});

describe("decoding", () => {
  it("explains a digit typed among LLPIN letters", () => {
    const r = v("A0B-1234");
    expect([r.kind, r.errors[0], r.suggestion]).toEqual(["LLPIN", "An LLPIN needs 3 letters before the hyphen.", "AOB-1234"]);
  });
  it("decodes a Delhi-II CIN", () => {
    expect(v("U25994DC2026PTC469262").details).toEqual({
      listed: "unlisted", industryCode: "25994", rocCode: "DC", state: "Delhi", roc: "RoC Delhi-II",
      year: 2026, companyType: "Private limited Indian non-government company",
      classification: "Company", visibility: "Private", registrationNumber: "469262",
    });
  });
  it("does not invent LLP state or year", () => {
    expect(v("AAB-1234").details).toMatchObject({ classification: "LLP", listed: "not-applicable", state: null, year: null });
  });
  it("uses the Indian calendar year", () => {
    expect(validateId(cin("RJ", "2027"), new Date("2026-12-31T19:00:00Z")).status).toBe("valid");
  });
});

describe("Unicode hyphen-like characters in LLPINs", () => {
  it.each([
    ["U+2010 hyphen", "\u2010"],
    ["U+2011 non-breaking hyphen", "\u2011"],
    ["U+2212 minus sign", "\u2212"],
  ])("%s: Invalid with a suggestion, never converted", (_name, dash) => {
    const input = `aab${dash}1234`;
    const row = batch(input).rows[0]!;
    expect(row).toMatchObject({
      input, normalized: `AAB${dash}1234`, status: "invalid", kind: "LLPIN",
      suggestion: "AAB-1234", details: null,
    });
    expect(row.errors).toEqual(["Uses a look-alike character instead of a hyphen: AAA-1234."]);
    // Accepting the suggestion is what makes it valid.
    expect(v(row.suggestion!).status).toBe("valid");
    expect(annotateLookup([row], () => true)[0]!.lookup).toBeNull();
  });
});
