import { Link } from "react-router-dom";
import { BookOpen, BarChart3, Bell, Info, Home, Radio, User, BookX, Globe, Send, Facebook, Youtube, MessageCircle, Copyright, Link2 } from "lucide-react";
import { useSiteSettingsContext } from "@/contexts/SiteSettingsContext";
import { getLabel } from "@/lib/labels";

const iconForUrl = (url: string) => {
  const u = (url || "").toLowerCase();
  if (u.includes("/exams")) return BookOpen;
  if (u.includes("/results")) return BarChart3;
  if (u.includes("/notices")) return Bell;
  if (u.includes("/about")) return Info;
  if (u.includes("/live")) return Radio;
  if (u.includes("/profile")) return User;
  if (u.includes("/wrong")) return BookX;
  if (u === "/" || u === "") return Home;
  return Link2;
};

const socialIcon = (label: string, url: string) => {
  const t = `${label} ${url}`.toLowerCase();
  if (t.includes("telegram") || t.includes("t.me")) return Send;
  if (t.includes("facebook") || t.includes("fb.")) return Facebook;
  if (t.includes("youtube") || t.includes("youtu")) return Youtube;
  if (t.includes("whatsapp") || t.includes("wa.me")) return MessageCircle;
  return Globe;
};

const Footer = () => {
  const settings = useSiteSettingsContext();

  return (
    <footer className="glass-nav mt-10 md:mt-12 pt-10 pb-6">
      <div className="container">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 text-xl font-bold mb-3">
              <span className="text-2xl leading-none">{settings.brandEmoji || "🎯"}</span>
              <span className="gradient-text">{settings.brandName || "Target"}</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">{settings.footerDescription}</p>
          </div>
          <div>
            <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><Link2 size={14} /></span>
              {getLabel("quickLinks")}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-1 gap-x-4 gap-y-2">
              {settings.footerLinks.map((link, i) => {
                const Icon = iconForUrl(link.url);
                return (
                  <Link key={i} to={link.url} className="text-sm text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-2">
                    <Icon size={14} className="shrink-0 opacity-70" />
                    <span className="truncate">{link.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><Send size={14} /></span>
              {getLabel("contact")}
            </h4>
            <div className="flex flex-wrap gap-2">
              {settings.socialLinks.map((link, i) => {
                const Icon = socialIcon(link.label, link.url);
                return (
                  <a key={i} href={link.url} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-xl glass-strong text-muted-foreground hover:text-primary hover:border-primary/40 transition-all">
                    <Icon size={14} />
                    {link.label}
                  </a>
                );
              })}
            </div>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-border/50 text-center text-xs text-muted-foreground flex items-center justify-center gap-1.5 flex-wrap">
          <Copyright size={12} />
          <span>
            {settings.footerCopyrightYear || new Date().getFullYear()} {settings.brandName || "Target"} {settings.brandEmoji || "🎯"} — {settings.footerCopyrightText || getLabel("allRightsReserved")}
          </span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
