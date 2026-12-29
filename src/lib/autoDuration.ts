/** Every question gets 36 seconds. 100 questions = 60 minutes. */
export const SECONDS_PER_QUESTION = 36;

/** Minutes needed for a given number of questions (rounded up, minimum 1). */
export function autoDurationMinutes(questionCount: number): number {
  if (!questionCount || questionCount <= 0) return 1;
  return Math.max(1, Math.ceil((questionCount * SECONDS_PER_QUESTION) / 60));
}

/** Bengali digits helper for labels. */
export function toBnNumber(value: number | string): string {
  const digits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(value).replace(/\d/g, (d) => digits[Number(d)]);
}
