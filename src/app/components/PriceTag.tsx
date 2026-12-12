"use client";

import { PreorderInfo } from "@/types/Mostseller";

/** ส่วนลดที่ลึกที่สุดของสินค้า คำนวณจาก backend (เทียบ regular / preorder / campaign แล้ว) */
export type BestDiscount = {
  originalPrice: number;
  finalPrice: number;
  discountPercent: number;
  source: "regular" | "preorder" | "campaign";
};

type Props = {
  prices?: number[];          // ราคาปกติ (raw)
  finalPrices?: number[];     // ราคาหลัง campaign discount
  preorder?: PreorderInfo | null;
  bestDiscount?: BestDiscount | null;
  size?: "sm" | "md" | "lg";
};

function minOf(arr: number[]) {
  return arr.length > 0 ? Math.min(...arr) : null;
}

function fmt(n: number) {
  return `฿ ${Math.round(n).toLocaleString()}`;
}

export default function PriceTag({ prices = [], finalPrices = [], preorder, bestDiscount, size = "md" }: Props) {
  const validPrices = prices.filter((n) => Number.isFinite(n) && n > 0);
  const validFinal = finalPrices.filter((n) => Number.isFinite(n) && n > 0);

  const minOriginal = minOf(validPrices);
  const minCampaign = minOf(validFinal.length > 0 ? validFinal : []);
  const preorderPrice = preorder?.preorderPrice ?? null;
  const preorderPct = preorder?.discountPercent ?? 0;

  // Option C: เลือกราคาต่ำสุดที่เป็นไปได้
  let bestPrice: number | null = null;
  let label: "preorder" | "discount" | null = null;
  let strikePrice: number | null = null;

  // backend คำนวณส่วนลดที่ลึกที่สุดมาให้แล้ว (เทียบ regular / preorder / campaign ทุก inventory)
  // ใช้ตัวนี้ก่อนเสมอ เพราะเห็นข้อมูลครบกว่าที่ฝั่งนี้มี
  if (bestDiscount && bestDiscount.discountPercent > 0 && bestDiscount.finalPrice > 0) {
    const textSm2 = size === "sm" ? "text-[10px]" : size === "lg" ? "text-sm sm:text-base" : "text-xs sm:text-sm";
    const textXs2 = size === "sm" ? "text-[9px]" : size === "lg" ? "text-xs sm:text-sm" : "text-[10px] sm:text-xs";
    const badge =
      bestDiscount.source === "preorder"
        ? `Preorder ลด ${bestDiscount.discountPercent}%`
        : `ลด ${bestDiscount.discountPercent}%`;
    return (
      <div className="mt-1 space-y-0.5">
        <p className={`${textXs2} text-[#94a3b8] line-through`}>{fmt(bestDiscount.originalPrice)}</p>
        <div className="flex items-center gap-1.5 flex-wrap">
          <p className={`font-bold ${textSm2} text-slate-900`}>{fmt(bestDiscount.finalPrice)}</p>
          <span
            className={`${textXs2} font-semibold bg-red-50 border border-red-200 text-red-700 px-1.5 py-0.5 rounded`}
          >
            {badge}
          </span>
        </div>
      </div>
    );
  }

  const regularBest = minCampaign ?? minOriginal;

  if (regularBest !== null && preorderPrice !== null) {
    if (preorderPrice < regularBest) {
      bestPrice = preorderPrice;
      label = "preorder";
      strikePrice = minOriginal ?? null;
    } else {
      bestPrice = regularBest;
      label = minCampaign ? "discount" : null;
      strikePrice = minCampaign && minOriginal ? minOriginal : null;
    }
  } else if (preorderPrice !== null) {
    bestPrice = preorderPrice;
    label = "preorder";
    strikePrice = minOriginal ?? null;
  } else if (regularBest !== null) {
    bestPrice = regularBest;
    label = minCampaign ? "discount" : null;
    strikePrice = minCampaign && minOriginal ? minOriginal : null;
  }

  const isMultiPrice = validPrices.length > 1;
  const maxOriginal = validPrices.length > 0 ? Math.max(...validPrices) : null;

  const textSm = size === "sm" ? "text-[10px]" : size === "lg" ? "text-sm sm:text-base" : "text-xs sm:text-sm";
  const textXs = size === "sm" ? "text-[9px]" : size === "lg" ? "text-xs sm:text-sm" : "text-[10px] sm:text-xs";

  if (bestPrice === null) {
    return <p className={`font-bold ${textSm} text-slate-900 mt-1`}>ไม่มีราคา</p>;
  }

  const discountPct = label === "preorder"
    ? preorderPct
    : minOriginal && minCampaign
      ? Math.round((1 - minCampaign / minOriginal) * 100)
      : 0;

  return (
    <div className="mt-1 space-y-0.5">
      {/* ราคาเดิม (strikethrough) */}
      {strikePrice && (
        <p className={`${textXs} text-[#94a3b8] line-through`}>
          {fmt(strikePrice)}
          {isMultiPrice && maxOriginal && maxOriginal !== strikePrice
            ? ` - ${fmt(maxOriginal)}`
            : ""}
        </p>
      )}

      {/* ราคา best + badge */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <p className={`font-bold ${textSm} text-slate-900`}>
          {fmt(bestPrice)}
          {/* ถ้า multi-price และไม่มี discount แสดง range */}
          {!strikePrice && isMultiPrice && maxOriginal && maxOriginal !== bestPrice
            ? ` - ${fmt(maxOriginal)}`
            : ""}
        </p>

        {discountPct > 0 && (
          <span className={`${textXs} font-semibold bg-red-50 border border-red-200 text-red-700 px-1.5 py-0.5 rounded`}>
            ลด {discountPct}%
          </span>
        )}
        {label === "preorder" && discountPct === 0 && (
          <span className={`${textXs} font-semibold bg-red-50 border border-red-200 text-red-700 px-1.5 py-0.5 rounded`}>
            Preorder
          </span>
        )}
      </div>
    </div>
  );
}
