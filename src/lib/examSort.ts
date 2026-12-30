import { Exam } from "@/lib/types";

const BANGLA_LETTERS = "ক খ গ ঘ ঙ চ ছ জ ঝ ঞ ট ঠ ড ঢ ণ ত থ দ ধ ন প ফ ব ভ ম য র ল শ ষ স হ ড় ঢ় য় ৎ ং ঃ ঁ".split(" ");

const BN_DIGITS: Record<string, string> = { "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4", "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9" };

const toEnDigits = (s: string) => s.replace(/[০-৯]/g, (d) => BN_DIGITS[d] ?? d);

/** Extracts "... - সেট X" info from an exam title. */
const parseSet = (title: string) => {
  const m = title.match(/^(.*?)\s*[-–—]\s*(?:সেট|set)\s*(\S+)\s*$/i);
  if (!m) return { base: title.trim(), order: null as number | null };
  const base = m[1].trim();
  const raw = toEnDigits(m[2].trim());

  if (/^\d+$/.test(raw)) return { base, order: parseInt(raw, 10) };

  if (/^[A-Za-z]+$/.test(raw)) {
    const up = raw.toUpperCase();
    let n = 0;
    for (const ch of up) n = n * 26 + (ch.charCodeAt(0) - 64);
    return { base, order: n };
  }

  const first = [...raw][0];
  const idx = BANGLA_LETTERS.indexOf(first);
  if (idx >= 0) {
    const suffix = parseInt(toEnDigits(raw.slice(first.length)) || "0", 10) || 0;
    return { base, order: suffix * BANGLA_LETTERS.length + idx + 1 };
  }

  return { base, order: null };
};

const YEAR_RANGE = /(?:^|[^\d])(\d{2,4})\s*[-–—/]\s*(\d{2,4})(?=[^\d]|$)/;

/**
 * Finds a year range like "19-20", "2021-2022" or "২২-২৩" in a title.
 * Two-digit years are read as 20xx. The newest year range sorts first.
 */
const parseYearRange = (title: string) => {
  const norm = toEnDigits(title);
  const m = norm.match(YEAR_RANGE);
  if (!m) return { base: title.trim(), year: null as number | null, endYear: null as number | null };

  const toYear = (raw: string) => (raw.length <= 2 ? 2000 + parseInt(raw, 10) : parseInt(raw, 10));
  const start = toYear(m[1]);
  let end = toYear(m[2]);
  if (end < start) end += 100;

  const base = norm
    .replace(m[0], " ")
    .replace(/\s+/g, " ")
    .replace(/[-–—/:,]+$/g, "")
    .trim();

  return { base, year: start, endYear: end };
};

type ParsedTitle = {
  base: string;
  year: number | null;
  endYear: number | null;
  order: number | null;
};

const parseTitle = (title: string): ParsedTitle => {
  const setInfo = parseSet(title);
  const yearInfo = parseYearRange(setInfo.base);
  return {
    base: yearInfo.base,
    year: yearInfo.year,
    endYear: yearInfo.endYear,
    order: setInfo.order,
  };
};

/**
 * Sorts exams so that:
 * 1. Exams of the same series stay grouped.
 * 2. Year ranges show newest first (DU 22-23 → DU 21-22 → DU 19-20).
 * 3. Sets of the same exam appear in serial order (সেট A → B → C / 1 → 2).
 */
export const sortExamsBySet = (exams: Exam[]): Exam[] =>
  [...exams].sort((a, b) => {
    const pa = parseTitle(a.title);
    const pb = parseTitle(b.title);
    if (pa.base !== pb.base) {
      return pa.base.localeCompare(pb.base, "bn", { numeric: true, sensitivity: "base" });
    }
    if (pa.year !== pb.year) {
      if (pa.year === null) return 1;
      if (pb.year === null) return -1;
      return pb.year - pa.year;
    }
    if (pa.endYear !== pb.endYear) {
      if (pa.endYear === null) return 1;
      if (pb.endYear === null) return -1;
      return pb.endYear - pa.endYear;
    }
    if (pa.order !== null && pb.order !== null) return pa.order - pb.order;
    if (pa.order !== null) return -1;
    if (pb.order !== null) return 1;
    return a.title.localeCompare(b.title, "bn", { numeric: true });
  });
