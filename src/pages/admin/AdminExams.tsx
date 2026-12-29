import { useEffect, useMemo, useState, lazy, Suspense } from "react";
import { useExamsWithQuestions, useSections, useDeleteExam, useUpdateExamField, useUpsertExam } from "@/hooks/useSupabaseData";
import { useSubjectRows } from "@/hooks/useCurriculum";
import { Exam, Question } from "@/lib/types";
import { Eye, EyeOff, Trash2, FolderOpen, Pencil, Lock, BookOpen, X, Check, Layers, Crown, ChevronLeft, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import QuestionEditor from "@/components/QuestionEditor";
const ExamPdfExporter = lazy(() => import("@/components/ExamPdfExporter"));
import { FileDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchExamById } from "@/lib/api";

const UNASSIGNED_FOLDER = "__unassigned__";
const UNASSIGNED_LABEL = "সব আনসিলেক্টেড পরীক্ষা";

const latestFirst = (a: Exam, b: Exam) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
const folderKeyOf = (exam: Exam) => (exam.subject || "").trim() || UNASSIGNED_FOLDER;

const AdminExams = () => {
  const { data: exams = [], isLoading, isError: examsError, refetch: refetchExams } = useExamsWithQuestions();
  const { data: sections = [] } = useSections();
  const { data: subjectRows = [] } = useSubjectRows();
  const deleteExamMut = useDeleteExam();
  const updateFieldMut = useUpdateExamField();
  const upsertExam = useUpsertExam();
  const { toast } = useToast();
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [editingMandatory, setEditingMandatory] = useState<string | null>(null);
  const [editingRanges, setEditingRanges] = useState<string | null>(null);
  const [pdfExam, setPdfExam] = useState<Exam | null>(null);
  const [rangeInputs, setRangeInputs] = useState<Record<string, { from: number; to: number; subject: string }[]>>({});
  const [premiumExam, setPremiumExam] = useState<Exam | null>(null);
  const [premiumBatches, setPremiumBatches] = useState<{ id: string; name: string }[]>([]);
  const [examPremiumMap, setExamPremiumMap] = useState<Record<string, string[]>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);
  const [activeFolder, setActiveFolder] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [{ data: pb }, { data: epb }] = await Promise.all([
        supabase.from("premium_batches").select("id,name").order("name"),
        supabase.from("exam_premium_batches").select("exam_id,premium_batch_id"),
      ]);
      setPremiumBatches((pb || []) as any);
      const m: Record<string, string[]> = {};
      (epb || []).forEach((r: any) => {
        m[r.exam_id] = [...(m[r.exam_id] || []), r.premium_batch_id];
      });
      setExamPremiumMap(m);
    })();
  }, [premiumExam?.id]);

  const togglePremiumBatchOnExam = async (examId: string, batchId: string) => {
    const current = examPremiumMap[examId] || [];
    if (current.includes(batchId)) {
      await supabase.from("exam_premium_batches").delete().eq("exam_id", examId).eq("premium_batch_id", batchId);
      setExamPremiumMap((m) => ({ ...m, [examId]: (m[examId] || []).filter((x) => x !== batchId) }));
    } else {
      await supabase.from("exam_premium_batches").insert({ exam_id: examId, premium_batch_id: batchId });
      setExamPremiumMap((m) => ({ ...m, [examId]: [...(m[examId] || []), batchId] }));
    }
  };

  // Subject folders: one folder per subject + one folder for exams without a subject.
  // Inside every folder exams are ordered by latest first.
  const folders = useMemo(() => {
    const map = new Map<string, Exam[]>();
    [...exams].sort(latestFirst).forEach((exam) => {
      const key = folderKeyOf(exam);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(exam);
    });
    return Array.from(map.entries())
      .map(([name, items]) => ({
        name,
        items,
        count: items.length,
        latest: items[0]?.createdAt || "",
      }))
      .sort((a, b) => {
        if (a.name === UNASSIGNED_FOLDER) return 1;
        if (b.name === UNASSIGNED_FOLDER) return -1;
        return a.name.localeCompare(b.name, "bn");
      });
  }, [exams]);

  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    subjectRows.forEach((s) => { if (s.name?.trim()) set.add(s.name.trim()); });
    exams.forEach((e) => { if (e.subject?.trim()) set.add(e.subject.trim()); });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "bn"));
  }, [subjectRows, exams]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const filteredExams = useMemo(() => {
    if (!isSearching) return [];
    return [...exams]
      .filter((e) =>
        e.title.toLowerCase().includes(normalizedQuery) ||
        (e.subject || "").toLowerCase().includes(normalizedQuery),
      )
      .sort(latestFirst);
  }, [exams, normalizedQuery, isSearching]);

  const activeFolderData = activeFolder ? folders.find((f) => f.name === activeFolder) : undefined;
  // If the open folder no longer has exams (for example after moving all exams), go back to the folder list.
  useEffect(() => {
    if (activeFolder && !activeFolderData) setActiveFolder(null);
  }, [activeFolder, activeFolderData]);

  const folderTitle = (name: string) => (name === UNASSIGNED_FOLDER ? UNASSIGNED_LABEL : name);

  const openQuestionEditor = async (exam: Exam) => {
    setLoadingEditId(exam.id);
    try {
      const completeExam = await fetchExamById(exam.id);
      if (!completeExam) throw new Error("পরীক্ষাটি পাওয়া যায়নি");
      setEditingExam(completeExam);
    } catch (error) {
      toast({
        title: "প্রশ্ন লোড করা যায়নি",
        description: error instanceof Error ? error.message : "আবার চেষ্টা করুন",
        variant: "destructive",
      });
    } finally {
      setLoadingEditId(null);
    }
  };

  const togglePublish = (examId: string, current: boolean) => {
    updateFieldMut.mutate({ id: examId, field: "published", value: !current }, {
      onSuccess: () => toast({ title: current ? "অপ্রকাশিত হয়েছে" : "প্রকাশিত হয়েছে" }),
    });
  };

  const deleteExam = (examId: string) => {
    deleteExamMut.mutate(examId, {
      onSuccess: () => toast({ title: "পরীক্ষা মুছে ফেলা হয়েছে" }),
    });
  };

  const assignSection = (examId: string, sectionId: string) => {
    updateFieldMut.mutate({ id: examId, field: "sectionId", value: sectionId || null }, {
      onSuccess: () => toast({ title: "সেকশন আপডেট হয়েছে" }),
    });
  };

  const moveToSubjectFolder = (examId: string, subject: string) => {
    updateFieldMut.mutate({ id: examId, field: "subject", value: subject }, {
      onSuccess: () => toast({ title: "সাবজেক্ট ফোল্ডার আপডেট হয়েছে" }),
    });
  };

  const getExamSubjects = (exam: Exam) => {
    return [...new Set(exam.questions.map((q) => q.section).filter(Boolean))];
  };

  const toggleMandatorySubject = (exam: Exam, subject: string) => {
    const current = exam.mandatorySubjects || [];
    const updated = current.includes(subject)
      ? current.filter((s) => s !== subject)
      : [...current, subject];

    const updatedExam = { ...exam, mandatorySubjects: updated };
    upsertExam.mutate(updatedExam, {
      onSuccess: () => toast({ title: "বাধ্যতামূলক বিষয় আপডেট হয়েছে" }),
    });
  };

  // Initialize range inputs from existing question sections
  const initRangeInputs = (exam: Exam) => {
    const ranges: { from: number; to: number; subject: string }[] = [];

    let currentSubject = "";
    let rangeStart = 0;
    exam.questions.forEach((q, i) => {
      if (q.section !== currentSubject) {
        if (currentSubject && i > 0) {
          ranges.push({ from: rangeStart + 1, to: i, subject: currentSubject });
        }
        currentSubject = q.section;
        rangeStart = i;
      }
    });
    if (currentSubject) {
      ranges.push({ from: rangeStart + 1, to: exam.questions.length, subject: currentSubject });
    }

    if (ranges.length === 0) {
      ranges.push({ from: 1, to: exam.questions.length, subject: "" });
    }

    setRangeInputs((prev) => ({ ...prev, [exam.id]: ranges }));
  };

  const addRange = (examId: string) => {
    setRangeInputs((prev) => ({
      ...prev,
      [examId]: [...(prev[examId] || []), { from: 1, to: 1, subject: "" }],
    }));
  };

  const removeRange = (examId: string, idx: number) => {
    setRangeInputs((prev) => ({
      ...prev,
      [examId]: (prev[examId] || []).filter((_, i) => i !== idx),
    }));
  };

  const updateRange = (examId: string, idx: number, field: string, value: string | number) => {
    setRangeInputs((prev) => ({
      ...prev,
      [examId]: (prev[examId] || []).map((r, i) => i === idx ? { ...r, [field]: value } : r),
    }));
  };

  const applyRanges = (exam: Exam) => {
    const ranges = rangeInputs[exam.id] || [];
    if (ranges.length === 0) return;

    for (const r of ranges) {
      if (!r.subject.trim()) {
        toast({ title: "ত্রুটি", description: "সব রেঞ্জে বিষয়ের নাম দিন", variant: "destructive" });
        return;
      }
      if (r.from < 1 || r.to > exam.questions.length || r.from > r.to) {
        toast({ title: "ত্রুটি", description: `রেঞ্জ ${r.from}-${r.to} সঠিক নয় (মোট ${exam.questions.length} প্রশ্ন)`, variant: "destructive" });
        return;
      }
    }

    const updatedQuestions = [...exam.questions];
    ranges.forEach((r) => {
      for (let i = r.from - 1; i < r.to && i < updatedQuestions.length; i++) {
        updatedQuestions[i] = { ...updatedQuestions[i], section: r.subject.trim() };
      }
    });

    const updatedExam = { ...exam, questions: updatedQuestions };
    upsertExam.mutate(updatedExam, {
      onSuccess: () => {
        toast({ title: "বিষয় রেঞ্জ আপডেট হয়েছে!" });
        setEditingRanges(null);
      },
    });
  };

  const renderExamCard = (e: Exam) => {
    const section = sections.find((s) => s.id === e.sectionId);
    const examSubjects = getExamSubjects(e);
    const hasMultipleSubjects = examSubjects.length > 1;
    const isEditingMandatory = editingMandatory === e.id;

    return (
      <div key={e.id} className="glass-card-static p-3 sm:p-4 flex flex-col gap-2.5 min-w-0">
        {/* Title + publish status: status is a clear tap button */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm leading-snug break-words">{e.title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5 break-words">
              {e.subject || "সাবজেক্ট ছাড়া"} • {e.questionCount || e.questions.length} প্রশ্ন • {e.createdAt}
              {section && <span className="text-primary"> • {section.name}</span>}
            </p>
            {hasMultipleSubjects && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {examSubjects.map((s) => (
                  <span key={s} className={`text-[10px] px-2 py-0.5 rounded-full ${
                    (e.mandatorySubjects || []).includes(s)
                      ? "bg-primary/15 text-primary font-medium"
                      : "bg-muted text-muted-foreground"
                  }`}>
                    {(e.mandatorySubjects || []).includes(s) && " "}{s} ({e.questions.filter((q) => q.section === s).length})
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={() => togglePublish(e.id, e.published)}
            title={e.published ? "প্রকাশিত — আড়াল করতে ট্যাপ করুন" : "অপ্রকাশিত — প্রকাশ করতে ট্যাপ করুন"}
            className={`shrink-0 inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors ${
              e.published
                ? "bg-success/10 text-success border-success/30 hover:bg-success/15"
                : "bg-warning/10 text-warning border-warning/30 hover:bg-warning/15"
            }`}
          >
            {e.published ? <Eye size={13} /> : <EyeOff size={13} />}
            {e.published ? "প্রকাশিত" : "অপ্রকাশিত"}
          </button>
        </div>

        {/* Action buttons: wrap to a new line on small screens */}
        <div className="flex flex-wrap items-center gap-0.5 -ml-1.5">
          <button onClick={() => {
            if (editingRanges === e.id) { setEditingRanges(null); }
            else { setEditingRanges(e.id); initRangeInputs(e); }
          }} className="p-2 rounded-lg hover:bg-accent/10 transition-colors" title="বিষয় রেঞ্জ">
            <Layers size={16} className={editingRanges === e.id ? "text-primary" : "text-muted-foreground"} />
          </button>
          {hasMultipleSubjects && (
            <button onClick={() => setEditingMandatory(isEditingMandatory ? null : e.id)} className="p-2 rounded-lg hover:bg-accent/10 transition-colors" title="বাধ্যতামূলক বিষয়">
              <Lock size={16} className={isEditingMandatory ? "text-primary" : "text-muted-foreground"} />
            </button>
          )}
          <button onClick={() => openQuestionEditor(e)} disabled={loadingEditId === e.id} className="p-2 rounded-lg hover:bg-primary/10 transition-colors disabled:opacity-50" title="প্রশ্ন সম্পাদনা">
            <Pencil size={16} className={loadingEditId === e.id ? "text-muted-foreground animate-pulse" : "text-primary"} />
          </button>
          <button onClick={() => setPdfExam(e)} className="p-2 rounded-lg hover:bg-primary/10 transition-colors" title="PDF এক্সপোর্ট">
            <FileDown size={16} className="text-primary" />
          </button>
          <button onClick={() => setPremiumExam(premiumExam?.id === e.id ? null : e)} className="p-2 rounded-lg hover:bg-warning/10 transition-colors" title="প্রিমিয়াম ব্যাচ অ্যাক্সেস">
            <Crown size={16} className={(examPremiumMap[e.id]?.length || 0) > 0 ? "text-warning" : "text-muted-foreground"} />
          </button>
          <button onClick={() => deleteExam(e.id)} className="p-2 rounded-lg hover:bg-destructive/10 transition-colors" title="পরীক্ষা মুছুন">
            <Trash2 size={16} className="text-destructive" />
          </button>
        </div>

        {/* Subject folder + section selectors: stacked on phone, two columns wider */}
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FolderOpen size={14} className="text-muted-foreground shrink-0" />
            <select
              value={e.subject || ""}
              onChange={(ev) => moveToSubjectFolder(e.id, ev.target.value)}
              className="flex-1 min-w-0 w-full text-xs glass-strong rounded-lg px-2 py-1.5 focus:outline-none"
              title="সাবজেক্ট ফোল্ডার"
            >
              <option value="">{UNASSIGNED_LABEL}</option>
              {subjectOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
              {e.subject && !subjectOptions.includes(e.subject) && (
                <option value={e.subject}>{e.subject}</option>
              )}
            </select>
          </div>
          {sections.length > 0 && (
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen size={14} className="text-muted-foreground shrink-0" />
              <select
                value={e.sectionId || ""}
                onChange={(ev) => assignSection(e.id, ev.target.value)}
                className="flex-1 min-w-0 w-full text-xs glass-strong rounded-lg px-2 py-1.5 focus:outline-none"
                title="সেকশন"
              >
                <option value="">সেকশন নেই</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Mandatory subject editor */}
        {isEditingMandatory && hasMultipleSubjects && (
          <div className="mt-3 p-3 bg-accent/5 rounded-xl border border-accent/20">
            <p className="text-xs font-semibold mb-2"> বাধ্যতামূলক বিষয় নির্বাচন করুন:</p>
            <div className="flex flex-wrap gap-2">
              {examSubjects.map((s) => {
                const isMandatory = (e.mandatorySubjects || []).includes(s);
                return (
                  <button
                    key={s}
                    onClick={() => toggleMandatorySubject(e, s)}
                    className={`inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-full transition-all ${
                      isMandatory
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {isMandatory ? <Check size={12} /> : <X size={12} />}
                    {s}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-muted-foreground mt-2">বাধ্যতামূলক বিষয়গুলো স্টুডেন্টরা বাদ দিতে পারবে না</p>
          </div>
        )}

        {/* Subject range editor */}
        {editingRanges === e.id && (
          <div className="mt-3 p-3 bg-accent/5 rounded-xl border border-accent/20">
            <p className="text-xs font-semibold mb-2"> প্রশ্ন সিরিয়াল অনুযায়ী বিষয় ভাগ করুন (মোট {e.questions.length} প্রশ্ন)</p>
            <div className="space-y-2">
              {(rangeInputs[e.id] || []).map((r, ri) => (
                <div key={ri} className="flex items-center gap-2 flex-wrap">
                  <input
                    type="number" min={1} max={e.questions.length}
                    value={r.from}
                    onChange={(ev) => updateRange(e.id, ri, "from", Number(ev.target.value))}
                    className="w-16 glass-strong rounded-lg px-2 py-1.5 text-xs text-center focus:outline-none focus:ring-1 focus:ring-primary/30"
                    placeholder="থেকে"
                  />
                  <span className="text-xs text-muted-foreground">থেকে</span>
                  <input
                    type="number" min={1} max={e.questions.length}
                    value={r.to}
                    onChange={(ev) => updateRange(e.id, ri, "to", Number(ev.target.value))}
                    className="w-16 glass-strong rounded-lg px-2 py-1.5 text-xs text-center focus:outline-none focus:ring-1 focus:ring-primary/30"
                    placeholder="পর্যন্ত"
                  />
                  <span className="text-xs text-muted-foreground">→</span>
                  <input
                    value={r.subject}
                    onChange={(ev) => updateRange(e.id, ri, "subject", ev.target.value)}
                    className="flex-1 min-w-[100px] glass-strong rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary/30"
                    placeholder="বিষয়ের নাম"
                  />
                  <button onClick={() => removeRange(e.id, ri)} className="p-1 rounded hover:bg-destructive/10">
                    <X size={14} className="text-destructive" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2 mt-3">
              <button onClick={() => addRange(e.id)} className="text-xs px-3 py-1.5 rounded-lg bg-muted hover:bg-muted/80 transition-all">
                + রেঞ্জ যোগ করুন
              </button>
              <button onClick={() => applyRanges(e)} className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-all">
                 প্রয়োগ করুন
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground mt-2">
              উদাহরণ: ১-৩০ → পদার্থ, ৩১-৬০ → রসায়ন, ৬১-৯০ → জীববিজ্ঞান
            </p>
          </div>
        )}

        {premiumExam?.id === e.id && (
          <div className="mt-3 p-3 bg-warning/5 rounded-xl border border-warning/20">
            <p className="text-xs font-semibold mb-2 flex items-center gap-1.5"><Crown size={12} className="text-warning" /> প্রিমিয়াম ব্যাচ অ্যাক্সেস</p>
            <p className="text-[11px] text-muted-foreground mb-2">কোনো ব্যাচ সিলেক্ট না করলে সবাই দেখবে। সিলেক্ট করলে শুধু সেই ব্যাচের সদস্যরাই এই পরীক্ষা দিতে পারবে।</p>
            {premiumBatches.length === 0 ? (
              <p className="text-xs text-muted-foreground">আগে "প্রিমিয়াম ব্যাচ"পেজ থেকে ব্যাচ তৈরি করুন।</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {premiumBatches.map((b) => {
                  const on = (examPremiumMap[e.id] || []).includes(b.id);
                  return (
                    <button key={b.id} onClick={() => togglePremiumBatchOnExam(e.id, b.id)}
                      className={`text-xs px-3 py-1 rounded-full transition ${on ? "bg-warning text-warning-foreground" : "bg-muted text-muted-foreground"}`}>
                      {on && <Check size={10} className="inline mr-1" />}{b.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return <div className="animate-fade-in p-12 text-center text-muted-foreground">লোড হচ্ছে...</div>;
  }

  if (examsError && exams.length === 0) {
    return (
      <div className="animate-fade-in p-12 text-center text-muted-foreground space-y-3">
        <p>পরীক্ষা লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।</p>
        <button onClick={() => refetchExams()} className="px-4 py-2 rounded-lg text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-all">আবার চেষ্টা করুন</button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
        <div>
          {activeFolder && !isSearching ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveFolder(null)}
                className="p-2 rounded-lg glass-card-static hover:bg-muted transition-colors"
                title="সব ফোল্ডার দেখুন"
              >
                <ChevronLeft size={18} />
              </button>
              <h1 className="text-xl font-bold">{folderTitle(activeFolder)}</h1>
              <span className="text-xs text-muted-foreground">({activeFolderData?.count ?? 0}টি পরীক্ষা)</span>
            </div>
          ) : (
            <h1 className="text-xl font-bold"> পরীক্ষা ব্যবস্থাপনা</h1>
          )}
        </div>
        <div className="relative w-full md:w-72">
          <input
            type="text"
            placeholder="পরীক্ষার নাম দিয়ে খুঁজুন..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full glass-strong rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
      </div>

      {exams.length === 0 ? (
        <div className="glass-card-static p-12 text-center text-muted-foreground">কোনো পরীক্ষা নেই</div>
      ) : isSearching ? (
        <div>
          <p className="text-xs text-muted-foreground mb-3">"{searchQuery.trim()}" এর জন্য {filteredExams.length}টি পরীক্ষা পাওয়া গেছে</p>
          {filteredExams.length === 0 ? (
            <div className="glass-card-static p-12 text-center text-muted-foreground">কোনো পরীক্ষা পাওয়া যায়নি</div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
              {filteredExams.map(renderExamCard)}
            </div>
          )}
        </div>
      ) : activeFolder && activeFolderData ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
          {activeFolderData.items.map(renderExamCard)}
        </div>
      ) : (
        <div>
          <p className="text-xs text-muted-foreground mb-3">
            মোট {exams.length}টি পরীক্ষা • {folders.length}টি ফোল্ডার • সর্বশেষ আপডেট হওয়া পরীক্ষা আগে
          </p>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {folders.map((folder) => {
              const isUnassigned = folder.name === UNASSIGNED_FOLDER;
              return (
                <button
                  key={folder.name}
                  onClick={() => setActiveFolder(folder.name)}
                  className="glass-card-static p-3 sm:p-4 text-left hover:scale-[1.01] hover:border-primary/40 transition-all min-w-0"
                >
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 ${
                      isUnassigned ? "bg-warning/15 text-warning" : "bg-primary/10 text-primary"
                    }`}>
                      <FolderOpen size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm truncate">{folderTitle(folder.name)}</p>
                      <p className="text-[11px] sm:text-xs text-muted-foreground break-words">
                        {folder.count}টি পরীক্ষা{folder.latest ? ` • সর্বশেষ ${folder.latest}` : ""}
                      </p>
                    </div>
                    <ChevronRight size={16} className="text-muted-foreground shrink-0 hidden sm:block" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {editingExam && (
        <QuestionEditor exam={editingExam} onClose={() => setEditingExam(null)} onSaved={() => setEditingExam(null)} />
      )}
      {pdfExam && (
        <Suspense fallback={null}>
          <ExamPdfExporter exam={pdfExam} open={!!pdfExam} onClose={() => setPdfExam(null)} />
        </Suspense>
      )}
    </div>
  );
};

export default AdminExams;
