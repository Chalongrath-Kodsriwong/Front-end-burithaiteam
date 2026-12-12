"use client";
import "flowbite";
import { useEffect, useState } from "react";
import Link from "next/link";
import { isSellableProduct } from "@/app/utils/productVisibility";
import PreorderBadge from "@/app/components/PreorderBadge";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

function normalizeProducts(json: any) {
  if (!json) return [];
  if (Array.isArray(json?.data?.products)) return json.data.products;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json)) return json;
  return [];
}

export default function SimilarProduct({ currentProductId, currentCategory }: any) {
  const [similarProducts, setSimilarProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchSimilarProducts() {
      try {
        const res = await fetch(`${API_URL}/api/products`, { cache: "no-store" });
        const json = await res.json();
        const products = normalizeProducts(json).filter(isSellableProduct);
        const filtered = products.filter((p: any) => {
          const pid = String(p.id_products ?? p.id);
          const categoryName = p.category?.name ?? "";
          return pid !== String(currentProductId) && categoryName === currentCategory;
        });
        setSimilarProducts(filtered.slice(0, 4));
      } catch (err) {
        console.error("Error fetching similar products:", err);
      } finally {
        setLoading(false);
      }
    }
    if (currentProductId && currentCategory !== undefined) {
      fetchSimilarProducts();
    }
  }, [String(currentProductId), String(currentCategory)]);

  const extractPriceFromBackendFormat = (p: any) => {
    if (!Array.isArray(p.prices) || p.prices.length === 0) return "0";
    const prices = p.prices.map((x: any) => Number(x)).filter((n: number) => !isNaN(n));
    if (prices.length === 1) return prices[0].toLocaleString();
    if (prices.length > 1) return `${Math.min(...prices).toLocaleString()} - ${Math.max(...prices).toLocaleString()}`;
    return "0";
  };

  if (loading) return (
    <div className="flex items-center gap-2 text-[#64748b] text-sm p-4">
      <span className="w-4 h-4 border-2 border-[#0b1424] border-t-transparent rounded-full animate-spin" />
      กำลังโหลดสินค้าที่ใกล้เคียง...
    </div>
  );

  if (similarProducts.length === 0) return null;

  return (
    <div>

      {/* Section header */}
      <div className="flex items-center gap-3 mb-5">
        <h3 className="text-2xl font-bold tracking-tight text-slate-900">
          สินค้าที่ใกล้เคียง
        </h3>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
        {similarProducts.map((p) => {
          const image = p.images?.length > 0 ? p.images[0].url : "/image/logo_white.jpeg";
          const priceText = extractPriceFromBackendFormat(p);

          return (
            <Link
              key={p.id_products ?? p.id}
              href={`/detail_product/${p.id_products ?? p.id}`}
              className="group h-full"
            >
              <div className="h-full flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)]
                hover:border-slate-300
               
                transition-all duration-300">

                {/* Image */}
                <div className="relative overflow-hidden bg-white border-b border-slate-100">
                  <img
                    src={image}
                    alt={p.name}
                    className="w-full aspect-square object-contain p-3 group-hover:scale-[1.03] transition-transform duration-300"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/image/logo_white.jpeg"; }}
                  />
                </div>

                {/* Info */}
                <div className="flex flex-col flex-1 p-3.5 sm:p-4 gap-1">
                  <h4 className="text-xs sm:text-sm font-semibold text-[#0f172a] line-clamp-2 leading-snug">
                    {p.name}
                  </h4>
                  {p.preorder ? (
                    <PreorderBadge preorder={p.preorder} />
                  ) : (
                    <p className="text-slate-900 text-sm sm:text-base font-bold mt-auto pt-1">
                      ฿ {priceText}
                    </p>
                  )}
                  <p className="text-[#64748b] text-[11px]">{p.brand}</p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
