import { describe, expect, it, vi } from "vitest";
import { compactExamCache } from "@/lib/examCache";
import { store } from "@/lib/store";
import type { Exam } from "@/lib/types";

const makeExam = (questionCount: number, questions: Exam["questions"]): Exam => ({
  id: "exam-1",
  title: "Sample exam",
  subject: "Physics",
  category: "Practice",
  chapter: "Chapter 1",
  difficulty: "medium",
  questionCount,
  duration: 30,
  negativeMarking: 0,
  questions,
  published: true,
  featured: false,
  createdAt: "2026-12-29",
  mandatorySubjects: [],
});

describe("compactExamCache", () => {
  it("keeps exam metadata and question counts without storing full question payloads", () => {
    const exam = makeExam(4, Array.from({ length: 33 }, (_, index) => ({
      id: `q-${index}`,
      question: `Question ${index}`,
      options: ["A", "B"],
      answer: "A",
      explanation: "",
      type: "mcq",
      section: "Section 1",
    })));

    const [cached] = compactExamCache([exam]);

    expect(cached.title).toBe("Sample exam");
    expect(cached.questionCount).toBe(33);
    expect(cached.questions).toEqual([]);
    expect(exam.questions).toHaveLength(33);
  });

  it("preserves a known question count when a compact entry already has no questions", () => {
    const [cached] = compactExamCache([makeExam(526, [])]);

    expect(cached.questionCount).toBe(526);
    expect(cached.questions).toEqual([]);
  });

  it("does not let a full browser cache interrupt exam saving", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage quota exceeded", "QuotaExceededError");
    });

    try {
      expect(() => store.setExams([makeExam(526, [])])).not.toThrow();
    } finally {
      setItem.mockRestore();
    }
  });
});