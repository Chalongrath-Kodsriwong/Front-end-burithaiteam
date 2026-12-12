import { Suspense } from "react";
import ProductClient from "./ProductClient";

export default function ProductClientWrapper() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10 text-slate-500 md:px-8">กำลังโหลดสินค้า…</div>}>
      <ProductClient />
    </Suspense>
  );
}
