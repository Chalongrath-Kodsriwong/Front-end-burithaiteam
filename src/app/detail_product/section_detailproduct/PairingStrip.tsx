"use client";

/**
 * กล่องเหลืองใต้ราคา "เครื่องนี้ต้องใช้การ์ดส่งเพิ่ม"
 *
 * เปิด/ปิดจาก management > แก้ไขสินค้า > "การ์ดส่ง (Sender card)" (needs_sender_card)
 * โชว์เมื่อเปิดไว้ และสินค้านี้ตั้ง "แนะนำซื้อคู่กัน" ไว้แล้ว — กดแล้วเลื่อนลงไปที่กรอบ "แนะนำซื้อคู่กัน"
 * (แถบทอง "ใช้คู่กันกับเครื่องนี้" แบบเดิมเอาออกแล้ว ใช้ "แนะนำซื้อคู่กัน" แทน)
 */

export const PAIRING_ANCHOR_ID = "use-together";

export function needsSenderCard(product: any): boolean {
  return product?.needs_sender_card === true;
}

/** กล่องเหลืองใต้ราคา — กดแล้วเลื่อนลงไปที่กรอบ "แนะนำซื้อคู่กัน" */
export function PairingHint() {
  return (
    <a
      href={`#${PAIRING_ANCHOR_ID}`}
      onClick={(e) => {
        e.preventDefault();
        document.getElementById(PAIRING_ANCHOR_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
      className="group -mt-2 mb-5 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 transition hover:border-amber-400 hover:bg-amber-100"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[#0b1424]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="7" width="18" height="10" rx="1.5" />
          <path d="M7 7V4M12 7V4M17 7V4M7 11h4" strokeLinecap="round" />
        </svg>
      </span>
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-sm font-bold text-slate-900">เครื่องนี้ต้องใช้การ์ดส่งเพิ่ม</span>
        <span className="block text-sm font-semibold text-amber-700 group-hover:underline">
          ดูสินค้าที่ใช้คู่กันได้ ↓
        </span>
      </span>
    </a>
  );
}
