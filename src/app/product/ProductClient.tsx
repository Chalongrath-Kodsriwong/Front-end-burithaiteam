"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { isSellableProduct, extractFinitePrices } from "@/app/utils/productVisibility";
import ProductCard, { CardProduct, ProductCardSkeleton } from "@/app/components/store/ProductCard";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";
const PER_PAGE = 24;

type Row = CardProduct & { quality?: string; numeric: number[] };

// ใกล้เคียงแบบง่าย: สัดส่วนตัวอักษรของคำค้นที่มีอยู่ในข้อความ
function overlap(q: string, t: string) {
  if (!q || !t) return 0;
  const set = new Set(t.split(""));
  let n = 0;
  for (const ch of q) if (set.has(ch)) n++;
  return n / q.length;
}

export default function ProductClient() {
  const router = useRouter();
  const sp = useSearchParams();

  const category = sp.get("category");
  const brand = sp.get("brand");
  const quality = sp.get("quality");
  const search = sp.get("search")?.trim() || "";
  const sort = sp.get("sortPrice") ? `price-${sp.get("sortPrice")}` : sp.get("sortName") ? `name-${sp.get("sortName")}` : "";
  const inStock = sp.get("instock") === "1";
  const min = sp.has("min") ? Number(sp.get("min")) : null;
  const max = sp.has("max") ? Number(sp.get("max")) : null;

  const [all, setAll] = useState<Row[] | null>(null);
  const [page, setPage] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [minInput, setMinInput] = useState(min !== null ? String(min) : "");
  const [maxInput, setMaxInput] = useState(max !== null ? String(max) : "");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/products`, { cache: "no-store" });
        const json = await res.json();
        const rows: any[] = Array.isArray(json.data) ? json.data.filter(isSellableProduct) : [];
        const unique = Array.from(new Map(rows.map((p) => [p.id_products, p])).values());
        setAll(unique.map((p) => ({ ...p, numeric: extractFinitePrices(p) })));
      } catch {
        setAll([]);
      }
    })();
  }, []);

  useEffect(() => setPage(0), [sp]);

  const setParam = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") params.delete(k);
      else params.set(k, v);
    }
    if (params.get("category") === "All") params.delete("category");
    const qs = params.toString();
    router.push(qs ? `/product?${qs}` : "/product", { scroll: false });
  };

  const categories = useMemo(
    () => Array.from(new Set((all ?? []).map((p) => p.category?.name).filter(Boolean) as string[])),
    [all]
  );
  const brands = useMemo(
    () =>
      Array.from(new Set((all ?? []).map((p) => p.brand).filter((b) => b && b !== "-") as string[])).sort((a, b) =>
        a.localeCompare(b)
      ),
    [all]
  );

  const { results, suggestions } = useMemo(() => {
    if (!all) return { results: [] as Row[], suggestions: [] as Row[] };
    let list = [...all];
    if (category) list = list.filter((p) => p.category?.name?.toLowerCase() === category.toLowerCase());
    if (brand) list = list.filter((p) => p.brand?.toLowerCase() === brand.toLowerCase());
    if (quality) {
      list = list.filter((p) => {
        const q = (p.quality ?? "").toLowerCase();
        return quality === "new" ? /มือ\s*1|new/.test(q) : /มือ\s*2|used/.test(q);
      });
    }
    if (min !== null && Number.isFinite(min)) list = list.filter((p) => p.numeric.some((n) => n >= min));
    if (max !== null && Number.isFinite(max)) list = list.filter((p) => p.numeric.some((n) => n <= max));
    if (inStock) list = list.filter((p) => !p.availability || p.availability.status === "in_stock");

    let sugg: Row[] = [];
    if (search) {
      const s = search.toLowerCase();
      const hit = (p: Row) =>
        [p.name, p.brand, p.category?.name].some((f) => (f ?? "").toLowerCase().includes(s));
      const found = list.filter(hit);
      if (found.length === 0) {
        const q = s.replace(/\s+/g, "");
        sugg = all
          .filter((p) =>
            [p.name, p.brand, p.category?.name].some((f) => overlap(q, (f ?? "").toLowerCase().replace(/\s+/g, "")) >= 0.6)
          )
          .slice(0, 8);
      }
      list = found;
    }

    const lo = (p: Row) => (p.numeric.length ? Math.min(...p.numeric) : 0);
    const hi = (p: Row) => (p.numeric.length ? Math.max(...p.numeric) : 0);
    if (sort === "price-asc") list.sort((a, b) => lo(a) - lo(b));
    if (sort === "price-desc") list.sort((a, b) => hi(b) - hi(a));
    if (sort === "name-az") list.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
    if (sort === "name-za") list.sort((a, b) => (b.name ?? "").localeCompare(a.name ?? ""));
    if (!sort) list.sort((a, b) => b.id_products - a.id_products);
    return { results: list, suggestions: sugg };
  }, [all, category, brand, quality, min, max, inStock, search, sort]);

  const totalPages = Math.max(1, Math.ceil(results.length / PER_PAGE));
  const visible = results.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
  const title = search ? `ผลการค้นหา “${search}”` : category || "สินค้าทั้งหมด";

  const activeChips: { label: string; clear: Record<string, null> }[] = [
    category ? { label: category, clear: { category: null } } : null,
    brand ? { label: brand, clear: { brand: null } } : null,
    quality ? { label: quality === "new" ? "มือ 1" : "มือ 2", clear: { quality: null } } : null,
    min !== null || max !== null
      ? { label: `฿${min ?? 0} – ${max !== null ? `฿${max}` : "ขึ้นไป"}`, clear: { min: null, max: null } }
      : null,
    inStock ? { label: "พร้อมส่ง", clear: { instock: null } } : null,
    search ? { label: `“${search}”`, clear: { search: null } } : null,
  ].filter(Boolean) as any;

  const radio = (checked: boolean) =>
    `flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[15px] transition-colors ${
      checked ? "bg-slate-100 font-semibold text-slate-900" : "text-slate-700 hover:bg-slate-50"
    }`;

  const renderFilters = (p: string) => (
    <div className="flex flex-col gap-7">
      <div>
        <div className="mb-2 font-semibold text-slate-900">หมวดหมู่</div>
        <div className="flex flex-col gap-0.5">
          <button type="button" className={radio(!category)} onClick={() => setParam({ category: null })}>
            ทั้งหมด
          </button>
          {categories.map((c) => (
            <button key={c} type="button" className={radio(category === c)} onClick={() => setParam({ category: c })}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {brands.length > 0 && (
        <div className="border-t border-slate-200 pt-6">
          <div className="mb-2 font-semibold text-slate-900">แบรนด์</div>
          <div className="flex flex-col gap-0.5">
            <button type="button" className={radio(!brand)} onClick={() => setParam({ brand: null })}>
              ทุกแบรนด์
            </button>
            {brands.map((b) => (
              <button key={b} type="button" className={radio(brand === b)} onClick={() => setParam({ brand: b })}>
                {b}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-slate-200 pt-6">
        <div className="mb-3 font-semibold text-slate-900">สภาพสินค้า</div>
        <div className="flex gap-2">
          {[
            { k: "new", label: "มือ 1" },
            { k: "used", label: "มือ 2" },
          ].map(({ k, label }) => (
            <button
              key={k}
              type="button"
              aria-pressed={quality === k}
              onClick={() => setParam({ quality: quality === k ? null : k })}
              className={`h-10 rounded-lg border px-4 text-sm font-medium transition-colors ${
                quality === k ? "border-[#0b1424] bg-[#0b1424] text-white" : "border-slate-300 bg-white text-slate-800 hover:border-slate-400"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <form
        className="border-t border-slate-200 pt-6"
        onSubmit={(e) => {
          e.preventDefault();
          setParam({ min: minInput.trim() || null, max: maxInput.trim() || null });
          setFiltersOpen(false);
        }}
      >
        <div className="mb-3 font-semibold text-slate-900">ช่วงราคา (บาท)</div>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor={`${p}-pmin`}>ราคาต่ำสุด</label>
          <input
            id={`${p}-pmin`}
            inputMode="numeric"
            placeholder="ต่ำสุด"
            value={minInput}
            onChange={(e) => setMinInput(e.target.value.replace(/[^\d]/g, ""))}
            className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none focus:ring-0"
          />
          <span className="text-slate-400">–</span>
          <label className="sr-only" htmlFor={`${p}-pmax`}>ราคาสูงสุด</label>
          <input
            id={`${p}-pmax`}
            inputMode="numeric"
            placeholder="สูงสุด"
            value={maxInput}
            onChange={(e) => setMaxInput(e.target.value.replace(/[^\d]/g, ""))}
            className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none focus:ring-0"
          />
        </div>
        <button type="submit" className="mt-3 h-10 w-full rounded-lg border border-slate-900 text-sm font-semibold text-slate-900 hover:bg-slate-50">
          ใช้ช่วงราคานี้
        </button>
        <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-[15px] text-slate-700">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => setParam({ instock: e.target.checked ? "1" : null })}
            className="h-[18px] w-[18px] rounded border-slate-300 text-[#0b1424] focus:ring-0"
          />
          เฉพาะสินค้าพร้อมส่ง
        </label>
      </form>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-4 pt-6 md:px-8">
      <nav aria-label="breadcrumb" className="flex flex-wrap gap-2 text-sm text-slate-500">
        <Link href="/" className="hover:text-slate-900">หน้าแรก</Link>
        <span>/</span>
        {category || search ? (
          <>
            <Link href="/product" className="hover:text-slate-900">สินค้า</Link>
            <span>/</span>
            <span className="text-slate-900">{search ? "ค้นหา" : category}</span>
          </>
        ) : (
          <span className="text-slate-900">สินค้าทั้งหมด</span>
        )}
      </nav>

      <div className="mb-6 mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-slate-900 sm:text-[34px]">{title}</h1>
          <p className="mt-1 text-slate-600">{all === null ? "กำลังโหลด…" : `${results.length} รายการ`}</p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-900 lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" /> ตัวกรอง
          </button>
          <label htmlFor="sort" className="hidden text-sm text-slate-600 sm:block">เรียงตาม</label>
          <select
            id="sort"
            value={sort}
            onChange={(e) => {
              const v = e.target.value;
              setParam({
                sortPrice: v.startsWith("price-") ? v.slice(6) : null,
                sortName: v.startsWith("name-") ? v.slice(5) : null,
              });
            }}
            className="h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-0 sm:flex-none"
          >
            <option value="">มาใหม่</option>
            <option value="price-asc">ราคาต่ำ → สูง</option>
            <option value="price-desc">ราคาสูง → ต่ำ</option>
            <option value="name-az">ชื่อ A → Z</option>
            <option value="name-za">ชื่อ Z → A</option>
          </select>
        </div>
      </div>

      {activeChips.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {activeChips.map((c: any) => (
            <button
              key={c.label}
              type="button"
              onClick={() => setParam(c.clear)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 hover:border-slate-400"
            >
              {c.label} <X className="h-3.5 w-3.5" aria-label="ลบตัวกรองนี้" />
            </button>
          ))}
          <Link href="/product" className="px-2 text-sm font-semibold text-[#b45309] hover:underline">
            ล้างทั้งหมด
          </Link>
        </div>
      )}

      <div className="flex items-start gap-10">
        <aside className="hidden w-[250px] shrink-0 lg:block">{renderFilters("d")}</aside>

        <section className="min-w-0 flex-1">
          {all === null ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-12 text-center">
              <p className="text-lg font-semibold text-slate-900">ไม่พบสินค้าที่ตรงกับเงื่อนไข</p>
              <p className="mt-1 text-slate-600">ลองเปลี่ยนคำค้นหรือล้างตัวกรอง</p>
              {suggestions.length > 0 && (
                <div className="mt-8 text-left">
                  <p className="mb-4 font-semibold text-slate-900">สินค้าที่ใกล้เคียง</p>
                  <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
                    {suggestions.map((p) => <ProductCard key={p.id_products} product={p} />)}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
                {visible.map((p, i) => <ProductCard key={p.id_products} product={p} priority={i < 4} />)}
              </div>
              {totalPages > 1 && (
                <nav aria-label="เปลี่ยนหน้า" className="mt-10 flex flex-wrap justify-center gap-2">
                  {Array.from({ length: totalPages }).map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-current={i === page ? "page" : undefined}
                      onClick={() => {
                        setPage(i);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className={`h-11 min-w-11 rounded-lg px-3 font-semibold ${
                        i === page ? "bg-[#0b1424] text-white" : "border border-slate-200 text-slate-900 hover:border-slate-400"
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </nav>
              )}
            </>
          )}
        </section>
      </div>

      {/* ตัวกรองบนมือถือ */}
      {filtersOpen && (
        <div className="fixed inset-0 z-[1100] lg:hidden" role="dialog" aria-modal="true" aria-label="ตัวกรองสินค้า">
          <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="ปิด" onClick={() => setFiltersOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-2xl bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <span className="text-lg font-bold">ตัวกรอง</span>
              <button type="button" className="inline-flex h-11 w-11 items-center justify-center" aria-label="ปิด" onClick={() => setFiltersOpen(false)}>
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-5">{renderFilters("m")}</div>
            <div className="border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className="h-12 w-full rounded-lg bg-[#0b1424] font-semibold text-white"
              >
                ดูสินค้า {results.length} รายการ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
