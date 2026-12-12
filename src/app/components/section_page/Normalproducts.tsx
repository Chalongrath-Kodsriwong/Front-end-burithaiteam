"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { isSellableProduct } from "@/app/utils/productVisibility";
import ProductCard, { CardProduct, ProductCardSkeleton } from "@/app/components/store/ProductCard";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

/** สินค้าแนะนำ (ใช้ใต้ตะกร้าสินค้า) */
export default function Normalproducts() {
  const [items, setItems] = useState<CardProduct[] | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/products`, { cache: "no-store" });
        const json = await res.json();
        const rows: CardProduct[] = (Array.isArray(json?.data) ? json.data : []).filter(isSellableProduct);
        rows.sort((a, b) => b.id_products - a.id_products);
        setItems(rows.slice(0, 8));
      } catch {
        setItems([]);
      }
    })();
  }, []);

  if (items && items.length === 0) return null;

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">สินค้าแนะนำ</h2>
        <Link href="/product" className="inline-flex items-center gap-1 font-semibold text-[#b45309] hover:underline">
          ดูทั้งหมด <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {items === null
          ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
          : items.map((p) => <ProductCard key={p.id_products} product={p} />)}
      </div>
    </section>
  );
}
