"use client";

import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const reduceMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** ค่อย ๆ โผล่ขึ้นมาเมื่อเลื่อนถึง */
export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduceMotion() || !("IntersectionObserver" in window)) {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${shown ? "is-visible" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** ตัวเลขวิ่งขึ้นเมื่อเลื่อนถึง */
export function CountUp({ to, suffix = "", duration = 1400 }: { to: number; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [val, setVal] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || to <= 0) return;
    if (reduceMotion()) {
      setVal(to);
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - start) / duration);
        setVal(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to, duration]);
  return (
    <span ref={ref} className="tabular-nums">
      {val.toLocaleString("th-TH")}
      {suffix}
    </span>
  );
}

/** แถบเลื่อนอัตโนมัติ (หยุดเมื่อเอาเมาส์ชี้/แตะ) พร้อมปุ่มซ้ายขวา */
export function AutoCarousel({
  children,
  interval = 3800,
  dark = false,
  label,
}: {
  children: ReactNode;
  interval?: number;
  dark?: boolean;
  label: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const paused = useRef(false);

  const step = useCallback((dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    const gap = parseFloat(getComputedStyle(el).columnGap || "0") || 0;
    const w = (first?.offsetWidth ?? el.clientWidth) + gap;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    const atStart = el.scrollLeft <= 4;
    if (dir === 1 && atEnd) el.scrollTo({ left: 0, behavior: "smooth" });
    else if (dir === -1 && atStart) el.scrollTo({ left: el.scrollWidth, behavior: "smooth" });
    else el.scrollBy({ left: dir * w, behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (reduceMotion()) return;
    const id = window.setInterval(() => {
      if (!paused.current && document.visibilityState === "visible") step(1);
    }, interval);
    return () => window.clearInterval(id);
  }, [interval, step]);

  const arrow = dark
    ? "bg-white/10 text-white hover:bg-white/20 border-white/15"
    : "bg-white text-slate-900 hover:bg-slate-50 border-slate-200 shadow-sm";

  return (
    <div
      className="group/car relative"
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      onTouchStart={() => (paused.current = true)}
      onTouchEnd={() => window.setTimeout(() => (paused.current = false), 4000)}
      onFocusCapture={() => (paused.current = true)}
      onBlurCapture={() => (paused.current = false)}
    >
      <div
        ref={track}
        role="region"
        aria-label={label}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-2 md:mx-0 md:gap-6 md:px-0"
      >
        {children}
      </div>
      <button
        type="button"
        aria-label="เลื่อนไปทางซ้าย"
        onClick={() => step(-1)}
        className={`absolute left-0 top-[42%] hidden h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border transition md:flex ${arrow}`}
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        aria-label="เลื่อนไปทางขวา"
        onClick={() => step(1)}
        className={`absolute right-0 top-[42%] hidden h-11 w-11 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full border transition md:flex ${arrow}`}
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}

/** แถบโลโก้วิ่งวนไม่สิ้นสุด */
export function Marquee({ children, speed = 32 }: { children: ReactNode; speed?: number }) {
  return (
    <div className="marquee-mask overflow-hidden">
      <div className="marquee-track flex w-max items-center" style={{ animationDuration: `${speed}s` }}>
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  );
}
