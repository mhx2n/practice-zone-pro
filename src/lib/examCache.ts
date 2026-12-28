import type { Exam } from "./types";

/** Keep only exam metadata in browser storage; full questions stay in Lovable Cloud. */
export function compactExamCache(exams: Exam[]): Exam[] {
  return exams.map((exam) => ({
    ...exam,
    questionCount: Math.max(exam.questions?.length || 0, exam.questionCount || 0),
    questions: [],
  }));
}