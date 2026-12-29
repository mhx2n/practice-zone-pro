import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { useLocation } from "react-router-dom";
import { GeneralAIChatModal } from "./GeneralAIChatModal";
import { floatingTransition, useHideOnScroll } from "@/hooks/useHideOnScroll";

export function FloatingAIButton() {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const hidden = useHideOnScroll();

  // পরীক্ষা চলাকালে AI বাটন লুকিয়ে রাখো (চিটিং প্রতিরোধের জন্য)
  const isExamPage = location.pathname.includes('/exam-attempt') || 
                     location.pathname.includes('/student/exam-attempt');

  if (isExamPage) {
    return null; // পরীক্ষার সময় দেখাবে না
  }

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-4 md:bottom-5 left-4 md:left-5 z-50 w-12 h-12 rounded-full bg-gradient-to-r from-primary to-primary/80 text-primary-foreground shadow-xl hover:shadow-primary/40 hover:scale-105 flex items-center justify-center group ${floatingTransition(hidden)}`}
        title="AI শিক্ষা সহায়ক"
      >
        <MessageCircle size={18} className="group-hover:scale-110 transition-transform" />
        <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-success rounded-full animate-pulse border border-background" />
      </button>

      <GeneralAIChatModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}
