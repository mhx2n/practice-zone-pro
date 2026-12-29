import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchWrongAnswers, deleteWrongAnswersByExam, WrongAnswerEntry } from "@/lib/api";
import { CheckCircle2, XCircle, Trash2, ArrowLeft, ChevronDown, ChevronUp, BookX, CheckSquare, Square, Play, Clock, FolderOpen, Layers, Check, ListChecks } from "lucide-react";
import { isAnswerMatch } from "@/lib/answerUtils";
import MathText from "@/components/MathText";
import QuestionReportButton from "@/components/QuestionReportButton";
import { autoDurationMinutes, toBnNumber } from "@/lib/autoDuration";
import { goBackSafe } from "@/lib/navigation";

const UNGROUPED = "সাধারণ";

const WrongAnswersBank = () => {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<WrongAnswerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedExam, setExpandedExam] = useState<string | null>(null);
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [initializedSubjects, setInitializedSubjects] = useState(false);
  const [limitMode, setLimitMode] = useState<"all" | "10" | "20" | "30" | "50" | "custom">("all");
  const [customLimit, setCustomLimit] = useState("");

  const load = () => {
    setLoading(true);
    fetchWrongAnswers().then(setEntries).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  // Group by subject across all exams
  const subjectEntries = useMemo(() => {
    const map: Record<string, WrongAnswerEntry[]> = {};
    entries.forEach((e) => {
      const subj = (e.section || "").trim() || UNGROUPED;
      if (!map[subj]) map[subj] = [];
      map[subj].push(e);
    });
    return map;
  }, [entries]);

  const subjectNames = useMemo(
    () => Object.keys(subjectEntries).sort((a, b) => a.localeCompare(b, "bn")),
    [subjectEntries],
  );

  // Select every subject by default once data arrives
  useEffect(() => {
    if (!initializedSubjects && subjectNames.length > 0) {
      setSelectedSubjects(subjectNames);
      setInitializedSubjects(true);
    }
  }, [subjectNames, initializedSubjects]);

  // Group by exam → subject (for the detailed review list)
  const grouped = useMemo(() => entries.reduce<Record<string, {
    title: string;
    examId: string;
    subjects: Record<string, WrongAnswerEntry[]>;
    total: number;
  }>>((acc, e) => {
    if (!acc[e.examId]) acc[e.examId] = { title: e.examTitle, examId: e.examId, subjects: {}, total: 0 };
    const subj = (e.section || "").trim() || UNGROUPED;
    if (!acc[e.examId].subjects[subj]) acc[e.examId].subjects[subj] = [];
    acc[e.examId].subjects[subj].push(e);
    acc[e.examId].total++;
    return acc;
  }, {}), [entries]);

  const toggleSubject = (name: string) => {
    setSelectedSubjects((prev) => prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]);
  };

  const allSelected = subjectNames.length > 0 && selectedSubjects.length === subjectNames.length;
  const toggleAllSubjects = () => setSelectedSubjects(allSelected ? [] : subjectNames);

  const pool = useMemo(() => {
    const seen = new Set<string>();
    const list: WrongAnswerEntry[] = [];
    selectedSubjects.forEach((subj) => {
      (subjectEntries[subj] || []).forEach((e) => {
        const key = e.questionId || `${e.examId}-${e.questionText}`;
        if (seen.has(key)) return;
        seen.add(key);
        list.push(e);
      });
    });
    return list;
  }, [selectedSubjects, subjectEntries]);

  const numericLimit = limitMode === "custom"
    ? Math.max(1, Number(customLimit) || 0)
    : limitMode === "all" ? pool.length : Number(limitMode);
  const questionCount = Math.min(pool.length, numericLimit > 0 ? numericLimit : pool.length);

  const startPractice = () => {
    if (questionCount === 0) return;
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    navigate("/wrong-answers/practice", { state: { entries: shuffled.slice(0, questionCount) } });
  };

  const handleDeleteExam = async (examId: string) => {
    await deleteWrongAnswersByExam(examId);
    load();
  };

  const toggleExam = (examId: string) => {
    setExpandedExam((prev) => prev === examId ? null : examId);
    setExpandedSubject(null);
  };

  const toggleSubjectExpand = (key: string) => {
    setExpandedSubject((prev) => prev === key ? null : key);
  };

  if (loading) {
    return <div className="pt-24 pb-8 container animate-fade-in text-center text-muted-foreground">লোড হচ্ছে...</div>;
  }

  return (
    <div className="pt-24 pb-8 container max-w-5xl mx-auto animate-fade-in px-3 sm:px-4">
      <div className="flex items-center gap-3 mb-5">
        <button
          onClick={() => goBackSafe(navigate, "/")}
          className="w-9 h-9 rounded-xl glass-strong flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          aria-label="ফিরে যান"
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-lg sm:text-xl font-bold flex items-center gap-2">
          <span className="w-9 h-9 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center"><BookX size={18} /></span>
          ভুল উত্তর ব্যাংক
        </h1>
      </div>

      {entries.length === 0 ? (
        <div className="glass-card-static p-10 sm:p-12 text-center text-muted-foreground">
          কোনো ভুল উত্তর সংরক্ষিত নেই
          <br />
          <Link to="/exams" className="text-primary text-sm mt-2 inline-block font-semibold">পরীক্ষা দিন</Link>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Overall summary */}
          <div className="glass-card-static p-4 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center"><ListChecks size={18} /></span>
              <div>
                <p className="text-sm font-bold">মোট {toBnNumber(entries.length)}টি ভুল উত্তর</p>
                <p className="text-[11px] text-muted-foreground">{toBnNumber(Object.keys(grouped).length)}টি পরীক্ষা • {toBnNumber(subjectNames.length)}টি বিষয়</p>
              </div>
            </div>
          </div>

          {/* Subject selection + practice panel */}
          <div className="glass-card-static p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Layers size={16} /></span>
                বিষয় অনুযায়ী ভুল প্রশ্ন
              </h2>
              <button
                onClick={toggleAllSubjects}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
              >
                {allSelected ? <CheckSquare size={13} /> : <Square size={13} />}
                {allSelected ? "সব বাদ দিন" : "সব নির্বাচন"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {subjectNames.map((subj) => {
                const isOn = selectedSubjects.includes(subj);
                const count = subjectEntries[subj].length;
                return (
                  <button
                    key={subj}
                    onClick={() => toggleSubject(subj)}
                    className={`text-left rounded-2xl border p-3 transition-all active:scale-[0.98] ${
                      isOn
                        ? "border-primary/40 bg-primary/5 shadow-sm"
                        : "border-border bg-card hover:border-primary/20"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isOn ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      }`}>
                        {isOn ? <Check size={13} /> : <FolderOpen size={13} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs sm:text-sm font-semibold leading-snug line-clamp-2 ${isOn ? "text-primary" : "text-foreground"}`}>{subj}</p>
                        <p className="text-[11px] text-muted-foreground mt-1">{toBnNumber(count)}টি ভুল প্রশ্ন</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-border/60 pt-4 space-y-3">
              <p className="text-xs font-medium flex items-center gap-1.5">
                <Clock size={13} className="text-primary" /> কয়টি প্রশ্ন দিয়ে অনুশীলন করবেন?
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  { key: "all", label: "সব" },
                  { key: "10", label: "১০" },
                  { key: "20", label: "২০" },
                  { key: "30", label: "৩০" },
                  { key: "50", label: "৫০" },
                ] as const).map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setLimitMode(opt.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      limitMode === opt.key ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, pool.length)}
                  placeholder="কাস্টম"
                  value={customLimit}
                  onChange={(e) => { setCustomLimit(e.target.value); setLimitMode("custom"); }}
                  className="w-24 glass-strong rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="rounded-xl bg-accent/10 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                <p>
                  নির্বাচিত: <strong>{toBnNumber(selectedSubjects.length)}</strong>টি বিষয় • প্রশ্ন: <strong>{toBnNumber(questionCount)}</strong>টি
                </p>
                <p className="text-muted-foreground inline-flex items-center gap-1">
                  <Clock size={12} /> সময়: প্রায় {toBnNumber(autoDurationMinutes(questionCount))} মিনিট (প্রতি প্রশ্নে ৩৬ সেকেন্ড)
                </p>
              </div>

              <button
                onClick={startPractice}
                disabled={questionCount === 0}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all active:scale-[0.99]"
              >
                <Play size={16} /> নির্বাচিত ভুল প্রশ্নে পরীক্ষা দিন ({toBnNumber(questionCount)}টি)
              </button>
            </div>
          </div>

          {/* Exam groups (detailed review) */}
          <div>
            <h2 className="text-sm sm:text-base font-bold mb-3 flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><FolderOpen size={16} /></span>
              পরীক্ষা অনুযায়ী ভুল উত্তর
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              {Object.values(grouped).map((group) => {
                const isExamOpen = expandedExam === group.examId;
                const subjectCount = Object.keys(group.subjects).length;
                return (
                  <div key={group.examId} className={`glass-card-static overflow-hidden ${isExamOpen ? "sm:col-span-2" : ""}`}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleExam(group.examId)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleExam(group.examId); } }}
                      className="w-full flex items-center justify-between gap-2 p-3 sm:p-4 text-left hover:bg-muted/50 transition-colors cursor-pointer"
                    >
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm sm:text-base font-bold text-foreground line-clamp-2">{group.title}</h3>
                        <p className="text-[11px] sm:text-xs text-muted-foreground mt-1">
                          {toBnNumber(group.total)}টি ভুল • {toBnNumber(subjectCount)}টি বিষয়
                        </p>
                      </div>
                      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                        <button
                          onClick={(e) => { e.stopPropagation(); void handleDeleteExam(group.examId); }}
                          className="text-xs text-destructive hover:bg-destructive/10 rounded-lg flex items-center gap-1 p-1.5"
                          title="এই পরীক্ষার ভুল উত্তর মুছুন"
                        >
                          <Trash2 size={14} />
                        </button>
                        {isExamOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </div>
                    </div>

                    {isExamOpen && (
                      <div className="px-3 sm:px-4 pb-4 space-y-3 animate-fade-in">
                        {Object.entries(group.subjects).map(([subject, items]) => {
                          const subjectKey = `${group.examId}-${subject}`;
                          const isSubjOpen = expandedSubject === subjectKey;
                          return (
                            <div key={subjectKey} className="border border-border/50 rounded-xl overflow-hidden">
                              <button
                                onClick={() => toggleSubjectExpand(subjectKey)}
                                className="w-full flex items-center justify-between p-3 text-left hover:bg-muted/30 transition-colors"
                              >
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-bold bg-primary/10 text-primary px-3 py-1 rounded-full">{subject}</span>
                                  <span className="text-xs text-muted-foreground">{toBnNumber(items.length)}টি ভুল</span>
                                </div>
                                {isSubjOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                              </button>

                              {isSubjOpen && (
                                <div className="px-3 pb-3 space-y-3 animate-fade-in">
                                  {items.map((entry, i) => (
                                    <div key={entry.id || i} className="p-4 sm:p-5 border border-border/30 rounded-xl hover:border-primary/30 transition-colors bg-card">
                                      <div className="flex items-start justify-between gap-2 mb-3">
                                        <div className="flex-1 pr-2">
                                          <p className="text-[15px] sm:text-base font-semibold leading-[1.7]">
                                            <span className="text-muted-foreground mr-2 font-mono">{toBnNumber(i + 1)}.</span>
                                            <MathText text={entry.questionText} />
                                          </p>
                                        </div>
                                        <QuestionReportButton
                                          questionId={entry.questionId}
                                          examId={entry.examId}
                                          examTitle={entry.examTitle}
                                          examKind="practice"
                                          questionNumber={i + 1}
                                          totalQuestions={items.length}
                                          questionText={entry.questionText}
                                          section={entry.section}
                                          className="flex-shrink-0"
                                        />
                                      </div>
                                      {entry.questionImage && <img src={entry.questionImage} alt="প্রশ্নের ছবি" className="max-w-full max-h-48 rounded-xl border border-border/30 mb-3 object-contain shadow-sm" />}
                                      <div className="space-y-2 mb-3">
                                        {entry.options.map((opt, oi) => {
                                          const isCorrectOpt = isAnswerMatch(opt, entry.correctAnswer);
                                          const isUserOpt = isAnswerMatch(opt, entry.userAnswer);
                                          let cls = "border-border/30";
                                          if (isCorrectOpt) cls = "border-success bg-success/10";
                                          else if (isUserOpt) cls = "border-destructive bg-destructive/10";
                                          return (
                                            <div key={opt} className={`px-3.5 py-3 rounded-lg text-[15px] sm:text-base border ${cls} transition-colors`}>
                                              <div className="flex items-center gap-2.5">
                                                {isCorrectOpt && <CheckCircle2 size={18} className="text-success flex-shrink-0" />}
                                                {isUserOpt && !isCorrectOpt && <XCircle size={18} className="text-destructive flex-shrink-0" />}
                                                <MathText text={opt} className="leading-[1.7]" />
                                              </div>
                                              {entry.optionImages?.[oi] && <img src={entry.optionImages[oi]!} alt="" className="mt-2 max-h-20 rounded-lg border border-border/30 object-contain" />}
                                            </div>
                                          );
                                        })}
                                      </div>
                                      {entry.explanation && (
                                        <div className="text-[15px] sm:text-base bg-muted/50 rounded-lg p-3.5 sm:p-4 border border-border/30">
                                          <strong className="text-foreground">ব্যাখ্যা:</strong>
                                          <p className="mt-1.5 leading-[1.7] text-muted-foreground">
                                            <MathText text={entry.explanation} />
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WrongAnswersBank;
