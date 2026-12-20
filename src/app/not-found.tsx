import Link from "next/link";

// หน้า 404 — สินค้าที่ซ่อนไว้ / ลิงก์ผิด / หน้าที่ไม่มีอยู่
export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="text-6xl font-bold text-amber-500">404</p>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">ไม่พบหน้านี้</h1>
      <p className="mt-2 text-slate-600">
        สินค้านี้อาจปิดการขายไปแล้ว หรือลิงก์ไม่ถูกต้อง
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/product" className="btn-gold flex h-11 items-center px-6 text-sm">
          ดูสินค้าทั้งหมด
        </Link>
        <Link
          href="/"
          className="flex h-11 items-center rounded-lg border border-slate-300 px-6 text-sm font-semibold text-slate-700 hover:border-slate-400"
        >
          กลับหน้าแรก
        </Link>
      </div>
    </div>
  );
}
