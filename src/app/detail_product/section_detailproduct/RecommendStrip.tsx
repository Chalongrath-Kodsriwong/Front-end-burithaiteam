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
import { PAIRING_ANCHOR_ID } from "./PairingStrip";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

type Rule = {
  id: number;
  category_id: number;
  brand_mode: "all" | "same" | "pick";
  brands: string[];
  exclude_ids: number[];
  featured_ids?: number[];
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

/**
 * คำนวณสินค้าที่จะแนะนำตามกฎใน management — ใช้ทั้งหน้าสินค้าและหน้าตะกร้า
 * all = รายการสินค้าที่ขายได้ (จาก /api/products)
 */
export function buildRecommendGroups(product: any, all: any[]) {
  const rules: Rule[] = product?.recommendations ?? [];
  const self = product?.id_products;
  return rules
    .map((r) => ({
      rule: r,
      title: r.category?.name ?? "",
      items: all
        .filter((p) => {
          if (p.id_category !== r.category_id || p.id_products === self) return false;
          if (r.exclude_ids?.includes(p.id_products)) return false;
          if (r.brand_mode === "same") return norm(p.brand) === norm(product?.brand);
          if (r.brand_mode === "pick") return r.brands.some((b) => norm(b) === norm(p.brand));
          return true;
        })
        // ตัวที่ร้านตั้ง "★ แนะนำ" ขึ้นก่อน
        .sort((a: any, b: any) => {
          const fa = r.featured_ids?.includes(a.id_products) ? 0 : 1;
          const fb = r.featured_ids?.includes(b.id_products) ? 0 : 1;
          return fa - fb;
        }),
    }))
    .filter((g) => g.items.length > 0);
}

export function normalizeProductList(json: any) {
  return normalizeProducts(json);
}

export function hasRecommendations(product: any): boolean {
  return Array.isArray(product?.recommendations) && product.recommendations.length > 0;
}

export default function RecommendStrip({ product }: { product: any }) {
  const [all, setAll] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);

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

  const groups = useMemo(() => buildRecommendGroups(product, all), [all, product]);

  if (!loaded || groups.length === 0) return null;

  // กรอบเดียว หัวข้อใหญ่ "แนะนำซื้อคู่กัน" แล้วแบ่งเป็นหมวดย่อยเรียงลงมา แต่ละหมวดมีหัวข้อชัด
  return (
    <section
      id={PAIRING_ANCHOR_ID}
      className="scroll-mt-40 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.05)] sm:p-6 lg:scroll-mt-32"
    >
      <div className="mb-5 flex items-start gap-3">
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

      <div className="divide-y divide-slate-100">
      {groups.map((g) => (
        <div key={g.rule.id} className="py-5 first:pt-0 last:pb-0">
          <h4 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
            <span className="h-5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
            {g.title}
            <span className="text-sm font-semibold text-slate-400">({g.items.length})</span>
          </h4>

          <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
            {g.items.map((p: any) => {
              const id = p.id_products ?? p.id;
              const price = minPrice(p);
              const img = p.images?.[0]?.url || "/image/logo_white.jpeg";
              const featured = !!g.rule.featured_ids?.includes(id);
              return (
                <Link
                  key={id}
                  href={`/detail_product/${id}`}
                  className={`group relative flex w-44 shrink-0 snap-start flex-col overflow-hidden rounded-xl bg-white transition sm:w-auto ${
                    featured
                      ? "border-2 border-amber-400 shadow-[0_6px_20px_rgba(245,158,11,0.18)] hover:shadow-[0_10px_28px_rgba(245,158,11,0.28)]"
                      : "border border-slate-200 hover:border-amber-400 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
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
                    {p.brand && (
                      <span className="w-fit rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {p.brand}
                      </span>
                    )}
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
        </div>
      ))}
      </div>
    </section>
  );
}
