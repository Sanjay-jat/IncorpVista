import type { Validation } from "./validate.js";

// Shape observed in 2,029 dataset records. It is not an official MCA specification.
export const FCRN = /^F[0-9]{5}$/;
export const FCRN_SEPARATED = /^F[\s\u2010-\u2014\u2212-]+[0-9]{5}$/;

export function fcrn(id: string): Validation {
  return {
    status: "valid", kind: "FCRN", normalized: id, errors: [],
    warnings: ["Foreign company number. This format is inferred from dataset records, not an official MCA rule."],
    details: {
      classification: "Foreign company", listed: null, companyType: null, visibility: null,
      state: null, roc: null, rocCode: null, year: null, industryCode: null, registrationNumber: null,
    },
  };
}
