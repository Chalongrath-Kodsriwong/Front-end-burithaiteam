"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { isSellableProduct } from "@/app/utils/productVisibility";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";

export default function NavSearchBar() {
  const router = useRouter();
  const inputId = useId();
  const boxRef = useRef<HTMLFormElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const runSearch = async (value: string) => {
    if (!value.trim()) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }
    try {
      const queries = ["productName", "categoryName", "brandName"].map(
        (k) => `${API_BASE_URL}/api/products/search?${k}=${encodeURIComponent(value)}`
      );
      const responses = await Promise.all(queries.map((url) => fetch(url).catch(() => null)));
      const jsons = await Promise.all(responses.map((res) => (res && res.ok ? res.json() : null)));
      const all = jsons.filter((j) => j?.data?.products).flatMap((j) => j.data.products);
      const unique = Array.from(new Map(all.map((p: any) => [p.id_products, p])).values()).filter(isSellableProduct);
      setSuggestions(unique.slice(0, 8));
      setIsOpen(true);
    } catch {
      setSuggestions([]);
    }
  };

  const handleChange = (value: string) => {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => runSearch(value), 250);
  };

  const go = (term: string) => {
    setIsOpen(false);
    setSuggestions([]);
    const t = term.trim();
    router.push(t ? `/product?search=${encodeURIComponent(t)}` : "/product");
  };

  return (
    <form
      ref={boxRef}
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault();
        go(query);
      }}
    >
      <label htmlFor={inputId} className="sr-only">
        ค้นหาสินค้า
      </label>
      <div className="flex h-11 items-center gap-2 rounded-lg border border-transparent bg-white pl-3.5 pr-1 transition-colors focus-within:border-[#f5b800]">
        <Search className="h-[18px] w-[18px] shrink-0 text-slate-500" aria-hidden="true" />
        <input
          id={inputId}
          type="search"
          autoComplete="off"
          className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-0"
          placeholder="ค้นหารุ่น ยี่ห้อ หรือหมวดหมู่"
          value={query}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => suggestions.length > 0 && setIsOpen(true)}
        />
        <button
          type="submit"
          className="h-9 shrink-0 rounded-md bg-[#f5b800] px-3.5 text-sm font-semibold text-[#0b1424] hover:bg-[#e0a800]"
        >
          ค้นหา
        </button>
      </div>

      {isOpen && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 z-50 mt-1.5 max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 text-sm shadow-lg">
          {suggestions.map((item: any) => (
            <li key={item.id_products}>
              <button
                type="button"
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-slate-900 hover:bg-slate-50"
                onClick={() => {
                  setQuery("");
                  router.push(`/detail_product/${item.id_products}`);
                  setIsOpen(false);
                }}
              >
                {item.images?.[0]?.url ? (
                  <Image
                    src={item.images[0].url}
                    alt=""
                    width={36}
                    height={36}
                    className="h-9 w-9 shrink-0 rounded border border-slate-100 object-contain"
                    unoptimized={item.images[0].url.startsWith("http")}
                  />
                ) : (
                  <span className="h-9 w-9 shrink-0 rounded bg-slate-100" />
                )}
                <span className="line-clamp-2">{item.name}</span>
              </button>
            </li>
          ))}
          <li className="border-t border-slate-100">
            <button
              type="button"
              className="w-full px-3 py-2 text-left font-semibold text-[#b45309] hover:bg-slate-50"
              onClick={() => go(query)}
            >
              ดูผลการค้นหาทั้งหมดของ “{query}”
            </button>
          </li>
        </ul>
      )}
    </form>
  );
}
