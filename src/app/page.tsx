"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Camera, ChevronLeft, ChevronRight, Phone, X } from "lucide-react";
import { AutoCarousel, CountUp, Marquee, Reveal } from "@/app/components/store/Motion";
import { fetchWithTimeout } from "@/app/utils/fetchWithTimeout";
import { isSellableProduct } from "@/app/utils/productVisibility";
import ProductCard, { CardProduct, ProductCardSkeleton } from "@/app/components/store/ProductCard";
import type { AchievementItem } from "@/types/Achievement";

const API = process.env.NEXT_PUBLIC_API_URL || "";
const LINE_ID = process.env.NEXT_PUBLIC_LINE_OA_ID?.trim().replace(/^@/, "");
const LINE_HREF = LINE_ID ? `https://line.me/R/ti/p/@${LINE_ID}` : null;

type FeaturedCategory = { id_category: number; name: string | null; image_url: string | null };

async function getJson(url: string) {
  const res = await fetchWithTimeout(url, { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

const services = [
  {
    no: "01",
    title: "จำหน่ายอุปกรณ์ของแท้",
    text: "จอ LED Module การ์ดควบคุม Processor และอุปกรณ์เสริม พร้อมคำแนะนำการเลือกรุ่นให้เข้ากับงาน",
  },
  {
    no: "02",
    title: "ออกแบบและติดตั้ง",
    text: "สำรวจหน้างาน คำนวณขนาดจอและความละเอียด ติดตั้งโครงสร้าง เดินระบบ และตั้งค่าจนพร้อมใช้งาน",
  },
  {
    no: "03",
    title: "ดูแลหลังการขาย",
    text: "ซ่อมโมดูล เปลี่ยนอะไหล่ และแก้ปัญหาระบบ โดยทีมช่างที่ทำงานจริงมากว่า 20 ปี",
  },
];

const brands = [
  { name: "NovaStar", img: "/image/brandsupport/NovaStar.jpg" },
  { name: "Linsn", img: "/image/brandsupport/Linsn.png" },
  { name: "Colorlight", img: "/image/brandsupport/Colorlight.jpg" },
  { name: "Kystar", img: "/image/brandsupport/Kystar.jpg" },
  { name: "Mooncell", img: "/image/brandsupport/Mooncell.png" },
];

/** วนรายการซ้ำให้มีพอสำหรับแถบเลื่อนอัตโนมัติ */
function loopFill<T>(arr: T[], min = 7): T[] {
  if (arr.length === 0) return arr;
  const out: T[] = [];
  while (out.length < min) out.push(...arr);
  return out;
}

function SectionHeader({ title, sub, href, linkText, dark = false }: { title: string; sub?: string; href?: string; linkText?: string; dark?: boolean }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className={`text-2xl font-bold tracking-tight sm:text-[28px] ${dark ? "text-white" : "text-slate-900"}`}>{title}</h2>
        {sub && <p className={`mt-1.5 ${dark ? "text-slate-300" : "text-slate-600"}`}>{sub}</p>}
      </div>
      {href && (
        <Link href={href} className={`inline-flex items-center gap-1 font-semibold hover:underline ${dark ? "text-[#f5b800]" : "text-[#b45309]"}`}>
          {linkText ?? "ดูทั้งหมด"} <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export default function Home() {
  const [topSell, setTopSell] = useState<CardProduct[] | null>(null);
  const [latest, setLatest] = useState<CardProduct[] | null>(null);
  const [categories, setCategories] = useState<FeaturedCategory[]>([]);
  const [projects, setProjects] = useState<AchievementItem[]>([]);
  const [banners, setBanners] = useState<string[]>([]);
  const [productCount, setProductCount] = useState(0);
  const [slide, setSlide] = useState(0);
  const [lightbox, setLightbox] = useState<{ p: AchievementItem; i: number } | null>(null);

  useEffect(() => {
    getJson(`${API}/api/products/topsell`)
      .then((j) => setTopSell((Array.isArray(j?.data) ? j.data : []).filter(isSellableProduct).slice(0, 4)))
      .catch(() => setTopSell([]));
    getJson(`${API}/api/products`)
      .then((j) => {
        const rows: CardProduct[] = (Array.isArray(j?.data) ? j.data : []).filter(isSellableProduct);
        rows.sort((a, b) => b.id_products - a.id_products);
        setProductCount(rows.length);
        setLatest(rows.slice(0, 8));
      })
      .catch(() => setLatest([]));
    getJson(`${API}/api/category/featured`)
      .then((j) => setCategories(Array.isArray(j?.data) ? j.data.filter((c: FeaturedCategory) => c.name) : []))
      .catch(() => {});
    getJson(`${API}/api/archive`)
      .then((j) => {
        const rows: AchievementItem[] = Array.isArray(j?.data?.data) ? j.data.data : [];
        setProjects(Array.from(new Map(rows.map((r) => [r.id, r])).values()));
      })
      .catch(() => {});
    getJson(`${API}/api/banners?page=1&limit=20`)
      .then((j) => {
        const rows: any[] = j?.data?.data || [];
        setBanners(
          [...rows].sort((a, b) => (a.order_banner ?? 0) - (b.order_banner ?? 0)).map((b) => b.url_banner).filter(Boolean)
        );
      })
      .catch(() => {});
  }, []);

  const heroSlides = projects.flatMap((p) => (p.url ?? []).slice(0, 2).map((src) => ({ src, name: p.name }))).slice(0, 6);

  useEffect(() => {
    if (heroSlides.length < 2) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setSlide((s) => (s + 1) % heroSlides.length), 5500);
    return () => window.clearInterval(id);
  }, [heroSlides.length]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowRight") setLightbox((l) => l && { ...l, i: (l.i + 1) % l.p.url.length });
      if (e.key === "ArrowLeft") setLightbox((l) => l && { ...l, i: (l.i - 1 + l.p.url.length) % l.p.url.length });
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [lightbox]);

  return (
    <div>
      {/* ── Hero ── */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#111c30] to-[#0b1424] text-white">
        <div className="hero-led pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 md:px-8 md:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div className="hero-in flex flex-col gap-6">
            <div className="text-xs font-semibold tracking-[0.14em] text-[#f5b800] sm:text-[13px]">
              LED DISPLAY · CONTROL SYSTEM · INSTALLATION
            </div>
            <h1 className="text-[32px] font-bold leading-[1.25] tracking-tight sm:text-5xl sm:leading-[1.2]">
              อุปกรณ์และระบบจอ LED ครบวงจร จากทีมที่ทำงานจริงมากว่า 20 ปี
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              จำหน่ายโมดูล การ์ดควบคุม และอุปกรณ์จอ LED ของแท้ พร้อมออกแบบ ติดตั้ง และดูแลหลังการขาย
              สำหรับร้านค้า อาคาร และงานอีเวนต์
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/product"
                className="btn-shine inline-flex h-[52px] items-center justify-center rounded-lg bg-[#f5b800] px-7 font-semibold text-[#0b1424] transition-colors hover:bg-[#e0a800]"
              >
                เลือกซื้อสินค้า
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-[52px] items-center justify-center rounded-lg border border-slate-500 px-7 font-semibold text-white transition-colors hover:border-white"
              >
                ขอใบเสนอราคาโครงการ
              </Link>
            </div>
            <dl className="grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
              {[
                { n: 20, suf: "+", label: "ปีประสบการณ์" },
                { n: productCount, suf: "", label: "รายการสินค้า" },
                { n: brands.length, suf: "", label: "แบรนด์ระบบควบคุม" },
              ].map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="text-2xl font-bold text-[#f5b800] sm:text-3xl">
                    <CountUp to={s.n} suffix={s.suf} />
                  </dd>
                  <div className="mt-0.5 text-xs text-slate-400 sm:text-sm">{s.label}</div>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-800">
            {heroSlides.length > 0 ? (
              heroSlides.map((h, i) => (
                <div
                  key={h.src}
                  className={`absolute inset-0 transition-opacity duration-1000 ${i === slide ? "opacity-100" : "opacity-0"}`}
                  aria-hidden={i !== slide}
                >
                  <Image
                    src={h.src}
                    alt={h.name}
                    fill
                    sizes="(min-width: 1024px) 600px, 100vw"
                    className={`object-cover ${i === slide ? "kenburns" : ""}`}
                    unoptimized
                    priority={i === 0}
                  />
                </div>
              ))
            ) : (
              <Image src="/image/logo_black.jpg" alt="BuriThaiTeam" fill className="object-cover opacity-60" priority />
            )}
            {heroSlides[slide] && (
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/75 to-transparent p-4 pt-10 text-sm text-white">
                <span className="line-clamp-1">{heroSlides[slide].name}</span>
                {heroSlides.length > 1 && (
                  <div className="flex shrink-0 gap-1.5">
                    {heroSlides.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={`ภาพที่ ${i + 1}`}
                        onClick={() => setSlide(i)}
                        className={`h-1.5 rounded-full transition-all duration-500 ${i === slide ? "w-6 bg-[#f5b800]" : "w-1.5 bg-white/50 hover:bg-white"}`}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Categories ── */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 md:px-8 md:pt-20">
          <Reveal>
          <SectionHeader title="เลือกตามหมวดหมู่" href="/product" linkText="ดูสินค้าทั้งหมด" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((c) => (
              <Link
                key={c.id_category}
                href={`/product?category=${encodeURIComponent(c.name ?? "")}`}
                className="product-card group flex items-center gap-4 p-3 pr-4"
              >
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  {c.image_url ? (
                    <Image src={c.image_url} alt="" fill sizes="56px" className="object-cover" unoptimized />
                  ) : (
                    <div className="flex h-full items-center justify-center text-lg font-bold text-slate-400">
                      {c.name?.charAt(0)}
                    </div>
                  )}
                </div>
                <span className="flex-1 truncate font-semibold text-slate-900">{c.name}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-all group-hover:translate-x-1 group-hover:text-[#b45309]" />
              </Link>
            ))}
          </div>
          </Reveal>
        </section>
      )}

      {/* ── Best sellers ── */}
      <section className="mx-auto max-w-7xl px-4 pt-16 md:px-8 md:pt-20">
        <Reveal>
        <SectionHeader title="สินค้าขายดี" sub="อุปกรณ์ที่ช่างและผู้รับเหมาสั่งซื้อบ่อย" href="/product" />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {topSell === null
            ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : topSell.map((p, i) => <ProductCard key={p.id_products} product={p} topSeller priority={i < 2} />)}
        </div>
        {topSell?.length === 0 && <p className="text-slate-500">ยังไม่มีข้อมูลสินค้าขายดี</p>}
        </Reveal>
      </section>

      {/* ── Services ── */}
      <section className="mt-16 bg-[#0b1424] text-white md:mt-20">
        <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-[28px]">มากกว่าร้านขายอุปกรณ์</h2>
          <p className="mt-2 max-w-2xl text-slate-300 sm:text-lg">
            ทีมช่างของเราดูแลตั้งแต่เลือกสเปก ประกอบ ติดตั้ง จนถึงซ่อมบำรุง
          </p>
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {services.map((s, i) => (
              <Reveal key={s.no} delay={i * 120}>
              <div className="flex h-full flex-col gap-3 rounded-xl border border-white/10 bg-[#16233a] p-7 transition-all duration-300 hover:-translate-y-1 hover:border-[#f5b800]/60 hover:bg-[#1a2942]">
                <div className="font-mono text-sm text-[#f5b800]">{s.no}</div>
                <h3 className="text-lg font-semibold text-white">{s.title}</h3>
                <p className="leading-relaxed text-slate-300">{s.text}</p>
              </div>
              </Reveal>
            ))}
          </div>
          <Link
            href="/design"
            className="mt-8 inline-flex items-center gap-1.5 font-semibold text-[#f5b800] hover:underline"
          >
            ลองออกแบบขนาดจอ LED ด้วยตัวเอง <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* ── Latest products ── */}
      <section className="mx-auto max-w-7xl px-4 pt-16 md:px-8 md:pt-20">
        <Reveal>
        <SectionHeader title="สินค้าเข้าใหม่" href="/product" />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {latest === null
            ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : latest.map((p) => <ProductCard key={p.id_products} product={p} />)}
        </div>
        </Reveal>
      </section>

      {/* ── Projects ── */}
      {projects.length > 0 && (
        <section className="mt-16 bg-[#0b1424] md:mt-20">
          <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
          <Reveal>
          <SectionHeader dark title="ผลงานที่ผ่านมา" sub="งานติดตั้งและงานเช่าจอ LED จากทีม BuriThaiTeam — กดที่ภาพเพื่อดูทั้งหมด" />
          <AutoCarousel dark label="ผลงานที่ผ่านมา" interval={4200}>
            {loopFill(projects).map((p, idx) => (
              <button
                key={`${p.id}-${idx}`}
                type="button"
                onClick={() => p.url?.length && setLightbox({ p, i: 0 })}
                className="group w-[82%] shrink-0 snap-start text-left sm:w-[calc((100%-24px)/2)] lg:w-[calc((100%-48px)/3)]"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-800 ring-1 ring-white/10">
                  {p.url?.[0] && (
                    <Image src={p.url[0]} alt={p.name} fill sizes="(min-width: 1024px) 400px, 82vw" className="object-cover transition-transform duration-700 group-hover:scale-110" unoptimized />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-transparent opacity-80 transition-opacity group-hover:opacity-100" />
                  {p.url?.length > 1 && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-xs text-white backdrop-blur">
                      <Camera className="h-3.5 w-3.5" /> {p.url.length}
                    </span>
                  )}
                  <span className="absolute bottom-3 left-3 translate-y-2 rounded-md bg-[#f5b800] px-2.5 py-1 text-xs font-semibold text-[#0b1424] opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    ดูภาพทั้งหมด
                  </span>
                </div>
                <div className="mt-3 font-semibold text-white">{p.name}</div>
                {p.category_name && <div className="text-sm text-slate-400">{p.category_name}</div>}
              </button>
            ))}
          </AutoCarousel>
          </Reveal>
        </div>
        </section>
      )}

      {/* ── Banners / promotions ── */}
      {banners.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 md:px-8 md:pt-20">
          <Reveal>
          <SectionHeader title="ข่าวสารและโปรโมชัน" />
          <AutoCarousel label="ข่าวสารและโปรโมชัน" interval={3500}>
            {loopFill(banners, 8).map((src, i) => (
              <div key={`${src}-${i}`} className="group relative aspect-[9/16] w-[62%] shrink-0 snap-start overflow-hidden rounded-xl border border-slate-200 bg-white sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-72px)/4)]">
                <Image src={src} alt={`โปรโมชัน ${(i % banners.length) + 1}`} fill sizes="(min-width: 1024px) 300px, 62vw" className="object-cover transition-transform duration-700 group-hover:scale-105" unoptimized />
              </div>
            ))}
          </AutoCarousel>
          </Reveal>
        </section>
      )}

      {/* ── Brands ── */}
      <section className="mx-auto max-w-7xl px-4 pt-16 md:px-8">
        <div className="flex flex-col gap-5 border-t border-slate-200 pt-10 md:flex-row md:items-center md:gap-10">
          <span className="shrink-0 text-sm text-slate-500">แบรนด์ที่เรารองรับ</span>
          <div className="min-w-0 flex-1">
            <Marquee speed={28}>
              {[...brands, ...brands].map((b, i) => (
                <div key={b.name + i} className="mr-12 flex items-center gap-2.5 grayscale transition hover:grayscale-0">
                  <Image src={b.img} alt="" width={36} height={36} className="h-9 w-9 rounded object-contain" />
                  <span className="whitespace-nowrap text-lg font-bold tracking-wide text-slate-700">{b.name}</span>
                </div>
              ))}
            </Marquee>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="mx-auto max-w-7xl px-4 pt-16 md:px-8">
        <Reveal>
        <div className="relative flex flex-col gap-7 overflow-hidden rounded-2xl bg-[#0b1424] p-8 text-white md:flex-row md:items-center md:justify-between md:p-14">
          <div className="hero-led pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="relative max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 text-sm text-slate-300">
              <span className="pulse-dot h-2 w-2 rounded-full bg-green-500" /> ทีมงานพร้อมให้คำปรึกษา
            </div>
            <h2 className="text-2xl font-bold sm:text-[30px]">กำลังวางแผนติดตั้งจอ LED?</h2>
            <p className="mt-3 leading-relaxed text-slate-300 sm:text-lg">
              ส่งขนาดพื้นที่และงบประมาณมา ทีมงานจะแนะนำสเปกและประเมินราคาให้ฟรี
            </p>
          </div>
          <div className="relative flex flex-col gap-3 sm:flex-row">
            {LINE_HREF ? (
              <a
                href={LINE_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-shine inline-flex h-[52px] items-center justify-center rounded-lg bg-[#f5b800] px-7 font-semibold text-[#0b1424] hover:bg-[#e0a800]"
              >
                ทักแชท LINE
              </a>
            ) : (
              <a
                href="tel:+66873683548"
                className="inline-flex h-[52px] items-center justify-center gap-2 rounded-lg bg-[#f5b800] px-7 font-semibold text-[#0b1424] hover:bg-[#e0a800]"
              >
                <Phone className="h-4 w-4" /> โทร 087-368-3548
              </a>
            )}
            <Link
              href="/contact"
              className="inline-flex h-[52px] items-center justify-center rounded-lg border border-slate-500 px-7 font-semibold text-white hover:border-white"
            >
              ขอใบเสนอราคา
            </Link>
          </div>
        </div>
        </Reveal>
      </section>

      {/* ── Lightbox ผลงาน ── */}
      {lightbox && (
        <div role="dialog" aria-modal="true" aria-label={lightbox.p.name} className="fixed inset-0 z-[1200] flex flex-col bg-black/90 p-4 backdrop-blur-sm" onClick={() => setLightbox(null)}>
          <div className="flex items-center justify-between gap-4 text-white" onClick={(e) => e.stopPropagation()}>
            <div className="min-w-0">
              <div className="truncate font-semibold">{lightbox.p.name}</div>
              <div className="text-sm text-slate-400">{lightbox.i + 1} / {lightbox.p.url.length}</div>
            </div>
            <button type="button" aria-label="ปิด" onClick={() => setLightbox(null)} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="relative my-4 flex-1" onClick={(e) => e.stopPropagation()}>
            <Image key={lightbox.p.url[lightbox.i]} src={lightbox.p.url[lightbox.i]} alt={lightbox.p.name} fill sizes="100vw" className="animate-[hero-in_.4s_ease_forwards] object-contain" unoptimized />
            {lightbox.p.url.length > 1 && (
              <>
                <button type="button" aria-label="ภาพก่อนหน้า" onClick={() => setLightbox((l) => l && { ...l, i: (l.i - 1 + l.p.url.length) % l.p.url.length })} className="absolute left-0 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/25">
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button type="button" aria-label="ภาพถัดไป" onClick={() => setLightbox((l) => l && { ...l, i: (l.i + 1) % l.p.url.length })} className="absolute right-0 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/25">
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>
          {lightbox.p.url.length > 1 && (
            <div className="no-scrollbar mx-auto flex max-w-full gap-2 overflow-x-auto" onClick={(e) => e.stopPropagation()}>
              {lightbox.p.url.map((u, i) => (
                <button key={u} type="button" aria-label={`ภาพที่ ${i + 1}`} onClick={() => setLightbox((l) => l && { ...l, i })} className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-md ring-2 transition ${i === lightbox.i ? "ring-[#f5b800]" : "opacity-60 ring-transparent hover:opacity-100"}`}>
                  <Image src={u} alt="" fill sizes="80px" className="object-cover" unoptimized />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
