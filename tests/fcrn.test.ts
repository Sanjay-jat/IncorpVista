import { describe, expect, it } from "vitest";
import { checkBatch, validateId } from "../src";

const now = new Date("2026-12-26T00:00:00Z");

describe("FCRN (dataset-derived shape)", () => {
  it.each(["F12345", " f00001 "])("accepts %j and labels its source", (input) => {
    const r = validateId(input, now);
    expect(r).toMatchObject({ status: "valid", kind: "FCRN" });
    expect(r.warnings.join()).toMatch(/dataset records, not an official MCA rule/);
    expect(r.details).toMatchObject({ classification: "Foreign company", listed: null, state: null, year: null, companyType: null });
  });
  it.each(["F-12345", "F 12345", "F\u201312345"])("rejects %j with a suggestion", (input) => {
    expect(validateId(input, now)).toMatchObject({ status: "invalid", kind: "FCRN", suggestion: "F12345", details: null });
  });
  it.each(["F1234", "F123456", "G12345", "F12A45"])("does not accept %j", (input) => {
    expect(validateId(input, now).status).toBe("invalid");
  });
  it("marks duplicates", () => expect(checkBatch("F12345\nf12345", now).rows[1]!.duplicateOf).toBe(1));
});
