import { useState, useEffect, useRef } from "react";
import { useSiteSettings, useSaveSiteSettings } from "@/hooks/useSupabaseData";
import { HomeSlide, SiteSettings } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { Save, Plus, Trash2, Bold, Italic, Link as LinkIcon, List, ChevronDown, ChevronRight, ImagePlus, ArrowUp, ArrowDown, Eye, EyeOff } from "lucide-react";
import { compressImage } from "@/lib/imageUtils";
import { defaultLabels } from "@/lib/labels";
import { linkifyHtml } from "@/lib/linkify";

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const RichEditor = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => {
  const editorRef = useRef<HTMLDivElement>(null);

  // Sync only when the value comes from outside (for example after loading settings).
  // While typing we do not rewrite the DOM, so the cursor never jumps.
  useEffect(() => {
    const el = editorRef.current;
    if (el && el.innerHTML !== (value || "")) el.innerHTML = value || "";
  }, [value]);

  const emit = () => { if (editorRef.current) onChange(editorRef.current.innerHTML); };
  const execCmd = (cmd: string, val?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    emit();
  };
  const insertLink = () => {
    const editor = editorRef.current;
    if (!editor) return;
    const selection = window.getSelection();
    const savedRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
    const inside = !!savedRange && editor.contains(savedRange.commonAncestorContainer);
    const selectedText = inside ? (savedRange?.toString() || "").trim() : "";
    const urlInput = prompt(selectedText ? `"${selectedText}" লেখাটিতে কোন লিংক বসবে? (URL দিন)` : "লিঙ্ক URL দিন:");
    if (!urlInput || !urlInput.trim()) return;
    const url = /^https?:\/\//i.test(urlInput.trim()) ? urlInput.trim() : `https://${urlInput.trim()}`;
    editor.focus();
    if (savedRange) { selection?.removeAllRanges(); selection?.addRange(savedRange); }
    if (selectedText && !/^https?:\/\//i.test(selectedText)) {
      document.execCommand("createLink", false, url);
      editor.querySelectorAll("a").forEach((a) => {
        if (a.getAttribute("href") === url) {
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener noreferrer");
        }
      });
    } else {
      const linkText = prompt("লিংকে যে লেখা দেখাবে (খালি রাখলে URL দেখাবে):", selectedText || url);
      const text = (linkText || "").trim() || url;
      document.execCommand("insertHTML", false, `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(text)}</a>&nbsp;`);
    }
    emit();
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-semibold">{label}</label>
      <div className="border border-border rounded-xl overflow-hidden">
        <div className="flex items-center gap-1 p-2 border-b border-border bg-muted/30 flex-wrap">
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd("bold")} className="p-1.5 rounded hover:bg-muted transition-colors" title="বোল্ড"><Bold size={14} /></button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd("italic")} className="p-1.5 rounded hover:bg-muted transition-colors" title="ইটালিক"><Italic size={14} /></button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={insertLink} className="p-1.5 rounded hover:bg-muted transition-colors" title="লিংক বসান (Ctrl+K)"><LinkIcon size={14} /></button>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execCmd("insertUnorderedList")} className="p-1.5 rounded hover:bg-muted transition-colors" title="তালিকা"><List size={14} /></button>
          <select onMouseDown={(e) => e.stopPropagation()} onChange={(e) => { if (e.target.value) execCmd("fontSize", e.target.value); }} className="text-xs bg-transparent border border-border rounded px-1 py-1" defaultValue="">
            <option value="" disabled>সাইজ</option>
            <option value="1">ছোট</option>
            <option value="3">স্বাভাবিক</option>
            <option value="5">বড়</option>
            <option value="7">অনেক বড়</option>
          </select>
          <span className="text-[10px] text-muted-foreground ml-auto">লিংক: লেখা সিলেক্ট করে লিংক বাটন বা Ctrl+K</span>
        </div>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          className="p-3 min-h-[100px] text-sm focus:outline-none prose prose-sm max-w-none"
          onInput={emit}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); insertLink(); }
          }}
        />
      </div>
    </div>
  );
};

const labelGroups: { title: string; keys: string[] }[] = [
  { title: "নেভিগেশন", keys: ["navHome", "navExams", "navLive", "navResults", "navNotices", "navProfile", "navAbout"] },
  { title: "হোমপেজ", keys: ["searchPlaceholder", "ctaExams", "ctaResults", "statTotalExams", "statTotalQuestions", "statSubjects", "statPractice", "statNotices", "recentResults", "viewAll", "noticeBoard", "featuredExams", "allExams", "viewMore", "pinned", "wrongAnswersBank"] },
  { title: "পরীক্ষা", keys: ["examsPageTitle", "tabSections", "tabSubjects", "searchHint", "allSubjects", "diffAll", "diffEasy", "diffMedium", "diffHard", "noSections", "noExams", "examCount", "viewSection", "startExam", "questions", "minutes"] },
  { title: "ফুটার", keys: ["quickLinks", "contact", "allRightsReserved"] },
  { title: "অন্যান্য", keys: ["resultsTitle", "noticesTitle"] },
  { title: "লাইভ এক্সাম পেজ", keys: ["liveExamBadge", "liveExamHeroTitle", "liveExamHeroSubtitle", "liveExamStatNow", "liveExamStatUpcoming", "liveExamSectionLive", "liveExamSectionUpcoming", "liveExamEmptyTitle", "liveExamEmptySubtitle", "liveExamJoinNow", "liveExamWait", "liveExamJoining"] },
];

const AdminSiteSettings = () => {
  const { data: loadedSettings, isLoading } = useSiteSettings();
  const saveMut = useSaveSiteSettings();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const { toast } = useToast();

  useEffect(() => {
    if (loadedSettings && !settings) setSettings(loadedSettings);
  }, [loadedSettings]);

  if (isLoading || !settings) {
    return <div className="animate-fade-in p-12 text-center text-muted-foreground">লোড হচ্ছে...</div>;
  }

  const update = (key: keyof SiteSettings, value: any) => setSettings((prev) => prev ? { ...prev, [key]: value } : prev);

  const uiLabels = settings.uiLabels || {};
  const updateLabel = (key: string, val: string) => {
    const updated = { ...uiLabels, [key]: val };
    if (val === defaultLabels[key] || val === "") delete updated[key];
    update("uiLabels", updated);
  };

  const save = () => {
    // Make sure plain URLs inside the rich text fields become clickable links too.
    const prepared: SiteSettings = {
      ...settings,
      aboutContent: linkifyHtml(settings.aboutContent),
      featuresContent: linkifyHtml(settings.featuresContent),
      contactContent: linkifyHtml(settings.contactContent),
    };
    saveMut.mutate(prepared, {
      onSuccess: () => {
        setSettings(prepared);
        toast({ title: "সেটিংস সেভ হয়েছে " });
      },
    });
  };

  const addFooterLink = () => update("footerLinks", [...settings.footerLinks, { label: "", url: ""}]);
  const removeFooterLink = (i: number) => update("footerLinks", settings.footerLinks.filter((_, idx) => idx !== i));
  const updateFooterLink = (i: number, key: "label"| "url", val: string) => {
    const updated = [...settings.footerLinks]; updated[i] = { ...updated[i], [key]: val }; update("footerLinks", updated);
  };
  const addSocialLink = () => update("socialLinks", [...settings.socialLinks, { label: "", url: ""}]);
  const removeSocialLink = (i: number) => update("socialLinks", settings.socialLinks.filter((_, idx) => idx !== i));
  const updateSocialLink = (i: number, key: "label"| "url", val: string) => {
    const updated = [...settings.socialLinks]; updated[i] = { ...updated[i], [key]: val }; update("socialLinks", updated);
  };

  const toggleGroup = (title: string) => setOpenGroups((p) => ({ ...p, [title]: !p[title] }));

  // ===== Home slideshow =====
  const slides: HomeSlide[] = settings.homeSlideshow || [];
  const updateSlides = (next: HomeSlide[]) => update("homeSlideshow", next);
  const addSlide = () => updateSlides([
    ...slides,
    { id: crypto.randomUUID(), image: "", title: "", subtitle: "", link: "", active: true },
  ]);
  const updateSlide = (id: string, patch: Partial<HomeSlide>) =>
    updateSlides(slides.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const removeSlide = (id: string) => updateSlides(slides.filter((s) => s.id !== id));
  const moveSlide = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    [next[index], next[target]] = [next[target], next[index]];
    updateSlides(next);
  };
  const handleSlideImage = async (id: string, file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await compressImage(file, 1400, 800, 0.75, 220 * 1024);
      updateSlide(id, { image: dataUrl });
    } catch {
      toast({ title: "ছবি আপলোড করা যায়নি", description: "অন্য ছবি দিয়ে চেষ্টা করুন", variant: "destructive" });
    }
  };

  return (
    <div className="animate-fade-in w-full max-w-2xl mx-auto px-1">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-xl font-bold"> সাইট কাস্টমাইজ</h1>
        <button onClick={save} disabled={saveMut.isPending} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all">
          <Save size={16} /> সেভ করুন
        </button>
      </div>

      <div className="space-y-6">
        <div className="glass-card-static p-5 space-y-4">
          <h2 className="text-sm font-bold"> ব্র্যান্ড ও হিরো</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-sm font-semibold">ব্র্যান্ড নাম</label>
              <input value={settings.brandName} onChange={(e) => update("brandName", e.target.value)}
                placeholder="Target"
                className="w-full w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold">ব্র্যান্ড ইমোজি/লোগো</label>
              <input value={settings.brandEmoji} onChange={(e) => update("brandEmoji", e.target.value)}
                placeholder="🎯"
                className="w-full w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold">হিরো ট্যাগলাইন</label>
            <input value={settings.heroTagline} onChange={(e) => update("heroTagline", e.target.value)}
              className="w-full w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold">হিরো সাবটাইটেল</label>
            <input value={settings.heroSubtitle || ""} onChange={(e) => update("heroSubtitle", e.target.value)}
              placeholder="ঐচ্ছিক"
              className="w-full w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
        </div>

        <div className="glass-card-static p-5 space-y-3">
          <h2 className="text-sm font-bold"> পরীক্ষার অপশন</h2>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">ডিফিকাল্টি (সহজ / মাঝারি / কঠিন) দেখান</p>
              <p className="text-xs text-muted-foreground mt-0.5">বন্ধ করলে কোনো পেজে ড্রপডাউন এবং পরীক্ষার পাশে ডিফিকাল্টি ব্যাজ দেখাবে না।</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showDifficulty !== false}
              onClick={() => update("showDifficulty", settings.showDifficulty === false)}
              className={`relative w-12 h-7 rounded-full shrink-0 transition-colors ${settings.showDifficulty !== false ? "bg-primary" : "bg-muted-foreground/30"}`}
            >
              <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${settings.showDifficulty !== false ? "left-6" : "left-1"}`} />
            </button>
          </div>
        </div>

        <div className="glass-card-static p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold flex items-center gap-2"><ImagePlus size={16} className="text-primary" /> হোম পেজ স্লাইডশো</h2>
            <button onClick={addSlide} className="inline-flex items-center gap-1 text-xs font-semibold text-primary bg-primary/10 hover:bg-primary/20 px-3 py-1.5 rounded-lg transition-colors">
              <Plus size={14} /> ছবি যোগ করুন
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            একাধিক ছবি যোগ করুন। হোম পেজে সুন্দর স্লাইডশো হয়ে অটোমেটিক ঘুরে দেখাবে। ছবি আপলোড করলে অটো কমপ্রেস হবে।
          </p>
          {slides.length === 0 ? (
            <div className="border-2 border-dashed border-border rounded-xl p-6 text-center text-xs text-muted-foreground">
              এখনো কোনো স্লাইড নেই। উপরের "ছবি যোগ করুন" চাপুন।
            </div>
          ) : (
            <div className="space-y-3">
              {slides.map((slide, idx) => (
                <div key={slide.id} className="rounded-2xl border border-border p-3 space-y-2.5 bg-muted/20">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <span className="w-6 h-6 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-[11px]">{idx + 1}</span>
                      স্লাইড {idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => moveSlide(idx, -1)} disabled={idx === 0} className="p-1.5 rounded-lg hover:bg-muted disabled:opacity-30" title="উপরে তুলুন"><ArrowUp size={14} /></button>
                      <button onClick={() => moveSlide(idx, 1)} disabled={idx === slides.length - 1} className="p-1.5 rounded-lg hover:bg-muted disabled:opacity-30" title="নিচে নামান"><ArrowDown size={14} /></button>
                      <button onClick={() => updateSlide(slide.id, { active: slide.active === false ? true : false })} className="p-1.5 rounded-lg hover:bg-muted" title={slide.active === false ? "দেখানো হচ্ছে না" : "দেখানো হচ্ছে"}>
                        {slide.active === false ? <EyeOff size={14} className="text-muted-foreground" /> : <Eye size={14} className="text-success" />}
                      </button>
                      <button onClick={() => removeSlide(slide.id)} className="p-1.5 rounded-lg hover:bg-destructive/10" title="মুছুন"><Trash2 size={14} className="text-destructive" /></button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-3">
                    <label className="relative aspect-[16/10] rounded-xl border-2 border-dashed border-border overflow-hidden flex items-center justify-center cursor-pointer hover:border-primary/50 transition-colors bg-background">
                      {slide.image ? (
                        <img src={slide.image} alt={`স্লাইড ${idx + 1}`} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[11px] text-muted-foreground text-center px-2"><ImagePlus size={20} className="mx-auto mb-1 text-primary" /> ছবি আপলোড</span>
                      )}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => { void handleSlideImage(slide.id, e.target.files?.[0]); e.target.value = ""; }} />
                    </label>
                    <div className="space-y-2">
                      <input value={slide.title || ""} onChange={(e) => updateSlide(slide.id, { title: e.target.value })} placeholder="শিরোনাম (যেমন: নতুন ব্যাচ শুরু)"
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/30" />
                      <input value={slide.subtitle || ""} onChange={(e) => updateSlide(slide.id, { subtitle: e.target.value })} placeholder="ছোট বর্ণনা (ঐচ্ছিক)"
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/30" />
                      <input value={slide.link || ""} onChange={(e) => updateSlide(slide.id, { link: e.target.value })} placeholder="লিংক (ঐচ্ছিক): /exams বা https://..."
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/30" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card-static p-5 space-y-4">
          <h2 className="text-sm font-bold"> আমাদের সম্পর্কে পেজ</h2>
          <div className="space-y-2">
            <label className="text-sm font-semibold">শিরোনাম</label>
            <input value={settings.aboutTitle} onChange={(e) => update("aboutTitle", e.target.value)}
              className="w-full w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <RichEditor label="বিবরণ" value={settings.aboutContent} onChange={(v) => update("aboutContent", v)} />
          <div className="space-y-2">
            <label className="text-sm font-semibold">বৈশিষ্ট্য শিরোনাম</label>
            <input value={settings.featuresTitle} onChange={(e) => update("featuresTitle", e.target.value)}
              className="w-full w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <RichEditor label="বৈশিষ্ট্য তালিকা" value={settings.featuresContent} onChange={(v) => update("featuresContent", v)} />
          <div className="space-y-2">
            <label className="text-sm font-semibold">যোগাযোগ শিরোনাম</label>
            <input value={settings.contactTitle} onChange={(e) => update("contactTitle", e.target.value)}
              className="w-full w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <RichEditor label="যোগাযোগ তথ্য" value={settings.contactContent} onChange={(v) => update("contactContent", v)} />
        </div>

        <div className="glass-card-static p-5 space-y-4">
          <h2 className="text-sm font-bold"> ফুটার সেটিংস</h2>
          <div className="space-y-2">
            <label className="text-sm font-semibold">ফুটার বিবরণ</label>
            <input value={settings.footerDescription} onChange={(e) => update("footerDescription", e.target.value)}
              className="w-full w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-sm font-semibold">কপিরাইট সাল</label>
              <input
                placeholder={String(new Date().getFullYear())}
                value={settings.footerCopyrightYear || ""}
                onChange={(e) => update("footerCopyrightYear", e.target.value)}
                className="w-full w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              <p className="text-[11px] text-muted-foreground">খালি রাখলে স্বয়ংক্রিয়ভাবে বর্তমান সাল ব্যবহার হবে।</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold">কপিরাইট টেক্সট</label>
              <input
                placeholder="সকল স্বত্ব সংরক্ষিত"
                value={settings.footerCopyrightText || ""}
                onChange={(e) => update("footerCopyrightText", e.target.value)}
                className="w-full w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold">দ্রুত লিঙ্কসমূহ</label>
            {settings.footerLinks.map((link, i) => (
              <div key={i} className="flex gap-2 items-center">
                <input placeholder="লেবেল" value={link.label} onChange={(e) => updateFooterLink(i, "label", e.target.value)} className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none" />
                <input placeholder="URL (/exams)" value={link.url} onChange={(e) => updateFooterLink(i, "url", e.target.value)} className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none" />
                <button onClick={() => removeFooterLink(i)} className="p-2 hover:bg-destructive/10 rounded-lg"><Trash2 size={14} className="text-destructive" /></button>
              </div>
            ))}
            <button onClick={addFooterLink} className="inline-flex items-center gap-1 text-xs text-primary hover:underline"><Plus size={14} /> লিঙ্ক যোগ করুন</button>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold">সোশ্যাল লিঙ্কসমূহ</label>
            {settings.socialLinks.map((link, i) => (
              <div key={i} className="flex gap-2 items-center">
                <input placeholder="লেবেল (Telegram)" value={link.label} onChange={(e) => updateSocialLink(i, "label", e.target.value)} className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none" />
                <input placeholder="URL" value={link.url} onChange={(e) => updateSocialLink(i, "url", e.target.value)} className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none" />
                <button onClick={() => removeSocialLink(i)} className="p-2 hover:bg-destructive/10 rounded-lg"><Trash2 size={14} className="text-destructive" /></button>
              </div>
            ))}
            <button onClick={addSocialLink} className="inline-flex items-center gap-1 text-xs text-primary hover:underline"><Plus size={14} /> সোশ্যাল লিঙ্ক যোগ করুন</button>
          </div>
        </div>

        <div className="glass-card-static p-5 space-y-4">
          <button onClick={() => setLabelsOpen(!labelsOpen)} className="w-full flex items-center justify-between">
            <h2 className="text-sm font-bold"> সকল টেক্সট/লেবেল কাস্টমাইজ</h2>
            {labelsOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
          </button>
          {labelsOpen && (
            <div className="space-y-3 pt-2">
              <p className="text-xs text-muted-foreground">ওয়েবসাইটের সকল টেক্সট এখান থেকে পরিবর্তন করুন। খালি রাখলে ডিফল্ট ব্যবহার হবে।</p>
              {labelGroups.map((group) => (
                <div key={group.title} className="border border-border rounded-xl overflow-hidden">
                  <button onClick={() => toggleGroup(group.title)} className="w-full flex items-center justify-between p-3 bg-muted/30 hover:bg-muted/50 transition-colors">
                    <span className="text-sm font-semibold">{group.title}</span>
                    {openGroups[group.title] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                  {openGroups[group.title] && (
                    <div className="p-3 space-y-2">
                      {group.keys.map((key) => (
                        <div key={key} className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground w-32 shrink-0 truncate" title={key}>{key}</span>
                          <input value={uiLabels[key] || ""} placeholder={defaultLabels[key] || key} onChange={(e) => updateLabel(key, e.target.value)}
                            className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary/30" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 text-center">
        <button onClick={save} disabled={saveMut.isPending} className="inline-flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all">
          <Save size={16} /> সব সেভ করুন
        </button>
      </div>
    </div>
  );
};

export default AdminSiteSettings;
