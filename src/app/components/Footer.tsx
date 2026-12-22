import React from "react";
import Link from "next/link";
import { MapPin, Mail, Phone } from "lucide-react";

const columns = [
  {
    title: "สินค้าและบริการ",
    links: [
      { label: "สินค้าทั้งหมด", href: "/product" },
      { label: "ออกแบบจอ LED", href: "/design" },
      { label: "เช่าจอ LED", href: "/rental" },
      { label: "รายการโปรด", href: "/wishlist" },
    ],
  },
  {
    title: "ช่วยเหลือ",
    links: [
      { label: "ตรวจสอบคำสั่งซื้อ", href: "/check_order" },
      { label: "เกี่ยวกับเรา", href: "/about" },
      { label: "ติดต่อเรา", href: "/contact" },
      { label: "นโยบายความเป็นส่วนตัว", href: "/privacy" },
    ],
  },
];

const Footer: React.FC = () => (
  <footer className="mt-20 bg-[#0b1424] text-sm text-slate-300">
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 md:px-8 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr]">
      <div className="flex flex-col gap-3">
        <div className="text-lg font-bold text-white">BuriThaiTeam</div>
        <p className="max-w-xs leading-relaxed">
          จำหน่ายจอ LED Module อุปกรณ์ควบคุม และรับออกแบบ–ติดตั้งระบบจอ LED ครบวงจร
        </p>
      </div>

      {columns.map((col) => (
        <div key={col.title} className="flex flex-col gap-2.5">
          <div className="mb-1 font-semibold text-white">{col.title}</div>
          {col.links.map(({ label, href }) => (
            <Link key={href} href={href} className="w-fit transition-colors hover:text-white">
              {label}
            </Link>
          ))}
        </div>
      ))}

      <div className="flex flex-col gap-3">
        <div className="mb-1 font-semibold text-white">ติดต่อ</div>
        <a href="tel:+66873683548" className="flex w-fit items-center gap-2.5 hover:text-white">
          <Phone className="h-4 w-4 shrink-0 text-[#f5b800]" aria-hidden="true" />
          087-368-3548
        </a>
        <a
          href="mailto:burithiateamstore.info@gmail.com"
          className="flex w-fit items-center gap-2.5 break-all hover:text-white"
        >
          <Mail className="h-4 w-4 shrink-0 text-[#f5b800]" aria-hidden="true" />
          burithiateamstore.info@gmail.com
        </a>
        <p className="flex items-start gap-2.5 leading-relaxed">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#f5b800]" aria-hidden="true" />
          <span>หมู่บ้านนราอิลิแกนซ์ 300/81 ซอย 3 หมู่ 5 ต.บ้านกรด อ.บางปะอิน จ.พระนครศรีอยุธยา 13160</span>
        </p>
      </div>
    </div>

    <div className="border-t border-slate-800">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-5 text-xs text-slate-400 sm:flex-row sm:items-center md:px-8">
        <span>© {new Date().getFullYear()} BuriThaiTeam Store สงวนลิขสิทธิ์</span>
        <span className="flex gap-5">
          <span>ชำระเงินผ่าน PromptPay</span>
          <Link href="/licensing" className="hover:text-white">
            Licensing
          </Link>
        </span>
      </div>
    </div>
  </footer>
);

export default Footer;
