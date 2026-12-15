"use client";

import { useRouter, useParams, useSearchParams } from "next/navigation";
import LineConsultButton from "@/app/components/LineConsultButton";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Heart, Share2, Copy, Check } from "lucide-react";
import { FaFacebook, FaInstagram, FaWeixin } from "react-icons/fa";
import { SiLine } from "react-icons/si";
import { useCart } from "@/app/context/CartContext";
import ProductDownloads from "./ProductDownloads";
import { PairingHint, needsSenderCard } from "./PairingStrip";
import { hasRecommendations } from "./RecommendStrip";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export default function DetailOfProductShort({ product }: any) {
  const router = useRouter();
  const { id } = useParams();
  const searchParams = useSearchParams();
  const handledActionRef = useRef<string | null>(null);
  const { addToCart } = useCart();

  const productVariants = useMemo(
    () => (Array.isArray(product?.variants) ? product.variants : []),
    [product?.variants],
  );

  const hasVisibleVariant = productVariants.some(
    (variant: any) => `${variant?.variant_name ?? ""}`.trim().length > 0,
  );

  const extractPriceRange = (product: any) => {
    const variants = Array.isArray(product?.variants) ? product.variants : [];
    if (variants.length === 0) return "0";

    const prices = variants
      .flatMap((v: any) =>
        Array.isArray(v?.inventories)
          ? v.inventories.map((i: any) => Number(i.price))
          : [],
      )
      .filter((n: number) => !isNaN(n));

    if (prices.length <= 0) return "0";
    if (prices.length === 1) return prices[0].toLocaleString();

    return `${Math.min(...prices).toLocaleString()} - ${Math.max(...prices).toLocaleString()}`;
  };

  const priceText = extractPriceRange(product);
  const currentProductId = Number(product?.id_products || 0);

  const [quantity, setQuantity] = useState(1);
  const increaseQty = () => setQuantity((q) => q + 1);
  const decreaseQty = () => setQuantity((q) => (q > 1 ? q - 1 : 1));

  const allInventories = useMemo(
    () =>
      productVariants.flatMap((v: any) =>
        Array.isArray(v?.inventories)
          ? v.inventories.map((inv: any) => ({
              ...inv,
              variant_name: v.variant_name,
              variant_id: v.variant_id,
            }))
          : [],
      ),
    [productVariants],
  );

  const [selectedInventory, setSelectedInventory] = useState<any>(null);

  useEffect(() => {
    if (hasVisibleVariant) return;
    if (allInventories.length === 0) return;
    setSelectedInventory((current: any) => current ?? allInventories[0]);
  }, [allInventories, hasVisibleVariant]);

  const variantId = Number(selectedInventory?.variant_id);
  const inventoryId = Number(selectedInventory?.inventory_id);

  const purchaseMode: string = selectedInventory?.purchase_mode ?? "normal";

  // สินค้าที่มีหลายตัวเลือกจะยังไม่มี selectedInventory จนกว่าลูกค้าจะกดเลือก
  const hasSelection: boolean = !!selectedInventory;

  // ภาพรวมของสินค้าทั้งชิ้น — ใช้ตอนที่ลูกค้ายังไม่ได้เลือกตัวเลือกไหน
  const allOutOfStock: boolean =
    allInventories.length > 0 &&
    allInventories.every((inv: any) => Number(inv?.stock ?? 0) <= 0);
  const anyPreorderAvailable: boolean = allInventories.some((inv: any) => {
    const m = inv?.purchase_mode ?? "normal";
    return m === "both" || m === "preorder_only";
  });

  // เลือกแล้ว → ดูของตัวที่เลือก · ยังไม่เลือก → ดูภาพรวมทั้งสินค้า
  // (ทุกตัวเลือกหมด = บอกว่าหมดได้เลย ไม่ต้องรอให้กดเลือกก่อน)
  const outOfStock: boolean = hasSelection
    ? Number(selectedInventory?.stock ?? 0) <= 0
    : allOutOfStock;
  const preorderAvailable: boolean = hasSelection
    ? purchaseMode === "both" || purchaseMode === "preorder_only"
    : anyPreorderAvailable;
  const canBuyNormal: boolean = purchaseMode !== "preorder_only" && !outOfStock;

  const preorderDiscount: number | null = selectedInventory?.preorder_discount ?? null;
  const preorderReleaseDate: string | null = selectedInventory?.preorder_release_date ?? null;
  const preorderPrice = preorderDiscount != null
    ? Math.round((selectedInventory?.price ?? 0) * (1 - preorderDiscount / 100))
    : null;

  // Discount: per-inventory regular_discount OR product-level campaign discount (PERCENTAGE type)
  // ส่วนลดปกติหมดอายุแล้วไม่แสดง (ว่างไว้ = ลดตลอดไม่มีกำหนด)
  const regularDiscountEnd = selectedInventory?.regular_discount_end_date;
  const regularDiscountActive: boolean =
    !regularDiscountEnd || new Date(regularDiscountEnd).getTime() > Date.now();
  const regularDiscountPct: number = regularDiscountActive
    ? (selectedInventory?.regular_discount ?? 0)
    : 0;
  const campaignDiscountPct: number =
    product?.discount?.discountType?.toLowerCase() === "percentage"
      ? (product?.discount?.discountValue ?? 0)
      : 0;
  const bestDiscountPct = Math.max(regularDiscountPct, campaignDiscountPct);
  const discountedPrice =
    bestDiscountPct > 0 && selectedInventory
      ? Math.round((selectedInventory.price ?? 0) * (1 - bestDiscountPct / 100))
      : null;

  const displayPrice = selectedInventory
    ? selectedInventory.price.toLocaleString()
    : priceText;

  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [wishlistMsg, setWishlistMsg] = useState("");

  const clearPendingActionParams = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("action");
    params.delete("productId");
    params.delete("variantId");
    params.delete("inventoryId");
    params.delete("qty");
    const pid = Array.isArray(id) ? id[0] : String(id);
    const query = params.toString();
    router.replace(query ? `/detail_product/${pid}?${query}` : `/detail_product/${pid}`);
  };

  useEffect(() => {
    const action = searchParams.get("action");
    if (!action || (action !== "add_to_cart" && action !== "buy_now")) return;
    const username = localStorage.getItem("username");
    if (!username) return;
    const actionProductId = Number(searchParams.get("productId") || "0");
    const actionVariantId = Number(searchParams.get("variantId") || "0");
    const actionInventoryId = Number(searchParams.get("inventoryId") || "0");
    const actionQty = Math.max(1, Number(searchParams.get("qty") || "1"));
    if (!currentProductId || actionProductId !== currentProductId) return;
    const key = `${action}:${actionProductId}:${actionVariantId}:${actionInventoryId}:${actionQty}`;
    if (handledActionRef.current === key) return;
    const inventory = allInventories.find(
      (inv: any) =>
        Number(inv.variant_id) === actionVariantId &&
        Number(inv.inventory_id) === actionInventoryId,
    );
    if (!inventory) return;
    handledActionRef.current = key;
    setSelectedInventory(inventory);
    setQuantity(actionQty);
    (async () => {
      try {
        await addToCart(currentProductId, actionQty, actionVariantId, actionInventoryId);
        if (action === "buy_now") {
          sessionStorage.setItem("buynow_inventory_id", String(actionInventoryId));
          router.replace("/shoppingcart");
          return;
        }
        clearPendingActionParams();
      } catch (error) {
        console.error("Auto add-to-cart after login failed:", error);
        handledActionRef.current = null;
        alert("ไม่สามารถเพิ่มสินค้าหลัง login ได้ กรุณาลองใหม่");
      }
    })();
  }, [searchParams, currentProductId, allInventories, addToCart, id, router]);

  const handleAddToCartClick = () => {
    if (!selectedInventory) { alert("กรุณาเลือกสินค้า"); return; }
    const username = localStorage.getItem("username");
    if (!username) {
      const pid = Array.isArray(id) ? id[0] : String(id);
      router.replace(
        `/login?redirect=${encodeURIComponent(
          `/detail_product/${pid}?action=add_to_cart&productId=${currentProductId}&variantId=${variantId}&inventoryId=${inventoryId}&qty=${quantity}`
        )}`
      );
      return;
    }
    addToCart(currentProductId, quantity, variantId, inventoryId);
  };

  const handleBuyNow = async () => {
    if (!selectedInventory) { alert("กรุณาเลือกสินค้า"); return; }
    const username = localStorage.getItem("username");
    if (!username) {
      const pid = Array.isArray(id) ? id[0] : String(id);
      router.replace(
        `/login?redirect=${encodeURIComponent(
          `/detail_product/${pid}?action=buy_now&productId=${currentProductId}&variantId=${variantId}&inventoryId=${inventoryId}&qty=${quantity}`
        )}`
      );
      return;
    }
    try {
      await addToCart(currentProductId, quantity, variantId, inventoryId);
      sessionStorage.setItem("buynow_inventory_id", String(inventoryId));
      router.push("/shoppingcart");
    } catch (error) {
      console.error("Buy now error:", error);
      alert("ไม่สามารถเพิ่มสินค้าลงตะกร้าได้");
    }
  };

  const handlePreorder = async () => {
    if (!selectedInventory) { alert("กรุณาเลือกสินค้า"); return; }
    const username = localStorage.getItem("username");
    if (!username) {
      const pid = Array.isArray(id) ? id[0] : String(id);
      router.replace(
        `/login?redirect=${encodeURIComponent(
          `/detail_product/${pid}?action=buy_now&productId=${currentProductId}&variantId=${variantId}&inventoryId=${inventoryId}&qty=${quantity}`
        )}`
      );
      return;
    }
    try {
      await addToCart(currentProductId, quantity, variantId, inventoryId, true);
      sessionStorage.setItem("buynow_inventory_id", String(inventoryId));
      sessionStorage.setItem("buynow_is_preorder", "true");
      router.push("/shoppingcart");
    } catch (error) {
      console.error("Preorder error:", error);
      alert("ไม่สามารถสั่ง Preorder ได้");
    }
  };

  const pid = Array.isArray(id) ? id[0] : String(id);
  const productUrl = `https://burithaiteam.com/detail_product/${pid}`;

  const [showShare, setShowShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShowShare(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(productUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareFacebook = async () => {
    const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isIOS && navigator.share) {
      try { await navigator.share({ title: product?.name ?? "สินค้า BuriThaiTeam", url: productUrl }); return; }
      catch { /* cancelled */ }
    }
    window.location.href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(productUrl)}`;
  };

  const handleShareLine = () => {
    window.open(`https://line.me/R/msg/text/?${encodeURIComponent(productUrl)}`, "_blank", "noopener,noreferrer");
  };

  const handleShareInstagram = async () => {
    await navigator.clipboard.writeText(productUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareWeChat = async () => {
    await navigator.clipboard.writeText(productUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAddWishlist = async () => {
    try {
      setWishlistMsg("");
      setWishlistLoading(true);
      const res = await fetch(`${API_URL}/api/wish-list`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: currentProductId }),
      });
      if (res.status === 401 || res.status === 403) {
        router.replace(`/login?redirect=/detail_product/${id}`);
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setWishlistMsg(res.status === 409 ? "สินค้านี้อยู่ใน Wishlist แล้ว ❤️" : (json?.message || "เพิ่ม Wishlist ไม่สำเร็จ"));
        return;
      }
      setWishlistMsg("เพิ่มสินค้าเข้า Wishlist แล้ว ✅");
    } catch (e) {
      console.error(e);
      setWishlistMsg("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้");
    } finally {
      setWishlistLoading(false);
      setTimeout(() => setWishlistMsg(""), 2000);
    }
  };

  if (!product) return <div>กำลังโหลดสินค้า...</div>;

  return (
    <div>

      {/* Category + Brand */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="led-badge">
          <span className="led-badge-dot" />
          {product.category?.name ?? "-"}
        </span>
        <span className="text-[10px] font-bold tracking-widest text-[#b45309]/80 uppercase border border-amber-200 px-2.5 py-1 rounded-sm">
          {product.brand ?? "-"}
        </span>
      </div>

      {/* Product name */}
      <h2 className="text-2xl sm:text-[32px] font-bold tracking-tight text-slate-900 mb-3 leading-snug break-words">
        {product.name}
      </h2>

      {/* Price */}
      <div className="mb-6 border-y border-slate-200 py-5">
        <span className="text-sm text-slate-500 block mb-1">ราคา</span>
        {discountedPrice != null ? (
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-sm text-[#94a3b8] line-through">
              ฿ {displayPrice}
            </span>
            <span className="text-3xl sm:text-[36px] font-bold text-slate-900">
              ฿ {discountedPrice.toLocaleString()}
            </span>
            <span className="text-xs font-semibold bg-red-50 border border-red-200 text-red-700 px-2 py-0.5 rounded">
              ลด {bestDiscountPct}%
            </span>
          </div>
        ) : (
          <span className="text-3xl sm:text-[36px] font-bold text-slate-900">
            ฿ {displayPrice}
          </span>
        )}
      </div>

      {/* Processor ที่ไม่มีการ์ดส่งในตัว — บอกเบาๆ แล้วพาลงไปแถบ "ใช้คู่กันกับเครื่องนี้" */}
      {needsSenderCard(product) && hasRecommendations(product) && <PairingHint />}

      {/* Variants */}
      {hasVisibleVariant && (
        <div className="mb-5">
          <div className="text-sm font-semibold text-slate-900 mb-2">
            {product.variants?.[0]?.variant_name || "ตัวเลือกสินค้า"}
          </div>
          <div className="flex flex-wrap gap-2">
            {allInventories.map((inv: any) => {
              // ตัวเลือกที่ของหมดแต่เปิดสั่งจอง ต้องยังกดเลือกได้ ไม่งั้นลูกค้าไปต่อไม่ได้เลย
              const invMode = inv?.purchase_mode ?? "normal";
              const invPreorderable = invMode === "both" || invMode === "preorder_only";
              const invOutOfStock = Number(inv?.stock ?? 0) <= 0;
              const invDisabled = invOutOfStock && !invPreorderable;
              const isSelected = selectedInventory?.inventory_id === inv.inventory_id;

              return (
                <button
                  key={inv.inventory_id}
                  onClick={() => setSelectedInventory(inv)}
                  disabled={invDisabled}
                  title={
                    invDisabled
                      ? "สินค้าหมด"
                      : invOutOfStock
                        ? "สินค้าหมด — สั่งจองล่วงหน้าได้"
                        : undefined
                  }
                  className={`px-4 h-11 text-sm font-semibold rounded-lg border transition-colors flex items-center gap-1.5
                    ${isSelected
                      ? "border-[#0b1424] ring-1 ring-[#0b1424] text-slate-900"
                      : invOutOfStock && invPreorderable
                        ? "border-amber-300 text-[#b45309] hover:border-amber-400 hover:text-[#b45309]"
                        : "border-slate-200 text-[#475569] hover:border-slate-300 hover:text-[#334155]"
                    }
                    ${invDisabled ? "opacity-40 cursor-not-allowed line-through" : "cursor-pointer"}`}
                >
                  {inv.inventory_name}
                  {invOutOfStock && invPreorderable && (
                    <span className="text-[9px] font-bold px-1 py-[1px] rounded-sm bg-amber-100 border border-amber-400 text-[#b45309] whitespace-nowrap">
                      จองได้
                    </span>
                  )}
                  {invDisabled && (
                    <span className="text-[9px] font-bold px-1 py-[1px] rounded-sm bg-[rgba(148,163,184,0.15)] border border-[rgba(148,163,184,0.4)] text-[#94A3B8] whitespace-nowrap no-underline">
                      หมด
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Qty control */}
      <div className="flex items-center mb-5">
        <button
          onClick={decreaseQty}
          className="w-12 h-12 flex items-center justify-center bg-white border border-slate-300 border-r-0 text-slate-900 hover:bg-slate-50 rounded-l-lg text-xl transition"
        >
          −
        </button>
        <input
          type="text"
          value={quantity}
          readOnly
          className="w-14 h-12 text-center bg-white border border-slate-300 text-slate-900 text-base font-semibold outline-none focus:ring-0"
        />
        <button
          onClick={increaseQty}
          className="w-12 h-12 flex items-center justify-center bg-white border border-slate-300 border-l-0 text-slate-900 hover:bg-slate-50 rounded-r-lg text-xl transition"
        >
          +
        </button>
      </div>

      {/* CTA Buttons */}
      <div className="flex flex-col gap-3 mb-5">
        {canBuyNormal && (
          <div className="flex flex-col sm:flex-row gap-3">
            <button onClick={handleBuyNow} className="btn-gold flex-1 h-[52px] text-base">
              ซื้อสินค้า
            </button>
            <button onClick={handleAddToCartClick} className="flex-1 h-[52px] rounded-lg bg-[#0b1424] text-base font-semibold text-white hover:bg-[#1e293b] transition-colors">
              เพิ่มลงตะกร้า ({quantity})
            </button>
          </div>
        )}

        {/* ช่างมักถามว่าใช้กับงานที่มีอยู่ได้มั้ยก่อนตัดสินใจ วางไว้ใต้ปุ่มซื้อ
            เพื่อไม่ให้แย่งความสนใจจากการกดซื้อ แต่ยังอยู่ในสายตา */}
        <LineConsultButton productName={product?.name} />

        {/* ของหมดแต่เปิดสั่งจอง และยังไม่ได้เลือกตัวเลือก — ชวนให้เลือกก่อน */}
        {!hasSelection && outOfStock && preorderAvailable && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-center">
            <p className="text-sm font-bold text-[#b45309]">สินค้าหมด — เปิดให้สั่งจอง (Preorder)</p>
            <p className="mt-0.5 text-[11px] text-[#475569]">
              กดเลือกตัวเลือกที่มีป้าย “จองได้” ด้านบน เพื่อดูราคาและเงื่อนไขการสั่งจอง
            </p>
          </div>
        )}

        {/* เลือกตัวเลือกแล้ว ของหมด แต่ยังสั่งจองได้ — อธิบายให้ชัดว่าทำไมยังกดสั่งได้ */}
        {hasSelection && outOfStock && preorderAvailable && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5">
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <span className="rounded-full bg-[#c62222] px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest text-white">
                SOLD OUT
              </span>
              <span className="text-sm font-bold text-[#b45309]">
                ของหมด แต่ยังสั่งจองล่วงหน้าได้
              </span>
            </div>
            <p className="mt-2 text-center text-[11px] leading-relaxed text-[#475569]">
              สินค้ารุ่นนี้หมดสต็อกชั่วคราว แต่ยังเปิดให้สั่งจอง (Preorder) ได้
              <br className="hidden sm:block" />
              ขั้นตอน: สั่งจอง → ชำระเงิน → ทางร้านสั่งของเข้า → จัดส่งตามรอบที่แจ้งด้านล่าง
            </p>
          </div>
        )}

        {/* สินค้าหมดและไม่เปิด preorder — ซื้อไม่ได้เลย */}
        {outOfStock && !preorderAvailable && (
          <div className="rounded-xl border border-[rgba(239,68,68,0.35)] bg-[rgba(239,68,68,0.07)] px-4 py-3.5 text-center">
            <p className="text-sm font-bold text-[#b91c1c]">สินค้าหมดชั่วคราว</p>
            <p className="mt-0.5 text-[11px] text-[#475569]">
              ขออภัย สินค้ารุ่นนี้หมดสต็อก กรุณาติดต่อร้านหรือเลือกสินค้าอื่น
            </p>
          </div>
        )}

        {/* Preorder section — โหมด both / preorder_only
            ถ้าของหมด ส่วนซื้อปกติจะถูกซ่อน เหลือแค่ส่วนนี้ */}
        {preorderAvailable && hasSelection && (
          <div className="mt-1">
            {/* Separator */}
            <div className="flex items-center gap-3 mb-3">
              <div className="flex-1 h-px bg-gradient-to-r from-transparent via-amber-300 to-amber-300" />
              <span className="text-[11px] font-black tracking-[0.2em] text-[#b45309] uppercase whitespace-nowrap">
                ✦ &nbsp;Preorder&nbsp; ✦
              </span>
              <div className="flex-1 h-px bg-gradient-to-l from-transparent via-amber-300 to-amber-300" />
            </div>

            {/* Preorder card */}
            <div className="relative overflow-hidden rounded-xl border border-amber-300 bg-amber-50">
              {/* Shimmer top border */}
              <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#f5b800] to-transparent opacity-60" />
              <div className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold tracking-widest text-[#b45309]/60 uppercase mb-1.5">
                    {preorderPrice != null ? "ราคา Preorder พิเศษ" : "ราคาสั่งจอง"}
                  </p>
                  {preorderPrice != null ? (
                    <div className="flex flex-wrap items-baseline gap-2 mb-1.5">
                      {selectedInventory?.price != null && (
                        <span className="text-sm text-[#94a3b8] line-through">
                          ฿{selectedInventory.price.toLocaleString()}
                        </span>
                      )}
                      <span className="text-2xl font-black text-[#b45309]">
                        ฿{preorderPrice.toLocaleString()}
                      </span>
                      {preorderDiscount != null && preorderDiscount > 0 && (
                        <span className="text-xs font-black bg-amber-100 border border-amber-400 text-[#b45309] px-2 py-0.5 rounded-sm">
                          ลด {preorderDiscount}%
                        </span>
                      )}
                    </div>
                  ) : (
                    // ไม่ได้ตั้งส่วนลด Preorder ไว้ → จ่ายราคาปกติ ต้องบอกตัวเลขให้ชัด ไม่ปล่อยให้เดา
                    <div className="mb-1.5">
                      <span className="text-2xl font-black text-[#b45309]">
                        ฿{Number(selectedInventory?.price ?? 0).toLocaleString()}
                      </span>
                      <span className="ml-2 text-[11px] text-[#475569]">ราคาเท่าราคาปกติ</span>
                    </div>
                  )}
                  {preorderReleaseDate && (
                    <p className="text-[11px] text-[#64748b]">
                      สิ้นสุด&nbsp;
                      <span className="text-[#475569] font-medium">
                        {new Date(preorderReleaseDate).toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" })}
                      </span>
                    </p>
                  )}
                </div>

                {/* Preorder button */}
                <button
                  onClick={handlePreorder}
                  className="shrink-0 px-6 py-3 rounded-lg font-black text-sm tracking-wide
                    bg-[#f5b800] hover:bg-[#e0a800]
                    text-[#0b1424]
                    hover:brightness-110
                    active:scale-95 transition-all duration-200"
                >
                  สั่ง Preorder
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Short description */}
      <p className="text-[15px] text-slate-600 leading-relaxed mb-5">
        {product.short_description ?? "ไม่มีรายละเอียดสินค้า"}
      </p>

      {/* Divider */}
      <div className="border-t border-slate-200 mb-4" />

      {/* Wishlist + Share */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={handleAddWishlist}
          disabled={wishlistLoading}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border h-10 transition-all duration-200
            ${wishlistLoading
              ? "border-slate-200 text-[#94a3b8] cursor-not-allowed"
              : "border-slate-200 text-[#475569] hover:border-slate-300 hover:text-[#334155] hover:bg-slate-50"
            }`}
        >
          <Heart className="w-4 h-4" />
          {wishlistLoading ? "กำลังเพิ่ม..." : "เพิ่มใน Wishlist"}
        </button>

        <div className="relative" ref={shareRef}>
          <button
            onClick={() => setShowShare((v) => !v)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border h-10 border-slate-200 text-[#475569] hover:border-slate-300 hover:text-[#334155] hover:bg-slate-50 transition-all duration-200"
          >
            <Share2 className="w-4 h-4" />
            แชร์
          </button>

          {showShare && (
            <div className="absolute bottom-full mb-2 left-0 z-50 bg-white/95 border border-slate-200 rounded-xl shadow-xl p-4 w-72">
              <p className="text-sm font-semibold text-[#0f172a] mb-3">แชร์สินค้านี้</p>
              <div className="flex gap-4 mb-4">
                <button onClick={handleShareFacebook} className="flex flex-col items-center gap-1">
                  <div className="w-11 h-11 rounded-full bg-[#1877F2] flex items-center justify-center text-white">
                    <FaFacebook className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] text-[#64748b]">Facebook</span>
                </button>
                <button onClick={handleShareLine} className="flex flex-col items-center gap-1">
                  <div className="w-11 h-11 rounded-full bg-[#00B900] flex items-center justify-center text-white">
                    <SiLine className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] text-[#64748b]">Line</span>
                </button>
                <button onClick={handleShareInstagram} className="flex flex-col items-center gap-1">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center text-white"
                    style={{ background: "linear-gradient(135deg,#833ab4,#fd1d1d,#fcb045)" }}>
                    <FaInstagram className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] text-[#64748b]">Instagram</span>
                </button>
                <button onClick={handleShareWeChat} className="flex flex-col items-center gap-1">
                  <div className="w-11 h-11 rounded-full bg-[#07C160] flex items-center justify-center text-white">
                    <FaWeixin className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] text-[#64748b]">WeChat</span>
                </button>
              </div>
              <div className="flex items-center gap-2 bg-slate-50 rounded-lg px-3 py-2 border border-slate-200">
                <span className="text-xs text-[#64748b] flex-1 truncate">{productUrl}</span>
                <button
                  onClick={handleCopyUrl}
                  className="flex items-center gap-1 text-xs font-medium whitespace-nowrap text-[#b45309] hover:text-white"
                >
                  {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                  {copied ? "คัดลอกแล้ว" : "คัดลอก"}
                </button>
              </div>
              {copied && (
                <p className="mt-2 text-xs text-green-400">คัดลอก URL แล้ว วางใน IG / WeChat ได้เลย</p>
              )}
            </div>
          )}
        </div>
      </div>

      {wishlistMsg && (
        <p className="mt-2 text-sm text-green-400">{wishlistMsg}</p>
      )}

      {/* ไฟล์ดาวน์โหลด — RCG / Software Config / Document */}
      <ProductDownloads downloads={product?.downloads} />
    </div>
  );
}
