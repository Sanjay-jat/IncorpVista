import { fcrn, FCRN, FCRN_SEPARATED } from "./fcrn.js";
import { OWNERSHIP_CODES, ROC_CODES, UNVERIFIED_ROC_CODES, type Visibility } from "./codes.js";

/** Format result only. It says nothing about whether the entity exists. */
export type Status = "valid" | "check" | "invalid";
export type Kind = "CIN" | "LLPIN" | "FCRN" | "unknown";

export interface Details {
  classification: "Company" | "LLP" | "Foreign company";
  listed: "listed" | "unlisted" | "not-applicable" | null;
  companyType: string | null;
  visibility: Visibility | null;
  state: string | null;
  roc: string | null;
  rocCode: string | null;
  year: number | null;
  industryCode: string | null;
  registrationNumber: string | null;
}

export interface Validation {
  status: Status;
  kind: Kind;
  normalized: string;
  errors: string[];
  warnings: string[];
  suggestion?: string;
  details: Details | null;
}

const LLPIN = /^[A-Z]{3}-[0-9]{4}$/;
// d = digit, a = letter, s = listing status
const CIN_SHAPE = "sddddd" + "aa" + "dddd" + "aaa" + "dddddd";
const EDGES = /^[\s\u200b-\u200d\u2060]+|[\s\u200b-\u200d\u2060]+$/g;
const SEPARATORS = /[\s\u200b-\u200d\u2060\u2013\u2014-]/g;

export const trimEdges = (input: string): string => input.replace(EDGES, "");

function indiaYear(now: Date): number {
  return new Date(now.getTime() + 5.5 * 3_600_000).getUTCFullYear();
}

const invalid = (kind: Kind, normalized: string, errors: string[]): Validation =>
  ({ status: "invalid", kind, normalized, errors, warnings: [], details: null });

function llpin(id: string, warnings: string[]): Validation {
  return {
    status: "valid", kind: "LLPIN", normalized: id, errors: [], warnings,
    details: {
      classification: "LLP", listed: "not-applicable", companyType: "LLP", visibility: null,
      state: null, roc: null, rocCode: null, year: null, industryCode: null, registrationNumber: null,
    },
  };
}

function cin(id: string, currentYear: number): Validation {
  if (id.length !== 21) {
    return invalid("CIN", id, [`Has ${id.length} characters; a CIN has 21.`]);
  }

  const errors: string[] = [];
  [...CIN_SHAPE].forEach((type, i) => {
    const char = id[i]!;
    const ok = type === "d" ? /[0-9]/.test(char) : type === "a" ? /[A-Z]/.test(char) : /[LU]/.test(char);
    const expected = type === "d" ? "a digit" : type === "a" ? "a letter" : "L or U";
    if (!ok) errors.push(`Position ${i + 1} must be ${expected}, found "${char}".`);
  });

  const yearText = id.slice(8, 12);
  const year = Number(yearText);
  if (/^[0-9]{4}$/.test(yearText)) {
    if (yearText === "0000") errors.push("Year 0000 is not valid.");
    else if (year > currentYear) errors.push(`Year ${year} is in the future.`);
  }
  if (errors.length) return invalid("CIN", id, errors);

  const rocCode = id.slice(6, 8);
  const typeCode = id.slice(12, 15);
  const roc = ROC_CODES[rocCode];
  const type = OWNERSHIP_CODES[typeCode];
  const warnings: string[] = [];
  if (!roc) {
    const reason = UNVERIFIED_ROC_CODES.has(rocCode) ? "verified" : "recognised";
    warnings.push(`RoC code ${rocCode} is not ${reason}.`);
  }
  if (!type) warnings.push(`Ownership code ${typeCode} is not recognised.`);
  const status: Status = roc && type ? "valid" : "check";
  if (year < 1850) warnings.push(`Unusually early year ${yearText}; please verify.`);
  if (type?.note) warnings.push(type.note);

  return {
    status, kind: "CIN", normalized: id, errors, warnings,
    details: {
      classification: "Company",
      listed: id[0] === "L" ? "listed" : "unlisted",
      companyType: type?.label ?? null,
      visibility: type?.visibility ?? null,
      state: roc?.state ?? null,
      roc: roc?.roc ?? null,
      rocCode,
      year,
      industryCode: id.slice(1, 6),
      registrationNumber: id.slice(15),
    },
  };
}

/** Validates a value as written, with no repairs. */
function strict(id: string, currentYear: number): Validation {
  if (LLPIN.test(id)) return llpin(id, []);
  if (FCRN.test(id)) return fcrn(id);
  const parts = /^([A-Z0-9]{1,5})-([A-Z0-9]{1,7})$/.exec(id);
  if (parts && id.length < 14) {
    const errors: string[] = [];
    if (!/^[A-Z]{3}$/.test(parts[1]!)) errors.push("An LLPIN needs 3 letters before the hyphen.");
    if (!/^[0-9]{4}$/.test(parts[2]!)) errors.push("An LLPIN needs 4 digits after the hyphen.");
    return invalid("LLPIN", id, errors);
  }
  if (/^[LU][0-9OI]/.test(id)) return cin(id, currentYear);
  if (id.length === 21) return cin(id, currentYear);
  return invalid("unknown", id, [`Not a CIN or LLPIN: has ${id.length} characters; a CIN has 21.`]);
}

/** Fixes O/0 and I/1 by position. */
function swapLookalikes(compact: string, shape: string): string {
  return [...compact].map((c, i) => {
    if (shape[i] === "d") return c === "O" ? "0" : c === "I" ? "1" : c;
    if (shape[i] === "a") return c === "0" ? "O" : c === "1" ? "I" : c;
    return c;
  }).join("");
}

/** Returns a corrected ID only if it would pass. It is offered, never applied. */
function suggest(value: string, currentYear: number): string | undefined {
  const compact = value.replace(SEPARATORS, "");
  const candidates = compact.length === 7
    ? [swapLookalikes(compact, "aaadddd").replace(/^(.{3})/, "$1-")]
    : compact.length === 21 ? [compact, swapLookalikes(compact, CIN_SHAPE)] : [];
  return candidates.find((c) => c !== value && strict(c, currentYear).status !== "invalid");
}

const stripPunctuation = (value: string): string =>
  trimEdges(value.replace(/^[0-9]{1,5}[.)]\s*/, "").replace(/["'\u201c\u201d\u2018\u2019]/g, "").replace(/[,;.]+$/, ""));

export function validateId(input: string, now: Date = new Date()): Validation {
  const currentYear = indiaYear(now);
  // ASCII only: toUpperCase() would turn characters such as a dotless i into valid letters.
  const value = trimEdges(input).replace(/[a-z]/g, (c) => c.toUpperCase());

  if (/^[A-Z]{3}[\u2013\u2014][0-9]{4}$/.test(value)) {
    return llpin(value.replace(/[\u2013\u2014]/, "-"), ["Converted a long dash to a hyphen."]);
  }

  const result = strict(value, currentYear);
  if (result.status !== "invalid") return result;

  if (FCRN_SEPARATED.test(value)) {
    return {
      ...invalid("FCRN", value, ["Write an FCRN without spaces or hyphens: F12345."]),
      suggestion: `F${value.slice(-5)}`,
    };
  }

  // Suggest only: these are never converted into a valid LLPIN.
  if (/^[A-Z]{3}[\u2010\u2011\u2212][0-9]{4}$/.test(value)) {
    return {
      ...invalid("LLPIN", value, ["Uses a look-alike character instead of a hyphen: AAA-1234."]),
      suggestion: value.replace(/[\u2010\u2011\u2212]/, "-"),
    };
  }

  const tokens = value.split(/[\s,;]+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every((t) => strict(t, currentYear).status !== "invalid")) {
    return invalid("unknown", value, ["More than one identifier. Enter one ID per line."]);
  }

  const unpunctuated = stripPunctuation(value);
  if (unpunctuated !== value && strict(unpunctuated, currentYear).status !== "invalid") {
    const fixed = strict(unpunctuated, currentYear);
    return { ...invalid(fixed.kind, value, ["Remove the extra punctuation or list numbering."]), suggestion: unpunctuated };
  }

  const suggestion = suggest(value, currentYear);
  if (!suggestion) return result;

  const compact = value.replace(SEPARATORS, "");
  if (LLPIN.test(suggestion)) {
    if (/\s/.test(value)) {
      return { ...invalid("LLPIN", value, ["Spaces are not allowed. Write it with one hyphen: AAA-1234."]), suggestion };
    }
    if (compact === value) {
      return { ...invalid("LLPIN", value, ["An LLPIN needs a hyphen: AAA-1234."]), suggestion };
    }
  } else if (compact !== value) {
    return { ...invalid("CIN", value, ["Spaces or hyphens are not allowed inside a CIN."]), suggestion };
  }
  return { ...result, suggestion };
}
