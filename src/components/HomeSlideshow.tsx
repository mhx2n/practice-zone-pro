import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Images, ArrowRight } from "lucide-react";
import type { HomeSlide } from "@/lib/types";

const AUTO_MS = 4500;

const isExternal = (url: string) => /^https?:\/\//i.test(url);

const HomeSlideshow = ({ slides }: { slides: HomeSlide[] }) => {
  const activeSlides = useMemo(
    () => (slides || []).filter((s) => s && s.image && (s.active !== false)),
    [slides],
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = activeSlides.length;

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  const goTo = useCallback((i: number) => {
    if (count === 0) return;
    setIndex(((i % count) + count) % count);
  }, [count]);

  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);

  useEffect(() => {
    if (count <= 1 || paused) return;
    const t = setInterval(() => setIndex((p) => (p + 1) % count), AUTO_MS);
    return () => clearInterval(t);
  }, [count, paused]);

  if (count === 0) return null;

  return (
    <section
      className="relative"
      aria-label="হোম স্লাইডশো"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        touchX.current = null;
        setPaused(false);
        if (start === null) return;
        const dx = e.changedTouches[0].clientX - start;
        if (Math.abs(dx) < 40) return;
        if (dx < 0) next(); else prev();
      }}
    >
      <div className="glass-card-static p-3 sm:p-4 rounded-3xl">
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Images size={16} />
            </span>
            বিশেষ ঘোষণা
          </h2>
          <div className="flex items-center gap-1.5">
            {count > 1 && (
              <span className="text-[11px] text-muted-foreground tabular-nums mr-1">
                {index + 1} / {count}
              </span>
            )}
            {count > 1 && (
              <>
                <button
                  onClick={prev}
                  aria-label="আগের স্লাইড"
                  className="w-8 h-8 rounded-full glass-strong flex items-center justify-center hover:text-primary transition-colors"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  onClick={next}
                  aria-label="পরের স্লাইড"
                  className="w-8 h-8 rounded-full glass-strong flex items-center justify-center hover:text-primary transition-colors"
                >
                  <ChevronRight size={16} />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-muted aspect-[16/9] sm:aspect-[21/9]">
          {activeSlides.map((slide, i) => {
            const isActive = i === index;
            const caption = (
              <>
                <img
                  src={slide.image}
                  alt={slide.title || `স্লাইড ${i + 1}`}
                  className="w-full h-full object-cover"
                  loading={i === 0 ? "eager" : "lazy"}
                />
                {(slide.title || slide.subtitle) && (
                  <>
                    <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-3 sm:p-5 text-white">
                      {slide.title && (
                        <h3 className="text-base sm:text-2xl font-extrabold leading-tight line-clamp-1 drop-shadow">
                          {slide.title}
                        </h3>
                      )}
                      {slide.subtitle && (
                        <p className="text-[11px] sm:text-sm text-white/85 mt-0.5 line-clamp-2 drop-shadow">
                          {slide.subtitle}
                        </p>
                      )}
                      {slide.link && (
                        <span className="mt-2 inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold bg-white/95 text-foreground px-3 py-1.5 rounded-full">
                          বিস্তারিত দেখুন <ArrowRight size={12} />
                        </span>
                      )}
                    </div>
                  </>
                )}
              </>
            );
            return (
              <div
                key={slide.id || i}
                className={`absolute inset-0 transition-all duration-700 ease-out ${
                  isActive ? "opacity-100 scale-100 z-10" : "opacity-0 scale-[1.03] z-0 pointer-events-none"
                }`}
                aria-hidden={!isActive}
              >
                {slide.link ? (
                  isExternal(slide.link) ? (
                    <a href={slide.link} target="_blank" rel="noopener noreferrer" className="block w-full h-full">
                      {caption}
                    </a>
                  ) : (
                    <Link to={slide.link} className="block w-full h-full">
                      {caption}
                    </Link>
                  )
                ) : (
                  caption
                )}
              </div>
            );
          })}
        </div>

        {count > 1 && (
          <div className="flex items-center justify-center gap-2 mt-3">
            {activeSlides.map((_, i) => (
              <button
                key={i}
                onClick={() => goTo(i)}
                aria-label={`স্লাইড ${i + 1}`}
                className={`h-2 rounded-full transition-all duration-300 ${
                  i === index ? "w-6 bg-primary" : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default HomeSlideshow;
