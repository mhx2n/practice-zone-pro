import { useParams, Link, useNavigate } from "react-router-dom";
import { useNotices } from "@/hooks/useSupabaseData";
import { ArrowLeft, Bell, CalendarDays, Pin } from "lucide-react";
import { linkifyHtml } from "@/lib/linkify";
import { goBackSafe } from "@/lib/navigation";

const NoticeDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: notices = [], isLoading } = useNotices();
  const notice = notices.find((n) => n.id === id);
  const goBack = () => goBackSafe(navigate, "/notices");

  if (!notice) {
    return (
      <div className="pt-24 pb-8 container max-w-2xl min-h-screen">
        <button onClick={goBack} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground mb-6 hover:text-foreground transition-colors">
          <ArrowLeft size={16} /> ফিরে যান
        </button>
        <div className="glass-card-static p-10 text-center text-muted-foreground">
          {isLoading ? "লোড হচ্ছে..." : "নোটিস পাওয়া যায়নি"}
        </div>
      </div>
    );
  }

  return (
    <div className="pt-24 pb-8 container max-w-2xl min-h-screen">
      <button onClick={goBack} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground mb-6 hover:text-foreground transition-colors">
        <ArrowLeft size={16} /> ফিরে যান
      </button>
      <div className="glass-card-static p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          {notice.pinned && (
            <span className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2.5 py-1 rounded-full">
              <Pin size={11} /> পিন করা
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarDays size={12} /> {new Date(notice.createdAt).toLocaleDateString("bn-BD")}
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold mb-4 flex items-start gap-2">
          <Bell size={20} className="text-primary shrink-0 mt-1" />
          <span>{notice.title}</span>
        </h1>
        {notice.image && <img src={notice.image} alt={notice.title} className="w-full rounded-xl object-cover max-h-80 mb-4" />}
        <div className="text-muted-foreground leading-relaxed prose prose-sm max-w-none break-words" dangerouslySetInnerHTML={{ __html: linkifyHtml(notice.content) }} />
      </div>
      <div className="mt-4 text-center">
        <Link to="/notices" className="text-xs font-semibold text-primary hover:underline">সব নোটিস দেখুন</Link>
      </div>
    </div>
  );
};

export default NoticeDetails;
