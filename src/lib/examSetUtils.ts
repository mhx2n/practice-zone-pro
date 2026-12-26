export type ExamSetNaming = "latin" | "bangla" | "number";

const BANGLA_SET_LABELS = "ক খ গ ঘ ঙ চ ছ জ ঝ ঞ ট ঠ ড ঢ ণ ত থ দ ধ ন প ফ ব ভ ম য র ল শ ষ স হ ড় ঢ় য় ৎ ং ঃ ঁ".split(" ");

export function getSetLabel(index: number, naming: ExamSetNaming): string {
  if (naming === "number") return String(index + 1);
  if (naming === "bangla") {
    if (index < BANGLA_SET_LABELS.length) return BANGLA_SET_LABELS[index];
    return `${BANGLA_SET_LABELS[index % BANGLA_SET_LABELS.length]}${Math.floor(index / BANGLA_SET_LABELS.length) + 1}`;
  }

  if (index < 26) return String.fromCharCode(65 + index);
  return `${String.fromCharCode(65 + Math.floor(index / 26) - 1)}${String.fromCharCode(65 + (index % 26))}`;
}

export function splitIntoSets<T>(items: readonly T[], maxItemsPerSet: number): T[][] {
  const setSize = Number.isFinite(maxItemsPerSet) ? Math.max(1, Math.floor(maxItemsPerSet)) : 1;
  const sets: T[][] = [];

  for (let index = 0; index < items.length; index += setSize) {
    sets.push(items.slice(index, index + setSize));
  }

  return sets;
}