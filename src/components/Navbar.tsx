import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, LogOut, Home, BookOpen, Radio, BarChart3, Bell, User, Info } from "lucide-react";
import { useState } from "react";
import ThemeToggle from "./ThemeToggle";
import { useSiteSettingsContext } from "@/contexts/SiteSettingsContext";
import { getLabel } from "@/lib/labels";
import { useAuth, signOut } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const settings = useSiteSettingsContext();
  const { user, profile } = useAuth();
  const { toast } = useToast();

  const links = [
    { to: "/", label: getLabel("navHome"), icon: Home },
    { to: "/exams", label: getLabel("navExams"), icon: BookOpen },
    { to: "/live-exams", label: getLabel("navLive"), icon: Radio },
    { to: "/results", label: getLabel("navResults"), icon: BarChart3 },
    { to: "/notices", label: getLabel("navNotices"), icon: Bell },
    { to: "/profile", label: getLabel("navProfile"), icon: User },
    { to: "/about", label: getLabel("navAbout"), icon: Info },
  ];

  const isActive = (path: string) => path === "/"? location.pathname === "/": location.pathname.startsWith(path);

  const handleSignOut = async () => {
    try {
      await signOut();
      toast({ title: "লগআউট হয়েছে" });
      navigate("/auth", { replace: true });
    } catch (err: any) {
      toast({ title: "ত্রুটি", description: err.message, variant: "destructive" });
    }
  };

  const displayName = profile?.full_name || user?.email?.split("@")[0] || "";
  const avatarInitial = (displayName[0] || "U").toUpperCase();

  return (
    <nav className="glass-nav fixed top-0 left-0 right-0 z-50">
      <div className="container flex items-center justify-between h-16">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold shrink-0">
          <span className="text-2xl leading-none">{settings.brandEmoji}</span>
          <span className="gradient-text">{settings.brandName}</span>
        </Link>

        <div className="hidden md:flex items-center gap-1 lg:gap-2">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                isActive(l.to)
                  ? "text-primary bg-primary/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
              }`}
            >
              <l.icon size={15} className="shrink-0" />
              {l.label}
            </Link>
          ))}
          <span className="w-px h-6 bg-border/60 mx-1" />
          <ThemeToggle />
          {user && (
            <div className="flex items-center gap-1.5 pl-2">
              <Link to="/profile" className="flex items-center gap-2">
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt={displayName} className="w-8 h-8 rounded-full object-cover ring-2 ring-primary/20" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xs font-bold">
                    {avatarInitial}
                  </div>
                )}
              </Link>
              <button onClick={handleSignOut} className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" title="লগআউট">
                <LogOut size={16} />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 md:hidden">
          <ThemeToggle />
          {user && (
            <Link to="/profile" onClick={() => setOpen(false)} className="flex items-center justify-center" aria-label="প্রোফাইল">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={displayName} className="w-8 h-8 rounded-full object-cover ring-1 ring-border" />
              ) : (
                <span className="w-8 h-8 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xs font-bold">
                  {avatarInitial}
                </span>
              )}
            </Link>
          )}
          <button className="p-2 rounded-lg hover:bg-muted/60 transition-colors" onClick={() => setOpen(!open)} aria-label="মেনু">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden glass-strong border-t border-border/50 px-4 pb-4 pt-1 animate-fade-in max-h-[calc(100vh-4rem)] overflow-y-auto">
          {links.map((l) => (
            <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className={`flex items-center gap-3 py-3 text-sm font-medium border-b border-border/50 last:border-b-0 ${isActive(l.to) ? "text-primary" : "text-muted-foreground"}`}>
              <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${isActive(l.to) ? "bg-primary/10 text-primary" : "bg-muted/70 text-muted-foreground"}`}>
                <l.icon size={15} />
              </span>
              {l.label}
            </Link>
          ))}
          {user && (
            <div className="pt-3 flex items-center justify-between">
              <span className="text-xs text-muted-foreground truncate">{displayName}</span>
              <button onClick={handleSignOut} className="text-xs font-semibold text-destructive flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-destructive/10">
                <LogOut size={14} /> লগআউট
              </button>
            </div>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
