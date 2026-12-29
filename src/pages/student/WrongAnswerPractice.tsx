import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, List } from "lucide-react";
import type { ExamResult, Question, SubjectBreakdown } from "@/lib/types";
import ExamTimerBar from "@/components/ExamTimerBar";
import MathText from "@/components/MathText";
import QuestionReportButton from "@/components/QuestionReportButton";
import { isAnswerMatch, resolveCorrectOptionText } from "@/lib/answerUtils";
import { autoDurationMinutes, toBnNumber } from "@/lib/autoDuration";
import { goBackSafe } from "@/lib/navigation";
import type { WrongAnswerEntry } from "@/lib/api";

const STORAGE_KEY = "target_wrong_practice_entries";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const WrongAnswerPractice = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const stateEntries = (location.state as { entries?: WrongAnswerEntry[] } | null)?.entries;

  const entries = useMemo<WrongAnswerEntry[]>(() => {
    if (stateEntries && stateEntries.length) return stateEntries;
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as WrongAnswerEntry[];
    } catch { /* ignore */ }
    return [];
  }, [stateEntries]);

  useEffect(() => {
    if (stateEntries && stateEntries.length) {
      try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stateEntries)); } catch { /* ignore */ }
    }
  }, [stateEntries]);

  const questions = useMemo<Question[]>(() => {
    if (!entries.length) return [];
    const seen = new Set<string>();
    const unique = entries.filter((e) => {
      const key = e.questionId || `${e.examId}-${e.questionText}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return shuffle(unique.map((e) => ({
      id: e.questionId || `${e.examId}-${e.questionText}`,
      question: e.questionText,
      questionImage: e.questionImage,
      options: e.options || [],
      optionImages: e.optionImages,
      answer: e.correctAnswer,
      explanation: e.explanation || "",
      type: "mcq",
      section: e.section || "সাধারণ",
    })));
  }, [entries]);

  const totalSeconds = useMemo(() => autoDurationMinutes(questions.length) * 60, [questions.length]);
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showConfirm, setShowConfirm] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const questionsRef = useRef(questions);
  questionsRef.current = questions;
  const questionRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => { setTimeLeft(totalSeconds); }, [totalSeconds]);

  const subjects = useMemo(
    () => [...new Set(questions.map((q) => q.section || "সাধারণ"))],
    [questions],
  );

  const doSubmit = useCallback(() => {
    if (submitted) return;
    setSubmitted(true);
    const qs = questionsRef.current;
    const given = answersRef.current;
    let correct = 0, wrong = 0, skipped = 0;
    const stats: Record<string, { total: number; correct: number; wrong: number; skipped: number }> = {};
    qs.forEach((q) => {
      const subj = q.section || "সাধারণ";
      if (!stats[subj]) stats[subj] = { total: 0, correct: 0, wrong: 0, skipped: 0 };
      stats[subj].total++;
      const ua = given[q.id];
      if (!ua) { skipped++; stats[subj].skipped++; }
      else if (isAnswerMatch(ua, resolveCorrectOptionText(q))) { correct++; stats[subj].correct++; }
      else { wrong++; stats[subj].wrong++; }
    });
    const maxScore = qs.length;
    const percentage = maxScore > 0 ? Math.round((correct / maxScore) * 100) : 0;
    const subjectBreakdown: SubjectBreakdown[] = Object.entries(stats).map(([subject, s]) => ({
      subject,
      total: s.total,
      correct: s.correct,
      wrong: s.wrong,
      skipped: s.skipped,
      negativeMarks: 0,
      score: s.correct,
      maxScore: s.total,
      percentage: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
    }));
    const result: ExamResult = {
      examId: "wrong-bank",
      examTitle: "ভুল উত্তর ব্যাংক • অনুশীলন পরীক্ষা",
      totalQuestions: qs.length,
      correct,
      wrong,
      skipped,
      negativeMarks: 0,
      finalScore: correct,
      maxScore,
      percentage,
      answers: given,
      timestamp: new Date().toISOString(),
      subjectBreakdown,
    };
    navigate("/results", { state: { result, questions: qs, originalQuestions: qs, skipWrongSave: true } });
  }, [navigate, submitted]);

  const doSubmitRef = useRef(doSubmit);
  doSubmitRef.current = doSubmit;

  useEffect(() => {
    if (submitted) return;
    const t = setInterval(() => {
      setTimeLeft((p) => {
        if (p <= 1) {
          clearInterval(t);
          setTimeout(() => doSubmitRef.current(), 0);
          return 0;
        }
        return p - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [submitted]);

  if (!questions.length) {
    return (
      <div className="pt-24 pb-8 container max-w-xl min-h-screen text-center">
        <div className="glass-card-static p-10 space-y-3">
          <p className="text-muted-foreground">অনুশীলনের জন্য কোনো প্রশ্ন নির্বাচন করা হয়নি।</p>
          <button
            onClick={() => navigate("/wrong-answers")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary text-primary-foreground"
          >
            <ArrowLeft size={16} /> ভুল উত্তর ব্যাংকে ফিরুন
          </button>
        </div>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;
  const unansweredCount = questions.length - answeredCount;

  const selectAnswer = (qId: string, opt: string) => {
    if (answers[qId]) return;
    setAnswers((prev) => ({ ...prev, [qId]: opt }));
  };

  return (
    <div className="pt-20 pb-24 container max-w-3xl mx-auto animate-fade-in relative">
      <ExamTimerBar
        title="ভুল উত্তর ব্যাংক • অনুশীলন"
        timeLeft={timeLeft}
        answered={answeredCount}
        total={questions.length}
        subtitle={`${subjects.length}টি বিষয় • প্রতি প্রশ্নে ৩৬ সেকেন্ড`}
      />

      <div className="flex items-center justify-between gap-2 my-4">
        <button onClick={() => goBackSafe(navigate, "/wrong-answers")} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft size={14} /> ভুল ব্যাংকে ফিরুন
        </button>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock size={13} /> মোট সময় {toBnNumber(Math.ceil(totalSeconds / 60))} মিনিট
        </span>
      </div>

      <div className="space-y-4">
        {questions.map((q, i) => (
          <div
            key={q.id}
            ref={(el) => { questionRefs.current[i] = el; }}
            className="glass-card-static p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <p className="text-xs text-muted-foreground">
                প্রশ্ন {toBnNumber(i + 1)} / {toBnNumber(questions.length)}
                {subjects.length > 1 && q.section ? ` • ${q.section}` : ""}
              </p>
              <QuestionReportButton
                questionId={q.id}
                examId="wrong-bank"
                examTitle="ভুল উত্তর ব্যাংক"
                examKind="practice"
                questionNumber={i + 1}
                totalQuestions={questions.length}
                questionText={q.question}
                section={q.section}
              />
            </div>
            <h3 className="text-base font-semibold mb-2">
              <MathText text={q.question} />
            </h3>
            {q.questionImage && (
              <img src={q.questionImage} alt="" className="max-w-full max-h-60 rounded-lg border border-border mb-4 object-contain" />
            )}
            <div className="space-y-2.5">
              {q.options.map((opt, oi) => (
                <button
                  key={oi}
                  onClick={() => selectAnswer(q.id, opt)}
                  disabled={!!answers[q.id]}
                  className={`w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-all border flex items-start gap-3 ${
                    answers[q.id] === opt
                      ? "bg-primary/10 border-primary text-primary ring-1 ring-primary/30"
                      : answers[q.id]
                      ? "border-border opacity-50 cursor-not-allowed"
                      : "border-border hover:border-primary/30 hover:bg-primary/5"
                  }`}
                >
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-muted text-xs mr-0 flex-shrink-0">
                    {String.fromCharCode(65 + oi)}
                  </span>
                  <span className="flex-1">
                    <MathText text={opt} />
                  </span>
                  {answers[q.id] === opt && <CheckCircle2 size={16} className="text-primary shrink-0" />}
                  {q.optionImages?.[oi] && (
                    <img src={q.optionImages[oi]!} alt="" className="mt-2 max-h-24 rounded-lg border border-border object-contain" />
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {createPortal(
        <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 9998 }} className="bg-card/90 backdrop-blur-2xl border-t border-border p-3">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
            <button
              onClick={() => setShowPalette(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-muted hover:bg-muted/80 transition-all"
            >
              <List size={16} /> প্রশ্ন তালিকা
            </button>
            <button
              onClick={() => setShowConfirm(true)}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-all active:scale-[0.98]"
            >
              জমা দিন
            </button>
          </div>
        </div>,
        document.body,
      )}

      {showPalette && createPortal(
        <div style={{ position: "fixed", inset: 0, zIndex: 10000 }} className="flex items-center justify-center bg-background/60 backdrop-blur-sm p-4" onClick={() => setShowPalette(false)}>
          <div className="bg-card rounded-2xl p-5 w-full max-w-sm shadow-2xl border border-border animate-fade-in max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold text-sm mb-3">প্রশ্ন তালিকা</h3>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, i) => (
                <button
                  key={q.id}
                  onClick={() => { questionRefs.current[i]?.scrollIntoView({ behavior: "smooth", block: "center" }); setShowPalette(false); }}
                  className={`w-10 h-10 rounded-lg text-xs font-medium transition-all ${
                    answers[q.id] ? "bg-success/20 text-success border border-success/30" : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  {toBnNumber(i + 1)}
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body,
      )}

      {showConfirm && createPortal(
        <div style={{ position: "fixed", inset: 0, zIndex: 10000 }} className="flex items-center justify-center bg-background/60 backdrop-blur-sm p-4" onClick={() => setShowConfirm(false)}>
          <div className="bg-card rounded-2xl p-6 w-full max-w-sm shadow-2xl border border-border animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle size={20} className="text-warning" />
              <h3 className="font-semibold text-sm">পরীক্ষা জমা দিন</h3>
            </div>
            <div className="space-y-2 mb-5 text-sm">
              <div className="flex justify-between p-2 rounded-lg bg-muted"><span className="text-muted-foreground">মোট প্রশ্ন</span><span className="font-semibold">{toBnNumber(questions.length)}</span></div>
              <div className="flex justify-between p-2 rounded-lg bg-success/10"><span className="text-success">উত্তর দেওয়া</span><span className="font-semibold text-success">{toBnNumber(answeredCount)}</span></div>
              <div className="flex justify-between p-2 rounded-lg bg-destructive/10"><span className="text-destructive">বাকি আছে</span><span className="font-semibold text-destructive">{toBnNumber(unansweredCount)}</span></div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowConfirm(false)} className="flex-1 py-2.5 rounded-xl text-sm font-medium border border-border hover:bg-muted transition-all">ফিরে যান</button>
              <button onClick={doSubmit} className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-all">জমা দিন</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
};

export default WrongAnswerPractice;
