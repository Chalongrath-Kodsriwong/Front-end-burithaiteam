"use client";

/**
 * แถบ "แนะนำซื้อคู่กัน" ใต้รูปสินค้า
 *
 * ตั้งจากหน้า management > แก้ไขสินค้า > "แนะนำซื้อคู่กัน"
 *  - แต่ละแถว = 1 หมวด + ตัวกรองยี่ห้อ (ทุกยี่ห้อ / ยี่ห้อเดียวกับสินค้านี้ / เลือกยี่ห้อเอง)
 *  - ซ่อนบางตัวได้ (exclude_ids)
 *  - ไม่ได้ตั้งอะไร หรือไม่มีของเข้าเงื่อนไข → ไม่โชว์แถบเลย
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { extractFinitePrices, isSellableProduct } from "@/app/utils/productVisibility";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

type Rule = {
  id: number;
  category_id: number;
  brand_mode: "all" | "same" | "pick";
  brands: string[];
  exclude_ids: number[];
  category?: { name?: string | null };
};

const norm = (s: any) => String(s ?? "").trim().toLowerCase();
const minPrice = (p: any) => {
  const prices = extractFinitePrices(p);
  return prices.length ? Math.min(...prices) : null;
};

function normalizeProducts(json: any) {
  if (Array.isArray(json?.data?.products)) return json.data.products;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json)) return json;
  return [];
}

export function hasRecommendations(product: any): boolean {
  return Array.isArray(product?.recommendations) && product.recommendations.length > 0;
}

export default function RecommendStrip({ product }: { product: any }) {
  const rules: Rule[] = product?.recommendations ?? [];
  const [all, setAll] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/api/products`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => !cancelled && setAll(normalizeProducts(json).filter(isSellableProduct)))
      .catch((err) => console.error("Error fetching recommended products:", err))
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const groups = useMemo(() => {
    const self = product?.id_products;
    return rules
      .map((r) => ({
        rule: r,
        title: r.category?.name ?? "",
        items: all.filter((p) => {
          if (p.id_category !== r.category_id || p.id_products === self) return false;
          if (r.exclude_ids?.includes(p.id_products)) return false;
          if (r.brand_mode === "same") return norm(p.brand) === norm(product?.brand);
          if (r.brand_mode === "pick") return r.brands.some((b) => norm(b) === norm(p.brand));
          return true;
        }),
      }))
      .filter((g) => g.items.length > 0);
  }, [rules, all, product]);

  if (!loaded || groups.length === 0) return null;

  const current = groups[Math.min(tab, groups.length - 1)];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.05)] sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0b1424] text-amber-400">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" strokeLinecap="round" />
            <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" strokeLinecap="round" />
          </svg>
        </span>
        <div className="min-w-0">
          <h3 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">แนะนำซื้อคู่กัน</h3>
          <p className="text-sm text-slate-600">อุปกรณ์ที่ใช้ร่วมกับสินค้านี้ได้ ร้านคัดมาให้แล้ว</p>
        </div>
      </div>

      {groups.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {groups.map((g, i) => (
            <button
              key={g.rule.id}
              type="button"
              onClick={() => setTab(i)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                g === current
                  ? "border-[#0b1424] bg-[#0b1424] text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
              }`}
            >
              {g.title} <span className="opacity-60">({g.items.length})</span>
            </button>
          ))}
        </div>
      )}

      <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
        {current.items.map((p: any) => {
          const id = p.id_products ?? p.id;
          const price = minPrice(p);
          const img = p.images?.[0]?.url || "/image/logo_white.jpeg";
          return (
            <Link
              key={id}
              href={`/detail_product/${id}`}
              className="group flex w-44 shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-amber-400 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:w-auto"
            >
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
                  {current.title}
                  {p.brand ? ` · ${p.brand}` : ""}
                </span>
                <h4 className="line-clamp-2 text-xs font-semibold leading-snug text-slate-900 sm:text-sm">{p.name}</h4>
                {price != null && (
                  <p className="mt-auto pt-1 text-base font-bold text-slate-900">฿ {price.toLocaleString()}</p>
                )}
                <span className="mt-1 text-xs font-semibold text-amber-700 group-hover:underline">ดูสินค้า →</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
