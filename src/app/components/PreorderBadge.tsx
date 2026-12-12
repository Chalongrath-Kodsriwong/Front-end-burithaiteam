import { PreorderInfo } from "@/types/Mostseller";

export default function PreorderBadge({ preorder }: { preorder: PreorderInfo }) {
  return (
    <div className="mt-1 space-y-0.5">
      <p className="text-xs text-[#94a3b8] line-through">
        ฿ {preorder.originalPrice.toLocaleString()}
      </p>
      <div className="flex items-center gap-1.5 flex-wrap">
        <p className="font-bold text-[#b45309] text-sm md:text-base">
          ฿ {preorder.preorderPrice.toLocaleString()}
        </p>
        <span className="text-[11px] md:text-xs font-bold bg-amber-100 border border-amber-400 text-[#b45309] px-2 py-0.5 rounded-sm">
          ลด {preorder.discountPercent}%
        </span>
      </div>
    </div>
  );
}
