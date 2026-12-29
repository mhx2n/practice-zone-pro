import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import type { ExamResult, Question, SiteSettings } from "@/lib/types";
import { resolveCorrectOptionText, isAnswerMatch } from "@/lib/answerUtils";
import { renderMathTextToHtml } from "@/components/MathText";
import { fetchExamById } from "@/lib/api";
import { useSiteSettingsContext } from "@/contexts/SiteSettingsContext";

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const BN_OPT = ["ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ"];
const toBn = (n: number | string) => String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
const escapeHtml = (text: string) =>
  String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const escapeAttr = escapeHtml;
const renderInline = (text: string) => renderMathTextToHtml(text || "");

function buildQuestionHtml(q: Question, idx: number, result: ExamResult): string {
  const userAns = result.answers?.[q.id] || "";
  const correct = resolveCorrectOptionText(q);
  const optionsHtml = (q.options || []).map((opt, i) => {
    const isCorrect = isAnswerMatch(opt, correct);
    const isUser = Boolean(userAns) && isAnswerMatch(opt, userAns);
    const cls = isCorrect ? "opt correct" : isUser ? "opt wrong" : "opt";
    const mark = isCorrect ? "✓" : isUser ? "✗" : "";
    return `
      <div class="${cls}">
        <span class="opt-lbl">${BN_OPT[i] || toBn(i + 1)})</span>
        <span class="opt-txt">${renderInline(opt)}${q.optionImages?.[i] ? `<img class="opt-img" src="${escapeAttr(q.optionImages[i] as string)}" alt="" />` : ""}</span>
        ${mark ? `<span class="opt-mark">${mark}</span>` : ""}
      </div>`;
  }).join("");

  const statusText = !userAns ? "উত্তর দেওয়া হয়নি" : isAnswerMatch(userAns, correct) ? "সঠিক" : "ভুল";
  const statusCls = !userAns ? "tag skipped" : isAnswerMatch(userAns, correct) ? "tag correct" : "tag wrong";

  return `
    <div class="q">
      <div class="q-head">
        <span class="q-num">${toBn(idx + 1)}.</span>
        <div class="q-text">${renderInline(q.question)}</div>
        <span class="${statusCls}">${statusText}</span>
      </div>
      ${q.questionImage ? `<img class="q-img" src="${escapeAttr(q.questionImage)}" alt="" />` : ""}
      <div class="opts">${optionsHtml}</div>
      <div class="ans-box">
        <div><b>আপনার উত্তর:</b> <span>${userAns ? renderInline(userAns) : "—"}</span></div>
        <div><b>সঠিক উত্তর:</b> <span>${renderInline(correct || "—")}</span></div>
        ${q.explanation ? `<div><b>ব্যাখ্যা:</b> <span>${renderInline(q.explanation)}</span></div>` : ""}
      </div>
    </div>`;
}

function buildResultDoc(result: ExamResult, questions: Question[], settings: SiteSettings): string {
  const pdfDefaults = (settings?.pdfDefaults || {}) as Record<string, any>;
  const primary = typeof pdfDefaults.primaryColor === "string" ? pdfDefaults.primaryColor : "#1e3a8a";
  const brand = settings?.brandName || "Target";
  const footerParts = pdfDefaults.footer
    ? [pdfDefaults.footer.left?.text, pdfDefaults.footer.center?.text, pdfDefaults.footer.right?.text].filter(Boolean)
    : [];
  const footerText = footerParts.join(" • ") || `${brand} — পরীক্ষার ফলাফল`;

  const dateText = new Date(result.timestamp).toLocaleString("bn-BD", {
    day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

  const subjectRows = (result.subjectBreakdown || []).map((sb) => `
    <tr>
      <td>${escapeHtml(sb.subject)}</td>
      <td>${toBn(sb.total)}</td>
      <td>${toBn(sb.correct)}</td>
      <td>${toBn(sb.wrong)}</td>
      <td>${toBn(sb.skipped)}</td>
      <td>${toBn(sb.percentage)}%</td>
    </tr>`).join("");

  const questionsHtml = questions.map((q, i) => buildQuestionHtml(q, i, result)).join("");

  return `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(result.examTitle)} — ফলাফল</title>
<style>
  @page { size: A4 portrait; margin: 14mm 12mm 16mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #0f172a; }
  body {
    font-family: "Noto Sans Bengali", "Hind Siliguri", "Segoe UI", sans-serif;
    font-size: 11.5px; line-height: 1.55;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .header { border: 1.5px solid ${primary}; border-radius: 12px; overflow: hidden; margin-bottom: 14px; }
  .header-top { background: ${primary}; color: #fff; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; }
  .brand { font-size: 16px; font-weight: 800; letter-spacing: .2px; }
  .doc-kind { font-size: 10.5px; opacity: .9; }
  .header-body { padding: 12px 16px; }
  .exam-title { font-size: 17px; font-weight: 800; margin: 0 0 4px; color: ${primary}; }
  .exam-meta { font-size: 10.5px; color: #475569; }
  .stats { display: flex; gap: 8px; margin: 12px 0 14px; }
  .stat { flex: 1; border: 1px solid #dbe3ee; border-radius: 10px; padding: 8px 6px; text-align: center; }
  .stat .val { font-size: 17px; font-weight: 800; }
  .stat .lbl { font-size: 10px; color: #64748b; }
  .stat.good .val { color: #15803d; }
  .stat.bad .val { color: #b91c1c; }
  .stat.main .val { color: ${primary}; }
  h2.sec { font-size: 12.5px; font-weight: 800; margin: 14px 0 8px; color: ${primary}; border-left: 4px solid ${primary}; padding-left: 8px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  th, td { border: 1px solid #dbe3ee; padding: 5px 8px; font-size: 10.5px; text-align: center; }
  th { background: #f1f5f9; font-weight: 700; }
  td:first-child, th:first-child { text-align: left; }
  .q { border: 1px solid #dbe3ee; border-radius: 10px; padding: 9px 11px; margin-bottom: 9px; page-break-inside: avoid; break-inside: avoid; }
  .q-head { display: flex; gap: 6px; align-items: flex-start; }
  .q-num { font-weight: 800; min-width: 22px; }
  .q-text { flex: 1; font-weight: 700; }
  .tag { font-size: 9.5px; font-weight: 700; padding: 1px 7px; border-radius: 999px; white-space: nowrap; }
  .tag.correct { background: #dcfce7; color: #15803d; }
  .tag.wrong { background: #fee2e2; color: #b91c1c; }
  .tag.skipped { background: #e2e8f0; color: #475569; }
  .q-img { max-height: 140px; max-width: 100%; display: block; margin: 6px 0; border-radius: 6px; }
  .opts { margin: 6px 0 0 28px; display: grid; gap: 4px; }
  .opt { position: relative; display: flex; gap: 6px; border: 1px solid #e2e8f0; border-radius: 7px; padding: 4px 8px; }
  .opt.correct { border-color: #86efac; background: #f0fdf4; }
  .opt.wrong { border-color: #fca5a5; background: #fef2f2; }
  .opt-lbl { font-weight: 700; color: #475569; }
  .opt-txt { flex: 1; }
  .opt-img { max-height: 70px; display: block; margin-top: 3px; }
  .opt-mark { font-weight: 800; }
  .opt.correct .opt-mark { color: #15803d; }
  .opt.wrong .opt-mark { color: #b91c1c; }
  .ans-box { margin: 7px 0 0 28px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 7px; padding: 6px 9px; font-size: 10.5px; display: grid; gap: 2px; }
  .ans-box b { color: ${primary}; }
  .katex { font-size: 1.05em; }
  .footer { margin-top: 14px; padding-top: 8px; border-top: 1px solid #cbd5e1; text-align: center; font-size: 10px; color: #64748b; }
  @media print { .q { break-inside: avoid; } }
</style>
</head>
<body>
  <div class="header">
    <div class="header-top">
      <span class="brand">${escapeHtml(brand)} ${escapeHtml(settings?.brandEmoji || "")}</span>
      <span class="doc-kind">পরীক্ষার ফলাফল ও সমাধান</span>
    </div>
    <div class="header-body">
      <h1 class="exam-title">${escapeHtml(result.examTitle)}</h1>
      <div class="exam-meta">তারিখ: ${escapeHtml(dateText)} ${pdfDefaults.subtitle ? `• ${escapeHtml(String(pdfDefaults.subtitle))}` : ""}</div>
    </div>
  </div>

  <div class="stats">
    <div class="stat main"><div class="val">${toBn(result.percentage)}%</div><div class="lbl">শতকরা</div></div>
    <div class="stat good"><div class="val">${toBn(result.correct)}</div><div class="lbl">সঠিক</div></div>
    <div class="stat bad"><div class="val">${toBn(result.wrong)}</div><div class="lbl">ভুল</div></div>
    <div class="stat"><div class="val">${toBn(result.skipped)}</div><div class="lbl">বাদ</div></div>
    <div class="stat"><div class="val">${toBn(Number(result.finalScore).toFixed(2))}/${toBn(result.maxScore)}</div><div class="lbl">স্কোর</div></div>
  </div>

  ${subjectRows ? `<h2 class="sec">বিষয়ভিত্তিক ফলাফল</h2>
  <table>
    <thead><tr><th>বিষয়</th><th>মোট</th><th>সঠিক</th><th>ভুল</th><th>বাদ</th><th>শতকরা</th></tr></thead>
    <tbody>${subjectRows}</tbody>
  </table>` : ""}

  ${questions.length ? `<h2 class="sec">প্রশ্ন ও সমাধান (${toBn(questions.length)}টি)</h2>${questionsHtml}` : ""}

  <div class="footer">${escapeHtml(footerText)}</div>
</body>
</html>`;
}

function openPrintWindow(docHtml: string) {
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) throw new Error("পপ-আপ ব্লক করা হয়েছে। ব্রাউজারের popup blocker বন্ধ করে আবার চেষ্টা করুন।");

  const katexHref = (() => {
    const link = document.querySelector('link[rel="stylesheet"][href*="katex"]') as HTMLLinkElement | null;
    return link?.href || "";
  })();
  const fontHrefs = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .map((l) => (l as HTMLLinkElement).href)
    .filter((h) => /noto.+bengali|hind.?siliguri|fonts\.googleapis|fonts\.gstatic/i.test(h));
  const extraHead = [
    katexHref ? `<link rel="stylesheet" href="${escapeAttr(katexHref)}" />` : "",
    ...fontHrefs.map((h) => `<link rel="stylesheet" href="${escapeAttr(h)}" />`),
  ].join("\n");
  const html = docHtml.replace("</head>", `${extraHead}\n</head>`);

  w.document.open();
  w.document.write(html);
  w.document.close();

  const trigger = async () => {
    try {
      const doc = w.document;
      const f = (doc as Document & { fonts?: { ready?: Promise<unknown> } }).fonts;
      if (f?.ready) await f.ready;
      await Promise.all(Array.from(doc.images).map((img) => new Promise<void>((resolve) => {
        if (img.complete && img.naturalWidth > 0) return resolve();
        img.onload = () => resolve();
        img.onerror = () => resolve();
        setTimeout(() => resolve(), 4000);
      })));
      await new Promise((r) => setTimeout(r, 150));
      w.focus();
      w.print();
    } catch (e) {
      console.error("result pdf print error", e);
    }
  };

  if (w.document.readyState === "complete") void trigger();
  else w.addEventListener("load", () => void trigger(), { once: true });
}

export async function downloadResultPdf(result: ExamResult, questions: Question[], settings: SiteSettings) {
  const html = buildResultDoc(result, questions, settings);
  openPrintWindow(html);
}

/** Button that opens the print / Save as PDF dialog for a result. */
const ResultPdfButton = ({
  result,
  questions,
  className,
  label = "PDF ডাউনলোড",
}: {
  result: ExamResult;
  questions?: Question[];
  className?: string;
  label?: string;
}) => {
  const settings = useSiteSettingsContext();
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      let qs = questions;
      if (!qs || qs.length === 0) {
        const exam = await fetchExamById(result.examId);
        qs = exam?.questions || [];
      }
      await downloadResultPdf(result, qs || [], settings);
    } catch (err) {
      alert(err instanceof Error ? err.message : "PDF তৈরি করা যায়নি");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className={
        className ||
        "inline-flex items-center justify-center gap-2 text-sm font-semibold rounded-xl px-4 py-3 bg-accent/10 border border-accent/30 hover:bg-accent/20 transition-all disabled:opacity-60"
      }
    >
      {busy ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
      {busy ? "তৈরি হচ্ছে..." : label}
    </button>
  );
};

export default ResultPdfButton;
