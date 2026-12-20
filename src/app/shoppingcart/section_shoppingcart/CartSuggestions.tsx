"use client";

/**
 * "ลืมซื้ออันนี้มั้ย?" ในหน้าตะกร้า
 *
 * รวมสินค้าที่ตั้ง "แนะนำซื้อคู่กัน" ไว้ (management > แก้ไขสินค้า) ของทุกชิ้นในตะกร้า
 *  - ตัดของที่อยู่ในตะกร้าแล้วออก, ไม่ซ้ำกัน
 *  - ตัวที่ติด ★ แนะนำ ขึ้นก่อน, โชว์สูงสุด 8 ชิ้น
 *  - บอกว่าแนะนำเพราะใช้คู่กับชิ้นไหนในตะกร้า
 *  - ไม่มีอะไรจะแนะนำ → ไม่โชว์เลย
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/app/context/CartContext";
import { extractFinitePrices, isSellableProduct } from "@/app/utils/productVisibility";
import { buildRecommendGroups, normalizeProductList } from "@/app/detail_product/section_detailproduct/RecommendStrip";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";
const MAX_ITEMS = 8;

const minPrice = (p: any) => {
  const prices = extractFinitePrices(p);
  return prices.length ? Math.min(...prices) : null;
};

export default function CartSuggestions() {
  const { cartItems } = useCart();
  const cartIds = useMemo(
    () => [...new Set(cartItems.map((c: any) => Number(c.id)).filter(Boolean))].sort((a, b) => a - b),
    [cartItems]
  );
  const key = cartIds.join(",");

  const [all, setAll] = useState<any[]>([]);
  const [details, setDetails] = useState<Record<number, any>>({});

  // รายการสินค้าที่ขายได้ — โหลดครั้งเดียว
  useEffect(() => {
    fetch(`${API_URL}/api/products`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => setAll(normalizeProductList(json).filter(isSellableProduct)))
      .catch(() => {});
  }, []);

  // รายละเอียด (มีกฎแนะนำ) ของสินค้าในตะกร้าที่ยังไม่ได้โหลด
  useEffect(() => {
    const missing = cartIds.filter((id) => !(id in details));
    if (missing.length === 0) return;
    let cancelled = false;
    Promise.all(
      missing.map((id) =>
        fetch(`${API_URL}/api/products/${id}`, { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((json) => [id, json?.data ?? null] as const)
          .catch(() => [id, null] as const)
      )
    ).then((rows) => {
      if (cancelled) return;
      setDetails((d) => {
        const next = { ...d };
        rows.forEach(([id, p]) => (next[id] = p));
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const suggestions = useMemo(() => {
    const inCart = new Set(cartIds);
    const picked = new Map<number, { p: any; featured: boolean; forName: string; category: string }>();
    for (const id of cartIds) {
      const prod = details[id];
      if (!prod) continue;
      for (const g of buildRecommendGroups(prod, all)) {
        for (const p of g.items) {
          const pid = p.id_products;
          if (inCart.has(pid)) continue;
          const featured = !!g.rule.featured_ids?.includes(pid);
          const prev = picked.get(pid);
          if (!prev || (featured && !prev.featured)) {
            picked.set(pid, { p, featured, forName: prod.name ?? "", category: g.title });
          }
        }
      }
    }
    return [...picked.values()].sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, MAX_ITEMS);
  }, [cartIds, details, all]);

  if (suggestions.length === 0) return null;

  return (
    <section className="rounded-2xl border border-amber-200 bg-gradient-to-b from-amber-50/60 to-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.05)] sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0b1424]">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="9.5" cy="20" r="1.2" />
            <circle cx="17" cy="20" r="1.2" />
          </svg>
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">ลืมซื้ออันนี้มั้ย?</h2>
          <p className="text-sm text-slate-600">อุปกรณ์ที่ต้องใช้คู่กับสินค้าในตะกร้าของคุณ ซื้อครบในรอบเดียว</p>
        </div>
      </div>

      <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {suggestions.map(({ p, featured, forName, category }) => {
          const id = p.id_products;
          const price = minPrice(p);
          const img = p.images?.[0]?.url || "/image/logo_white.jpeg";
          return (
            <Link
              key={id}
              href={`/detail_product/${id}`}
              className={`group relative flex w-48 shrink-0 snap-start flex-col overflow-hidden rounded-xl bg-white transition sm:w-auto ${
                featured
                  ? "border-2 border-amber-400 shadow-[0_6px_20px_rgba(245,158,11,0.18)]"
                  : "border border-slate-200 hover:border-amber-400"
              }`}
            >
              {featured && (
                <span className="absolute left-0 top-0 z-10 rounded-br-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-[#0b1424]">
                  ★ แนะนำ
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
                <span className="w-fit rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                  {category}
                  {p.brand ? ` · ${p.brand}` : ""}
                </span>
                <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-slate-900 sm:text-sm">{p.name}</h3>
                <p className="line-clamp-1 text-[11px] text-slate-500">ใช้คู่กับ: {forName}</p>
                {price != null && (
                  <p className="mt-auto pt-1 text-base font-bold text-slate-900">฿ {price.toLocaleString()}</p>
                )}
                <span className="mt-1 text-xs font-semibold text-amber-700 group-hover:underline">ดูและเพิ่มลงตะกร้า →</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
