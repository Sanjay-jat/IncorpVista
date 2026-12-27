// Specification v0.2, sections 4 and 5.

/** DCA General Circular 12/2000 (confidence A). */
const CIRCULAR_STATES: Record<string, string> = {
  AN: "Andaman and Nicobar Islands", AP: "Andhra Pradesh", AR: "Arunachal Pradesh", AS: "Assam",
  BR: "Bihar", CH: "Chandigarh", CT: "Chhattisgarh", DD: "Daman and Diu", DL: "Delhi",
  DN: "Dadra and Nagar Haveli", GA: "Goa", GJ: "Gujarat", HP: "Himachal Pradesh", HR: "Haryana",
  JH: "Jharkhand", JK: "Jammu and Kashmir", KA: "Karnataka", KL: "Kerala", LD: "Lakshadweep",
  MH: "Maharashtra", ML: "Meghalaya", MN: "Manipur", MP: "Madhya Pradesh", MZ: "Mizoram",
  NL: "Nagaland", OR: "Odisha", PB: "Punjab", PY: "Puducherry", RJ: "Rajasthan", SK: "Sikkim",
  TN: "Tamil Nadu", TR: "Tripura", UP: "Uttar Pradesh", UR: "Uttarakhand", WB: "West Bengal",
};

export const ROC_CODES: Record<string, { state: string; roc?: string }> = {
  ...Object.fromEntries(Object.entries(CIRCULAR_STATES).map(([code, state]) => [code, { state }])),
  // Later codes (confidence B).
  DC: { state: "Delhi", roc: "RoC Delhi-II" },
  TG: { state: "Telangana" }, TS: { state: "Telangana" },
  OD: { state: "Odisha" }, UT: { state: "Uttarakhand" }, LH: { state: "Ladakh" },
};

/** Single-source codes: never decoded. */
export const UNVERIFIED_ROC_CODES: ReadonlySet<string> = new Set(["PN", "TZ", "UW", "MR", "ME", "WR"]);

export type Visibility = "Public" | "Private" | "Private (OPC)" | "Not encoded";

export const OWNERSHIP_CODES: Record<string, { label: string; visibility: Visibility; note?: string }> = {
  PLC: { label: "Public limited Indian non-government company", visibility: "Public" },
  PTC: { label: "Private limited Indian non-government company", visibility: "Private" },
  FLC: {
    label: "Public limited foreign company incorporated in India", visibility: "Public",
    note: "Sources conflict: some, including FIU-IND as reported, read FLC as Financial Lease Company.",
  },
  FTC: { label: "Private limited foreign company incorporated in India", visibility: "Private" },
  GOI: { label: "Union Government company", visibility: "Not encoded" },
  SGC: { label: "State Government company", visibility: "Not encoded" },
  NPL: { label: "Not-for-profit company (Section 25, now Section 8)", visibility: "Not encoded" },
  GAP: { label: "Guarantee and association company", visibility: "Public" },
  GAT: { label: "Guarantee and association company", visibility: "Private" },
  ULL: { label: "Unlimited liability company", visibility: "Public" },
  ULT: { label: "Unlimited liability company", visibility: "Private" },
  OPC: { label: "One Person Company", visibility: "Private (OPC)" },
};
