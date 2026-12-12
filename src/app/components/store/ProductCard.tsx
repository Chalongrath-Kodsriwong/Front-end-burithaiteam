"use client";

import Link from "next/link";
import Image from "next/image";
import PriceTag from "@/app/components/PriceTag";
import ProductBadges, { Availability } from "@/app/components/ProductBadges";

/**
 * การ์ดสินค้าแบบเดียวทั้งเว็บ (หน้าแรก / หน้ารวมสินค้า / สินค้าที่คล้ายกัน)
 * รับข้อมูลดิบจาก /api/products, /api/products/topsell, /api/products/newsell ได้เลย
 */
export type CardProduct = {
  id_products: number;
  name?: string;
  brand?: string | null;
  images?: { url?: string }[];
  prices?: number[];
  discount?: { finalPrices?: number[] } | null;
  preorder?: any;
  bestDiscount?: any;
  availability?: Availability | null;
  category?: { name?: string } | null;
};

export function toNumbers(arr?: unknown[]) {
  return (arr ?? []).map(Number).filter((n) => Number.isFinite(n) && n > 0);
}

export default function ProductCard({
  product,
  topSeller = false,
  priority = false,
}: {
  product: CardProduct;
  topSeller?: boolean;
  priority?: boolean;
}) {
  const img = product.images?.find((i) => i?.url)?.url;
  const meta = [product.brand && product.brand !== "-" ? product.brand : null, product.category?.name]
    .filter(Boolean)
    .join(" · ");
  const status = product.availability?.status;

  return (
    <Link
      href={`/detail_product/${product.id_products}`}
      className="product-card group flex h-full flex-col overflow-hidden"
    >
      <div className="relative aspect-square w-full overflow-hidden border-b border-slate-100 bg-white">
        {img ? (
          <Image
            src={img}
            alt={product.name ?? ""}
            fill
            sizes="(min-width: 1280px) 300px, (min-width: 768px) 33vw, 50vw"
            className="object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]"
            unoptimized={img.startsWith("http")}
            priority={priority}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">ไม่มีรูปสินค้า</div>
        )}
        <ProductBadges
          discountPercent={product.bestDiscount?.discountPercent ?? null}
          topSeller={topSeller}
          availability={product.availability ?? null}
        />
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3.5 sm:p-4">
        {meta && (
          <div className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
            {meta}
          </div>
        )}
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900 sm:text-[15px]">
          {product.name ?? "ไม่มีชื่อสินค้า"}
        </h3>
        <div className="mt-auto pt-2">
          <PriceTag
            prices={toNumbers(product.prices)}
            finalPrices={toNumbers(product.discount?.finalPrices)}
            preorder={product.preorder ?? null}
            bestDiscount={product.bestDiscount ?? null}
            size="lg"
          />
          {status === "in_stock" && <div className="mt-1 text-xs text-green-700 sm:text-[13px]">พร้อมส่ง</div>}
          {status === "preorder" && <div className="mt-1 text-xs text-[#b45309] sm:text-[13px]">สั่งจองล่วงหน้า</div>}
          {status === "sold_out" && <div className="mt-1 text-xs text-slate-500 sm:text-[13px]">สินค้าหมด</div>}
        </div>
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <div className="aspect-square animate-pulse bg-slate-100" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
        <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
        <div className="h-5 w-1/3 animate-pulse rounded bg-slate-100" />
      </div>
    </div>
  );
}
