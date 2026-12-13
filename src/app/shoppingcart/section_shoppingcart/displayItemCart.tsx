"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { useCart } from "@/app/context/CartContext";
import { useRouter } from "next/navigation";

import { Product } from "@/types/DisplayItemCart";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export default function DisplayItemCart() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectAll, setSelectAll] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [footerFixed, setFooterFixed] = useState(true);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const router = useRouter();
  const { refreshCart } = useCart();

  useEffect(() => {
    if (products.length === 0) return;
    const check = () => {
      if (!sentinelRef.current) return;
      const top = sentinelRef.current.getBoundingClientRect().top;
      // sentinel below footer area → keep fixed; at/above it → release to natural position
      setFooterFixed(top > window.innerHeight - 72);
    };
    window.addEventListener("scroll", check, { passive: true });
    check();
    return () => window.removeEventListener("scroll", check);
  }, [products.length]);

  const loadCart = async () => {
    try {
      const res = await fetch(`${API_URL}/api/carts`, {
        method: "GET",
        credentials: "include",
      });

      if (res.status === 401) {
        router.replace(`/login?redirect=/shoppingcart`);
        return;
      }

      const json = await res.json();
      const items = json?.data?.items || [];

      const mapped: Product[] = items.map((ci: any) => {
        const effectivePrice: number = ci.unit_price;
        const originalPrice: number = ci.original_price ?? ci.unit_price;
        const hasDiscount = originalPrice > effectivePrice;
        const discountPct = hasDiscount
          ? Math.round((1 - effectivePrice / originalPrice) * 100)
          : undefined;

        return {
          cartItemId: ci.id_itemcart,
          id: ci.product.id_products,
          name: ci.product.name,
          branch: ci.product.brand,
          price: effectivePrice,
          discountedPrice: hasDiscount ? effectivePrice : null,
          originalPrice: hasDiscount ? originalPrice : undefined,
          discountPct,
          description: ci.product.short_description ?? "-",
          avatar: ci.product.images?.[0]?.url || "/image/logo_white.jpeg",
          quantity: ci.quantity,
          inventoryId: ci.inventory_id ?? null,
          isPreorder: ci.is_preorder === true,
        };
      });

      // Group items by product id — สินค้าตัวเดียวกันอยู่ติดกัน
      // Group order: by earliest cartItemId in group (ascending)
      // Within group: ascending by cartItemId
      const grouped = new Map<number, typeof mapped>();
      for (const item of mapped) {
        if (!grouped.has(item.id)) grouped.set(item.id, []);
        grouped.get(item.id)!.push(item);
      }
      for (const items of grouped.values()) {
        items.sort((a, b) => a.cartItemId - b.cartItemId);
      }
      const sortedGroups = [...grouped.entries()].sort(
        ([, a], [, b]) => a[0].cartItemId - b[0].cartItemId,
      );
      const sorted = sortedGroups.flatMap(([, items]) => items);

      setProducts(sorted);

      // auto-select item จาก buy now
      const buyNowInventoryId = sessionStorage.getItem("buynow_inventory_id");
      if (buyNowInventoryId) {
        sessionStorage.removeItem("buynow_inventory_id");
        const targetInventoryId = Number(buyNowInventoryId);
        const match = mapped.find((p) => p.inventoryId === targetInventoryId);
        if (match) {
          setSelectedIds([match.cartItemId]);
        } else if (mapped.length > 0) {
          setSelectedIds([mapped[0].cartItemId]);
        }
      }
    } catch (err) {
      console.error("Cart fetch error:", err);
    }
  };

  useEffect(() => {
    loadCart();
  }, []);

  useEffect(() => {
    function handleUserLogout() {
      router.replace(`/login?redirect=/shoppingcart`);
    }
    window.addEventListener("user-logout", handleUserLogout);
    return () => window.removeEventListener("user-logout", handleUserLogout);
  }, [router]);

  const handleIncrease = async (cartItemId: number) => {
    const target = products.find((p) => p.cartItemId === cartItemId);
    if (!target) return;
    try {
      await fetch(`${API_URL}/api/carts/items/${cartItemId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: target.quantity + 1 }),
      });
      await loadCart();
      await refreshCart();
    } catch (err) {
      console.error("Increase quantity error:", err);
    }
  };

  const handleDecrease = async (cartItemId: number) => {
    const target = products.find((p) => p.cartItemId === cartItemId);
    if (!target) return;
    if (target.quantity - 1 < 1) {
      setConfirmDeleteId(cartItemId);
      return;
    }
    try {
      await fetch(`${API_URL}/api/carts/items/${cartItemId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: target.quantity - 1 }),
      });
      await loadCart();
      await refreshCart();
    } catch (err) {
      console.error("Decrease quantity error:", err);
    }
  };

  const confirmDeleteItem = async () => {
    if (!confirmDeleteId) return;
    try {
      await fetch(`${API_URL}/api/carts/items/${confirmDeleteId}`, {
        method: "DELETE",
        credentials: "include",
      });
      setConfirmDeleteId(null);
      await loadCart();
      await refreshCart();
    } catch (err) {
      console.error("Delete item error:", err);
    }
  };

  const toggleItem = (cartItemId: number) => {
    setSelectedIds((prev) =>
      prev.includes(cartItemId)
        ? prev.filter((id) => id !== cartItemId)
        : [...prev, cartItemId],
    );
  };

  const toggleSelectAll = () => {
    if (selectAll) setSelectedIds([]);
    else setSelectedIds(products.map((p) => p.cartItemId));
    setSelectAll(!selectAll);
  };

  const selectedItems = products.filter((p) => selectedIds.includes(p.cartItemId));

  const selectedSummary = selectedItems.reduce(
    (acc, p) => acc + (p.discountedPrice ?? p.price) * p.quantity,
    0,
  );

  const totalSelectedQuantity = selectedItems.reduce((acc, p) => acc + p.quantity, 0);

  if (products.length === 0) {
    return (
      <div className="text-center py-20">
        <div className="text-6xl mb-5">🛒</div>
        <p className="text-[#64748b] text-lg font-medium mb-6">ยังไม่มีสินค้าในตะกร้า</p>
        <Link
          href="/product"
          className="inline-block px-6 py-2.5 text-sm font-bold btn-gold"
        >
          ดูสินค้าทั้งหมด
        </Link>
      </div>
    );
  }

  return (
    <div className={footerFixed ? "pb-24" : ""}>
      {/* Header */}
      <div className="flex flex-col items-center text-center mb-8">
        <span className="section-eyebrow-led mb-3">Shopping Cart</span>
        <h1 className="section-heading">ตะกร้าสินค้า</h1>
      </div>

      {/* Cart items */}
      <div className="space-y-3">
        {products.map((product) => (
          <div
            key={product.cartItemId}
            className="relative flex items-center gap-3 bg-white/95 border border-slate-200 rounded-xl p-3 sm:p-4 hover:border-slate-200 transition-colors"
          >
            {/* Checkbox */}
            <button
              onClick={() => toggleItem(product.cartItemId)}
              className={`w-5 h-5 shrink-0 rounded border flex items-center justify-center transition-all duration-150 ${
                selectedIds.includes(product.cartItemId)
                  ? "bg-[#0b1424] border-[#0b1424]"
                  : "border-slate-300 bg-transparent hover:border-slate-400"
              }`}
            >
              {selectedIds.includes(product.cartItemId) && (
                <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 6l3 3 5-5" />
                </svg>
              )}
            </button>

            {/* Product image */}
            <Link href={`/detail_product/${product.id}`} className="shrink-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden bg-transparent border border-slate-200">
                <img
                  src={product.avatar}
                  alt={product.name}
                  onError={(e) => (e.currentTarget.src = "/image/logo_white.jpeg")}
                  className="w-full h-full object-cover"
                />
              </div>
            </Link>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start gap-2 flex-wrap">
                <Link href={`/detail_product/${product.id}`} className="flex-1 min-w-0">
                  <h3 className="text-sm sm:text-base font-semibold text-[#0f172a] line-clamp-2 leading-snug hover:text-[#b45309] transition-colors">
                    {product.name}
                  </h3>
                </Link>
                {product.isPreorder && (
                  <span className="shrink-0 text-[9px] font-black tracking-widest text-[#b45309] border border-amber-400 bg-amber-50 px-1.5 py-0.5 rounded-sm uppercase whitespace-nowrap">
                    Preorder
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#64748b] mt-0.5">{product.branch}</p>

              {/* Price */}
              {product.originalPrice != null ? (
                <div className="flex flex-wrap items-baseline gap-1.5 mt-1.5">
                  <span className="text-xs text-[#94a3b8] line-through">
                    ฿{product.originalPrice.toLocaleString()}
                  </span>
                  <span className="text-base sm:text-lg font-black text-[#b45309]">
                    ฿{product.price.toLocaleString()}
                  </span>
                  {product.discountPct != null && product.discountPct > 0 && (
                    <span className="text-[10px] font-bold bg-amber-100 border border-amber-400 text-[#b45309] px-1.5 py-0.5 rounded-sm">
                      ลด {product.discountPct}%
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-base sm:text-lg font-black text-[#b45309] mt-1.5">
                  ฿{product.price.toLocaleString()}
                </p>
              )}
            </div>

            {/* Qty controls + delete — อยู่แถวเดียวกัน ถังขยะต่อท้ายปุ่มเพิ่ม/ลด */}
            <div className="flex items-center gap-2.5 shrink-0">
              {/* Qty */}
              <div className="flex items-center">
                <button
                  onClick={() => handleDecrease(product.cartItemId)}
                  className="w-7 h-7 flex items-center justify-center bg-slate-50 border border-slate-200 border-r-0 text-[#b45309] hover:bg-slate-100 rounded-l-sm text-base font-bold transition"
                >
                  −
                </button>
                <span className="w-8 h-7 flex items-center justify-center bg-slate-50 border border-slate-200 text-[#0f172a] text-sm font-bold">
                  {product.quantity}
                </span>
                <button
                  onClick={() => handleIncrease(product.cartItemId)}
                  className="w-7 h-7 flex items-center justify-center bg-slate-50 border border-slate-200 border-l-0 text-[#b45309] hover:bg-slate-100 rounded-r-sm text-base font-bold transition"
                >
                  +
                </button>
              </div>

              {/* Delete — สูง 28px เท่าแถวปุ่ม จะได้อยู่ระนาบเดียวกันพอดี */}
              <button
                onClick={() => setConfirmDeleteId(product.cartItemId)}
                className="w-7 h-7 flex items-center justify-center text-[#94a3b8] hover:text-red-400 hover:bg-[rgba(239,68,68,0.1)] rounded-sm transition-colors"
                title="ลบสินค้า"
                aria-label="ลบสินค้าออกจากตะกร้า"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Sentinel — marks natural footer position */}
      <div ref={sentinelRef} className="h-px" />

      {/* Footer bar */}
      <div className={`z-40 border border-slate-200 bg-white ${footerFixed ? "fixed bottom-0 left-0 right-0 border-x-0 border-b-0 shadow-[0_-4px_16px_rgba(15,23,42,0.08)]" : "relative mt-6 rounded-xl"}`}>
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 ${footerFixed ? "max-w-7xl mx-auto" : ""}`}>
        {/* Select all */}
        <button onClick={toggleSelectAll} className="flex items-center gap-2">
          <div className={`w-5 h-5 shrink-0 rounded border flex items-center justify-center transition-all duration-150 ${
            selectAll
              ? "bg-[#0b1424] border-[#0b1424]"
              : "border-slate-300 bg-transparent hover:border-slate-400"
          }`}>
            {selectAll && (
              <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 6l3 3 5-5" />
              </svg>
            )}
          </div>
          <span className="text-sm text-[#475569]">เลือกทั้งหมด ({products.length} ชิ้น)</span>
        </button>

        {/* Summary + order button */}
        <div className="flex items-center gap-4">
          <div className="text-right">
            <span className="text-xs text-[#64748b]">รวม</span>
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-black text-[#b45309]">
                ฿{selectedSummary.toLocaleString()}
              </span>
              <span className="text-xs text-[#94a3b8]">({totalSelectedQuantity} ชิ้น)</span>
            </div>
          </div>

          {selectedItems.length === 0 ? (
            <span className="cursor-not-allowed rounded-lg bg-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-500 whitespace-nowrap">
              เลือกสินค้าก่อน
            </span>
          ) : (
          <Link
            href={{
              pathname: "/orderbuy",
              query: {
                items: JSON.stringify(
                  selectedItems.map((c) => ({
                    cartItemId: c.cartItemId,
                    id: c.id,
                    quantity: c.quantity,
                    price: c.discountedPrice ?? c.price,
                    name: c.name,
                    avatar: c.avatar,
                  })),
                ),
                itemcart_ids: JSON.stringify(selectedItems.map((c) => c.cartItemId)),
                total: selectedSummary,
                totalQuantity: totalSelectedQuantity,
              },
            }}
            className="btn-gold text-sm px-5 py-2.5 whitespace-nowrap"
          >
            สั่งซื้อสินค้า
          </Link>
          )}
        </div>
      </div>
      </div>

      {/* Bottom actions */}
      <div className="flex justify-end mt-4">
        <Link
          href="/product"
          className="px-4 py-2 text-sm border border-slate-200 text-[#b45309] rounded-sm hover:border-slate-400 hover:bg-slate-50 transition-all"
        >
          ดูสินค้าเพิ่มเติม
        </Link>
      </div>

      {/* Confirm delete modal */}
      {confirmDeleteId !== null && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white/95 border border-slate-200 rounded-xl p-6 text-center w-72">
            <p className="text-base font-semibold text-[#0f172a] mb-5">
              ต้องการลบสินค้านี้ออกจากตะกร้าใช่ไหม?
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={confirmDeleteItem}
                className="btn-gold px-6 py-2 text-sm"
              >
                ใช่ ลบออก
              </button>
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="px-6 py-2 text-sm border border-slate-300 text-[#b45309] rounded-lg hover:bg-slate-100 transition"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
