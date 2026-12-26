import { describe, expect, it } from "vitest";
import { getSetLabel, splitIntoSets } from "@/lib/examSetUtils";

describe("bulk-paste exam set helpers", () => {
  it("splits every question into ordered sets and keeps the remaining questions in the last set", () => {
    const questions = Array.from({ length: 136 }, (_, index) => index + 1);
    const sets = splitIntoSets(questions, 25);

    expect(sets.map((set) => set.length)).toEqual([25, 25, 25, 25, 25, 11]);
    expect(sets.flat()).toEqual(questions);
  });

  it("supports Latin, Bangla, and numeric set names", () => {
    expect(getSetLabel(0, "latin")).toBe("A");
    expect(getSetLabel(26, "latin")).toBe("AA");
    expect(getSetLabel(0, "bangla")).toBe("ক");
    expect(getSetLabel(1, "bangla")).toBe("খ");
    expect(getSetLabel(99, "number")).toBe("100");
  });
});