"use client";

/**
 * แถบ "ใช้คู่กันกับเครื่องนี้" ใต้รูป/ปุ่มซื้อ
 *
 * Processor บางรุ่น (เช่น MVP300) ไม่มีการ์ดส่งในตัว ลูกค้าต้องซื้อการ์ดส่งเพิ่ม
 * แต่หลายคนไม่รู้ว่าต้องใช้ตัวไหน แถบนี้เลยโชว์การ์ดส่งที่ร้านมี + การ์ดรับยี่ห้อเดียวกัน
 *
 * จับคู่อัตโนมัติ ไม่ต้องตั้งค่าใน management:
 *  - โชว์เฉพาะสินค้าหมวด Processor ที่ชื่อมีคำว่า "ไม่รวมการ์ดส่ง"
 *  - การ์ดส่ง = ทุกสินค้าในหมวด Sender card ที่เปิดขาย
 *  - การ์ดรับ = สินค้าหมวด Receiver card ที่ยี่ห้อตรงกับการ์ดส่ง (ระบบเดียวกัน)
 *  เพิ่มการ์ดส่งยี่ห้อใหม่ในร้าน → ขึ้นในแถบนี้เองทันที
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { extractFinitePrices, isSellableProduct } from "@/app/utils/productVisibility";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export const PAIRING_ANCHOR_ID = "use-together";

// ระบบที่ลูกค้าเจอบ่อย ถ้าร้านยังไม่มีการ์ดยี่ห้อนั้น ให้ชวนทักไลน์แทน
const COMMON_SYSTEMS = ["NovaStar", "Linsn", "Colorlight", "Huidu", "Kystar", "Mooncell"];

export function needsSenderCard(product: any): boolean {
  const category = String(product?.category?.name ?? "");
  const name = String(product?.name ?? "");
  return /processor/i.test(category) && name.includes("ไม่รวมการ์ดส่ง");
}

function normalizeProducts(json: any) {
  if (Array.isArray(json?.data?.products)) return json.data.products;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json)) return json;
  return [];
}

const norm = (s: any) => String(s ?? "").trim().toLowerCase();
const minPrice = (p: any) => {
  const prices = extractFinitePrices(p);
  return prices.length ? Math.min(...prices) : null;
};

function lineHref() {
  const oaId = process.env.NEXT_PUBLIC_LINE_OA_ID?.trim();
  if (!oaId) return null;
  return `https://line.me/R/ti/p/@${oaId.replace(/^@/, "")}`;
}

/** บรรทัดเล็กใต้ราคา — กดแล้วเลื่อนลงไปที่แถบ */
export function PairingHint() {
  return (
    <a
      href={`#${PAIRING_ANCHOR_ID}`}
      onClick={(e) => {
        e.preventDefault();
        document.getElementById(PAIRING_ANCHOR_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
      className="group -mt-2 mb-5 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 transition hover:border-amber-400 hover:bg-amber-100"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[#0b1424]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="7" width="18" height="10" rx="1.5" />
          <path d="M7 7V4M12 7V4M17 7V4M7 11h4" strokeLinecap="round" />
        </svg>
      </span>
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-sm font-bold text-slate-900">เครื่องนี้ต้องใช้การ์ดส่งเพิ่ม</span>
        <span className="block text-sm font-semibold text-amber-700 group-hover:underline">
          ดูการ์ดที่ใช้คู่กันได้ ↓
        </span>
      </span>
    </a>
  );
}

export default function PairingStrip({ product }: { product: any }) {
  const [all, setAll] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [system, setSystem] = useState<string>("all");

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/api/products`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) setAll(normalizeProducts(json).filter(isSellableProduct));
      })
      .catch((err) => console.error("Error fetching pairing products:", err))
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const { senders, receivers } = useMemo(() => {
    const senders = all.filter((p) => /sender/i.test(p.category?.name ?? ""));
    const senderBrands = new Set(senders.map((p) => norm(p.brand)));
    const receivers = all.filter(
      (p) => /receiver/i.test(p.category?.name ?? "") && senderBrands.has(norm(p.brand))
    );
    return { senders, receivers };
  }, [all]);

  const brandsInShop = useMemo(() => {
    const seen = new Map<string, string>();
    senders.forEach((p) => p.brand && !seen.has(norm(p.brand)) && seen.set(norm(p.brand), p.brand));
    return [...seen.values()];
  }, [senders]);

  const chips = useMemo(() => {
    const inShop = new Set(brandsInShop.map(norm));
    return [...brandsInShop, ...COMMON_SYSTEMS.filter((s) => !inShop.has(norm(s)))];
  }, [brandsInShop]);

  if (!loaded || senders.length === 0) return null;

  const basePrice = minPrice(product);
  const line = lineHref();
  const shown =
    system === "all"
      ? [...senders, ...receivers]
      : [...senders, ...receivers].filter((p) => norm(p.brand) === norm(system));
  const missing = system !== "all" && shown.length === 0;

  const chipCls = (on: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
      on
        ? "border-[#0b1424] bg-[#0b1424] text-white"
        : "border-amber-200 bg-white text-slate-600 hover:border-amber-400"
    }`;

  return (
    <section
      id={PAIRING_ANCHOR_ID}
      className="scroll-mt-40 rounded-2xl border border-amber-300 bg-gradient-to-b from-amber-50 to-white p-4 shadow-[0_8px_30px_rgba(180,83,9,0.08)] sm:p-6 lg:scroll-mt-32"
    >
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0b1424]">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="3" y="7" width="18" height="10" rx="1.5" />
            <path d="M7 7V4M12 7V4M17 7V4M7 11h4" strokeLinecap="round" />
          </svg>
        </span>
        <div className="min-w-0">
          <h3 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">ใช้คู่กันกับเครื่องนี้</h3>
          <p className="text-sm text-slate-600">
            เครื่องนี้<span className="font-semibold text-slate-900">ไม่มีการ์ดส่งในตัว</span> ต้องซื้อการ์ดส่งเพิ่ม 1 ใบ
            เลือกให้ตรงกับระบบจอของคุณ (ดูยี่ห้อได้จากการ์ดรับหลังจอ)
          </p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" className={chipCls(system === "all")} onClick={() => setSystem("all")}>
          ทั้งหมด
        </button>
        {chips.map((c) => (
          <button key={c} type="button" className={chipCls(norm(system) === norm(c))} onClick={() => setSystem(c)}>
            {c}
          </button>
        ))}
      </div>

      <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {shown.map((p) => {
          const id = p.id_products ?? p.id;
          const price = minPrice(p);
          const isSender = /sender/i.test(p.category?.name ?? "");
          const img = p.images?.[0]?.url || "/image/logo_white.jpeg";
          return (
            <Link
              key={id}
              href={`/detail_product/${id}`}
              className={`group relative flex w-48 shrink-0 snap-start flex-col overflow-hidden rounded-xl bg-white transition sm:w-auto ${
                isSender
                  ? "border-2 border-amber-400 shadow-[0_6px_20px_rgba(245,158,11,0.18)] hover:shadow-[0_10px_28px_rgba(245,158,11,0.28)]"
                  : "border border-slate-200 hover:border-slate-300 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
              }`}
            >
              {isSender && (
                <span className="absolute left-0 top-0 z-10 rounded-br-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-[#0b1424]">
                  ★ แนะนำ · ต้องใช้คู่กัน
                </span>
              )}
              <img
                src={img}
                alt={p.name}
                className="aspect-[4/3] w-full border-b border-slate-100 object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/image/logo_white.jpeg";
                }}
              />
              <div className="flex flex-1 flex-col gap-1 p-3">
                <span
                  className={`w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    isSender ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {isSender ? "การ์ดส่ง" : "การ์ดรับ (ใช้คู่กันได้)"} · {p.brand}
                </span>
                <h4 className="line-clamp-2 text-xs font-semibold leading-snug text-slate-900 sm:text-sm">{p.name}</h4>
                {price != null && (
                  <p className={`mt-auto pt-1 font-bold text-slate-900 ${isSender ? "text-lg" : "text-sm"}`}>
                    ฿ {price.toLocaleString()}
                  </p>
                )}
                {isSender && price != null && basePrice != null && (
                  <p className="w-fit rounded-md bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800">
                    รวมกับเครื่องนี้ ฿ {(price + basePrice).toLocaleString()}
                  </p>
                )}
                {isSender && (
                  <span className="btn-gold mt-2 flex h-9 items-center justify-center text-sm">ดูและสั่งซื้อ</span>
                )}
              </div>
            </Link>
          );
        })}

        {(missing || system === "all") && (
          <div className="flex w-48 shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-amber-300 bg-white/70 p-4 text-center sm:w-auto">
            <p className="text-sm font-semibold text-slate-700">
              {missing ? `การ์ด ${system} ยังไม่มีในร้าน` : "ใช้ระบบอื่น หรือไม่แน่ใจ?"}
            </p>
            <p className="text-[11px] text-slate-500">ถ่ายรูปการ์ดรับหลังจอส่งมา ร้านช่วยดูให้</p>
            {line && (
              <a
                href={line}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-[#06C755] px-3 py-1.5 text-xs font-bold text-[#06C755] hover:bg-[#06C755] hover:text-white"
              >
                {missing ? "สอบถามราคาทาง LINE" : "ถามทาง LINE"}
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
