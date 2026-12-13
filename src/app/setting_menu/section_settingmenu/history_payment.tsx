"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

function thStatus(s?: string) {
  if (!s) return "-";
  if (s === "checking") return "กำลังดำเนินการ";
  if (s === "success") return "เสร็จสิ้น";
  if (s === "pending") return "รอชำระเงิน";
  if (s === "canceled") return "ยกเลิก";
  if (s === "confirmed") return "ยืนยันคำสั่งซื้อแล้ว";
  return s;
}

export default function OrderHistoryPage({ user }: { user?: any }) {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedTrackingId, setCopiedTrackingId] = useState<number | null>(null);

  // state สำหรับ cancel
  const [cancelingId, setCancelingId] = useState<number | null>(null);

  const sortedOrders = useMemo(() => {
    return [...orders].sort((a, b) => {
      const ta = new Date(a?.created_at || 0).getTime();
      const tb = new Date(b?.created_at || 0).getTime();
      return tb - ta;
    });
  }, [orders]);

  useEffect(() => {
    const fetchHistory = async (showLoader = false) => {
      if (showLoader) setLoading(true);

      try {
        const res = await fetch(`${API_URL}/api/account/orders`, {
          method: "GET",
          credentials: "include",
        });

        const json = await res.json();
        const rawOrders = Array.isArray(json?.data) ? json.data : [];

        const mappedOrders = rawOrders.map((o: any) => ({
          id_order: o?.id_order,
          shipping_address: o?.shipping_address,
          shipping_fee: o?.shipping_fee,
          tracking_number: o?.tracking_number,
          status: o?.status,
          dynamic_total_price: o?.dynamic_total_price,
          created_at: o?.created_at,
          updated_at: o?.updated_at,
          order_items: Array.isArray(o?.items)
            ? o.items.map((it: any) => ({
                id_orderitem:
                  it?.id_orderitems ??
                  `${o?.id_order}-${it?.name ?? "item"}-${it?.variant_name ?? ""}-${it?.inventory_name ?? ""}`,
                product_image: it?.imageUrl ?? null,
                product_name: it?.name ?? null,
                variant_name: it?.variant_name ?? null,
                inventory_name: it?.inventory_name ?? null,
                quantity: it?.quantity ?? null,
                dynamic_total: it?.dynamic_total ?? it?.price ?? null,
              }))
            : [],
        }));

        setOrders(mappedOrders);
        setError(null);
      } catch (e: any) {
        setError(e?.message || "เกิดข้อผิดพลาด");
      } finally {
        if (showLoader) setLoading(false);
      }
    };

    fetchHistory(true);

    // Auto-refresh every 5s so updates from management appear immediately.
    const pollingId = window.setInterval(() => {
      fetchHistory(false);
    }, 5000);

    // Refresh right away when returning to this tab.
    const refreshNow = () => fetchHistory(false);
    window.addEventListener("focus", refreshNow);
    document.addEventListener("visibilitychange", refreshNow);

    return () => {
      window.clearInterval(pollingId);
      window.removeEventListener("focus", refreshNow);
      document.removeEventListener("visibilitychange", refreshNow);
    };
  }, []);

  // Cancel Function
  const handleCancel = async (orderId: number) => {
    if (!confirm("คุณต้องการยกเลิกคำสั่งซื้อนี้ใช่หรือไม่?")) return;

    try {
      setCancelingId(orderId);

      const res = await fetch(
        `${API_URL}/api/account/orders/${orderId}/cancel`,
        {
          method: "PUT",
          credentials: "include",
        }
      );

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.message || "ยกเลิกไม่สำเร็จ");
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id_order === orderId ? { ...o, status: "canceled" } : o
        )
      );
    } catch (err: any) {
      alert(err.message || "เกิดข้อผิดพลาด");
    } finally {
      setCancelingId(null);
    }
  };

  const handleCopyTracking = async (orderId: number, trackingNumber?: string) => {
    if (!trackingNumber) return;
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopiedTrackingId(orderId);
      window.setTimeout(() => {
        setCopiedTrackingId((prev) => (prev === orderId ? null : prev));
      }, 1500);
    } catch {
      alert("คัดลอกหมายเลขพัสดุไม่สำเร็จ");
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-5xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h1 className="text-2xl md:text-3xl font-extrabold">ประวัติการสั่งซื้อ</h1>
          <Link href="/product">
            <button className="border border-gray-400 bg-[#f1f5f9] px-4 md:px-5 py-2 text-sm md:text-base font-semibold">
              กลับไปหน้าสินค้า
            </button>
          </Link>
        </div>

        {loading && (
          <div className="mt-4 sm:mt-6 border border-slate-200 bg-[#f1f5f9] p-3 sm:p-4 text-sm sm:text-base">
            กำลังโหลด...
          </div>
        )}

        {error && (
          <div className="mt-4 sm:mt-6 border border-red-300 bg-red-50 p-3 sm:p-4 text-sm sm:text-base text-red-700 font-semibold">
            {error}
          </div>
        )}

        {!loading && !error && sortedOrders.length === 0 && (
          <div className="mt-4 sm:mt-6 border border-slate-200 bg-[#f1f5f9] p-4 sm:p-6 text-sm sm:text-base text-[#334155]">
            ยังไม่มีประวัติการสั่งซื้อ
          </div>
        )}

        <div className="mt-4 sm:mt-6 space-y-4 sm:space-y-6">
          {sortedOrders.map((o) => (
            <div
              key={o.id_order}
              className="border border-slate-200 bg-[#f1f5f9] p-3 sm:p-4 md:p-6"
            >
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                <div className="text-lg sm:text-xl font-bold">Order #{o.id_order}</div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                  <div className="text-sm sm:text-base md:text-lg font-semibold">
                    สถานะ:{" "}
                    <span
                      className={
                        o.status === "success"
                          ? "text-green-700"
                          : o.status === "checking"
                          ? "text-amber-700"
                          : o.status === "confirmed"
                          ? "text-blue-600"
                          : o.status === "canceled"
                          ? "text-red-600"
                          : "text-[#334155]"
                      }
                    >
                      {thStatus(o.status)}
                    </span>
                  </div>

                  <Link href={`/check_order?order_id=${o.id_order}`}>
                    <button className="border border-gray-400 bg-[#f1f5f9] px-3 sm:px-4 py-2 text-sm sm:text-base font-semibold">
                      ดูรายละเอียด
                    </button>
                  </Link>
                </div>
              </div>

              {/* Meta */}
              <div className="mt-3 sm:mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 text-sm sm:text-base text-[#0f172a]">
                <div>
                  <div className="font-semibold">วันที่สั่งซื้อ</div>
                  <div>
                    {o.created_at
                      ? new Date(o.created_at).toLocaleString()
                      : "-"}
                  </div>
                </div>

                <div>
                  <div className="font-semibold">ราคารวมทั้งหมด</div>
                  <div>{o.dynamic_total_price ?? "-"}</div>
                </div>
              </div>

              {/* Shipping */}
              <div className="mt-3 sm:mt-4">
                <div className="font-semibold text-sm sm:text-base">ที่อยู่จัดส่ง</div>
                <pre className="whitespace-pre-wrap break-words bg-white border border-slate-200 p-2.5 sm:p-3 mt-2 text-xs sm:text-sm">
                  {o.shipping_address || "-"}
                </pre>
              </div>

              {/* Items */}
              <div className="mt-4 sm:mt-6">
                <div className="font-semibold text-base sm:text-lg">รายการสินค้า</div>

                <div className="mt-3 space-y-3 sm:space-y-4">
                  {(o.order_items || []).map((it: any) => (
                    <div
                      key={it.id_orderitem}
                      className="flex items-start gap-3 sm:gap-4 border border-slate-200 bg-white p-3 sm:p-4"
                    >
                      <div className="w-16 h-16 sm:w-20 sm:h-20 bg-[#f1f5f9] border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                        {it.product_image ? (
                          <img
                            src={it.product_image}
                            alt={it.product_name || "product"}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-xs text-[#475569]">
                            no image
                          </span>
                        )}
                      </div>

                      <div className="flex-1">
                        <div className="font-bold text-sm sm:text-lg">
                          {it.product_name || "-"}
                        </div>
                        {(it.variant_name || it.inventory_name) && (
                          <div className="text-xs sm:text-base text-[#334155]">
                            {[it.variant_name, it.inventory_name].filter(Boolean).join(" • ")}
                          </div>
                        )}

                        <div className="mt-2 flex flex-wrap gap-3 sm:gap-6 text-xs sm:text-base font-semibold">
                          <div>จำนวน: {it.quantity ?? "-"}</div>
                          <div>ราคา: {it.dynamic_total ?? "-"}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tracking + Cancel */}
              <div className="mt-4 sm:mt-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 font-semibold text-sm sm:text-base">
                  <span>หมายเลขพัสดุ: {o.tracking_number || "-"}</span>
                  {o.tracking_number && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyTracking(o.id_order, o.tracking_number)
                      }
                      className="keep-original-btn inline-flex items-center gap-1 rounded-2xl text-[#475569] border-0 p-1 text-sm font-semibold hover:bg-black hover:text-amber-700 transition-all duration-500 ease-out"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="h-4 w-4"
                      >
                        <rect x="9" y="9" width="13" height="13" rx="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                      {copiedTrackingId === o.id_order ? "copied" : "copy"}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 sm:gap-3">
                  {(o.status === "pending" || o.status === "checking") && (
                    <Link
                      href={`/payment?order_id=${o.id_order}`}
                      className="rounded-lg bg-[#f5b800] px-3 sm:px-5 py-2 text-sm sm:text-base font-semibold text-[#0b1424] hover:bg-[#e0a800]"
                    >
                      {o.status === "pending" ? "ชำระเงิน / อัปโหลดสลิป" : "ส่งสลิปใหม่"}
                    </Link>
                  )}
                  {(o.status === "pending" ||
                    o.status === "checking") && (
                    <button
                      onClick={() => handleCancel(o.id_order)}
                      disabled={cancelingId === o.id_order}
                      className="keep-original-btn border border-red-400 bg-red-100 text-red-600 rounded rounded-lg px-3 sm:px-5 py-2 text-sm sm:text-base font-semibold hover:bg-red-200 disabled:opacity-50"
                    >
                      {cancelingId === o.id_order
                        ? "กำลังยกเลิก..."
                        : "ยกเลิกคำสั่งซื้อ"}
                    </button>
                  )}

                  {/* <Link href={`/check_order?order_id=${o.id_order}`}>
                    <button className="border border-gray-400 bg-[#f1f5f9] px-5 py-2 font-semibold">
                      ไปหน้าเช็คสถานะ
                    </button>
                  </Link> */}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
