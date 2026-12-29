import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, FolderTree, Search, X } from "lucide-react";
import type { ChapterRow, PaperRow, SubjectRow } from "@/hooks/useCurriculum";

interface Props {
  chapters: ChapterRow[];
  papers: PaperRow[];
  subjectRows: SubjectRow[];
  value: string;
  onChange: (chapterId: string) => void;
  label?: string;
}

interface Option {
  id: string;
  chapter: string;
  paper: string;
  subject: string;
  full: string;
}

/** Searchable chapter (folder) picker. Typing filters by subject, paper or chapter name. */
const SearchableChapterSelect = ({ chapters, papers, subjectRows, value, onChange, label = "অধ্যায় (ফোল্ডার)" }: Props) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);

  const options = useMemo<Option[]>(() => {
    const subjectName = new Map(subjectRows.map((s) => [s.id, s.name]));
    const paperMap = new Map(papers.map((p) => [p.id, p]));
    return chapters.map((c) => {
      const paper = paperMap.get(c.paper_id);
      const subject = paper ? subjectName.get(paper.subject_id) || "" : "";
      const paperName = paper?.name || "";
      return {
        id: c.id,
        chapter: c.name,
        paper: paperName,
        subject,
        full: [subject, paperName, c.name].filter(Boolean).join(" › "),
      };
    });
  }, [chapters, papers, subjectRows]);

  const selected = options.find((o) => o.id === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.chapter.toLowerCase().includes(q) ||
        o.paper.toLowerCase().includes(q) ||
        o.subject.toLowerCase().includes(q) ||
        o.full.toLowerCase().includes(q),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery("");
  };

  return (
    <div className="relative" ref={wrapRef}>
      <p className="text-xs font-medium mb-1.5">{label}</p>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="w-full glass-strong rounded-xl px-3 py-2.5 text-sm text-left flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-primary/30"
      >
        <FolderTree size={15} className="text-primary shrink-0" />
        <span className={`flex-1 truncate ${selected ? "" : "text-muted-foreground"}`}>
          {selected ? selected.full : "অধ্যায় ছাড়া"}
        </span>
        <ChevronDown size={16} className={`text-muted-foreground shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute z-50 mt-2 w-full rounded-2xl border border-border bg-card shadow-2xl overflow-hidden animate-fade-in">
          <div className="p-2 border-b border-border">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="অধ্যায় / বিষয় / পত্র খুঁজুন..."
                className="w-full glass-strong rounded-lg pl-8 pr-8 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/30"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="খোঁজ মুছুন"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto p-1">
            <button
              type="button"
              onClick={() => pick("")}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 hover:bg-muted/70 transition-colors ${
                !value ? "text-primary font-medium" : "text-muted-foreground"
              }`}
            >
              <FolderTree size={14} className="shrink-0" />
              <span className="flex-1">অধ্যায় ছাড়া</span>
              {!value && <Check size={14} className="text-primary shrink-0" />}
            </button>

            {filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">কোনো অধ্যায় পাওয়া যায়নি</p>
            ) : (
              filtered.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => pick(o.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-muted/70 transition-colors ${
                    value === o.id ? "text-primary font-medium" : ""
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span className="flex-1 min-w-0">
                      <span className="block font-medium leading-snug">{o.chapter}</span>
                      {(o.subject || o.paper) && (
                        <span className="block text-[11px] text-muted-foreground truncate">
                          {[o.subject, o.paper].filter(Boolean).join(" › ")}
                        </span>
                      )}
                    </span>
                    {value === o.id && <Check size={14} className="text-primary shrink-0 mt-0.5" />}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchableChapterSelect;
