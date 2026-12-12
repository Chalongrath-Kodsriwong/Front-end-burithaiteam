"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function DetailOfSummaryProduct() {
  const searchParams = useSearchParams();
  const itemsParam = searchParams.get("items");
  const selectedItems = itemsParam ? JSON.parse(itemsParam) : [];

  const [products, setProducts] = useState<any[]>([]);

  useEffect(() => {
    if (selectedItems.length === 0) return;
    setProducts(selectedItems);
  }, []);

  if (products.length === 0)
    return <p className="text-[#64748b] text-center mt-6">ไม่พบสินค้า</p>;

  return (
    <div className="bg-white/95 border border-slate-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200">
        <span className="text-xs font-bold tracking-widest text-[#b45309] uppercase">สรุปรายการสินค้า</span>
      </div>

      <div className="divide-y divide-slate-200">
        {products.map((p: any, i: number) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <img
              src={p.avatar}
              className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-50"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-[#0f172a] font-medium leading-snug line-clamp-2">{p.name}</p>
              <p className="text-xs text-[#64748b] mt-0.5">{p.quantity} ชิ้น</p>
            </div>
            <div className="text-right shrink-0">
              <span className="text-sm font-bold text-[#b45309]">
                ฿{Number(p.price).toLocaleString()}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
