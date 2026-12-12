"use client";

import { ReactNode, useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

/** หัวเว็บติดด้านบน + เงาเมื่อเลื่อนลง + ปุ่มกลับขึ้นด้านบน + แถบความคืบหน้าการเลื่อน */
export default function StickyHeader({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = window.scrollY;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setScrolled(y > 8);
        setProgress(max > 0 ? Math.min(1, y / max) : 0);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <header
        className={`sticky top-0 z-[1000] bg-[#0b1424] text-white transition-shadow duration-300 ${
          scrolled ? "shadow-[0_6px_24px_-8px_rgba(2,6,23,0.55)]" : ""
        }`}
      >
        {children}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 h-[2px] origin-left bg-[#f5b800]"
          style={{ width: "100%", transform: `scaleX(${progress})` }}
        />
      </header>
      <button
        type="button"
        aria-label="กลับขึ้นด้านบน"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className={`fixed bottom-5 right-5 z-[900] flex h-12 w-12 items-center justify-center rounded-full bg-[#0b1424] text-[#f5b800] shadow-lg ring-1 ring-white/10 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#16233a] ${
          progress > 0.08 ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        }`}
      >
        <ArrowUp className="h-5 w-5" />
      </button>
    </>
  );
}
