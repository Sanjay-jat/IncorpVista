export const SHARD_COUNT = 256;

/** name, status, date, class, subcategory, listing, state: values exactly as in the source. */
export type Tuple = [string, string, string, string, string, string, string];

export interface DatasetRecord {
  name: string;
  status: string;
  incorporationDate: string | null;
  placeholderDate: boolean;
  companyClass: string | null;
  subCategory: string | null;
  listing: string | null;
  state: string | null;
}

/** FNV-1a, shared by the build and the lookup function. */
export function shardOf(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193) >>> 0;
  return hash % SHARD_COUNT;
}

export const shardFile = (index: number): string => `${String(index).padStart(3, "0")}.json.gz`;

const PLACEHOLDER_DATES = new Set(["1111-11-11", "1111-01-01"]);
export const isPlaceholderDate = (date: string): boolean => PLACEHOLDER_DATES.has(date);

const value = (text: string): string | null => (["", "NA", "NULL"].includes(text.trim().toUpperCase()) ? null : text);

export function toRecord([name, status, date, companyClass, subCategory, listing, state]: Tuple): DatasetRecord {
  const placeholderDate = isPlaceholderDate(date);
  return {
    name, status,
    incorporationDate: placeholderDate ? null : value(date),
    placeholderDate,
    companyClass: value(companyClass),
    subCategory: value(subCategory),
    listing: value(listing),
    state: value(state)?.replace(/\b[a-z]/g, (c) => c.toUpperCase()) ?? null,
  };
}
