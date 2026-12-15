"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import DetailOfProductShort from "../section_detailproduct/detailOfproductShort";
import DetailOfProductFull from "../section_detailproduct/detailOfproductFull";
import ImageProduct from "../section_detailproduct/ImageProduct";
import SimilarProduct from "../section_detailproduct/similar_product";
import PairingStrip, { needsSenderCard } from "../section_detailproduct/PairingStrip";
import RecommendStrip, { hasRecommendations } from "../section_detailproduct/RecommendStrip";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

type ProductDetailClientProps = {
  id: string;
};

export default function ProductDetailClient({ id }: ProductDetailClientProps) {
  const router = useRouter();

  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const handledIdRef = useRef<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [id]);

  useEffect(() => {
    function handleLogout() {
      router.replace(`/login?redirect=/detail_product/${id}`);
    }

    window.addEventListener("user-logout", handleLogout);
    return () => window.removeEventListener("user-logout", handleLogout);
  }, [id, router]);

  useEffect(() => {
    if (!id) return;
    if (handledIdRef.current === id) return;
    handledIdRef.current = id;

    async function fetchProduct() {
      try {
        const res = await fetch(`${API_URL}/api/products/${id}`, {
          credentials: "include",
        });

        if (res.status === 401) {
          router.replace(`/login?redirect=/detail_product/${id}`);
          return;
        }

        const result = await res.json();
        setProduct(result.data);
      } catch (error) {
        console.error("Error fetching product:", error);
        setProduct(null);
      } finally {
        setLoading(false);
      }
    }

    fetchProduct();
  }, [id, router]);

  if (loading) return (
    <div className="flex items-center justify-center min-h-[40vh] gap-2 text-[#64748b]">
      <span className="w-5 h-5 border-2 border-[#0b1424] border-t-transparent rounded-full animate-spin" />
      กำลังโหลดสินค้า...
    </div>
  );
  if (!product) return (
    <div className="flex items-center justify-center min-h-[40vh] text-[#64748b]">
      ไม่พบสินค้า
    </div>
  );

  return (
    <section className="mx-auto max-w-7xl px-4 pb-4 pt-6 md:px-8">
      <nav aria-label="breadcrumb" className="mb-6 flex flex-wrap gap-2 text-sm text-slate-500">
        <Link href="/" className="hover:text-slate-900">หน้าแรก</Link>
        <span>/</span>
        <Link href="/product" className="hover:text-slate-900">สินค้า</Link>
        {product.category?.name && (
          <>
            <span>/</span>
            <Link href={`/product?category=${encodeURIComponent(product.category.name)}`} className="hover:text-slate-900">
              {product.category.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="line-clamp-1 text-slate-900">{product.name}</span>
      </nav>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-14">
        <div className="min-w-0">
          <ImageProduct product={product} />
        </div>
        <div className="min-w-0 space-y-3">
          <DetailOfProductShort product={product} />
        </div>
      </div>
      {needsSenderCard(product) && (
        <div className="mt-12">
          <PairingStrip product={product} />
        </div>
      )}
      {hasRecommendations(product) && (
        <div className="mt-8">
          <RecommendStrip product={product} />
        </div>
      )}
      <div className="mt-14 space-y-3">
        <DetailOfProductFull product={product} />
      </div>
      <div className="mt-14">
        <SimilarProduct currentProductId={id} currentCategory={product.category?.name ?? ""} />
      </div>
    </section>
  );
}
