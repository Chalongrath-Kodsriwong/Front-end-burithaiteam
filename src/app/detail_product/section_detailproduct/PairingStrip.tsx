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
      className="-mt-3 mb-5 flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-500 hover:border-slate-300"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-sky-600" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M7 12l5 5 5-5M12 4v13" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>
        ต้องใช้การ์ดส่ง · <span className="text-sky-700">ดูการ์ดที่ใช้คู่กันได้</span>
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
    `rounded-full border px-3 py-1 text-xs transition ${
      on ? "border-sky-600 bg-sky-50 text-sky-700" : "border-slate-200 text-slate-500 hover:border-slate-300"
    }`;

  return (
    <section id={PAIRING_ANCHOR_ID} className="scroll-mt-40 lg:scroll-mt-28">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-xl font-bold tracking-tight text-slate-900">ใช้คู่กันกับเครื่องนี้</h3>
          <p className="text-sm text-slate-500">
            เครื่องนี้ไม่มีการ์ดส่งในตัว เลือกการ์ดให้ตรงกับระบบจอของคุณ (ดูยี่ห้อได้จากการ์ดรับหลังจอ)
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
              className="group flex w-44 shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-slate-300 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:w-auto"
            >
              <img
                src={img}
                alt={p.name}
                className="aspect-[4/3] w-full border-b border-slate-100 object-contain p-3"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/image/logo_white.jpeg";
                }}
              />
              <div className="flex flex-1 flex-col gap-1 p-3">
                <span className="w-fit rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                  {isSender ? "การ์ดส่ง" : "การ์ดรับ"} · {p.brand}
                </span>
                <h4 className="line-clamp-2 text-xs font-semibold leading-snug text-slate-900 sm:text-sm">{p.name}</h4>
                {price != null && (
                  <p className="mt-auto pt-1 text-sm font-bold text-slate-900">฿ {price.toLocaleString()}</p>
                )}
                {isSender && price != null && basePrice != null && (
                  <p className="text-[11px] text-slate-500">
                    รวมกับเครื่องนี้ ฿ {(price + basePrice).toLocaleString()}
                  </p>
                )}
              </div>
            </Link>
          );
        })}

        {(missing || system === "all") && (
          <div className="flex w-44 shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-4 text-center sm:w-auto">
            <p className="text-sm text-slate-600">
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
