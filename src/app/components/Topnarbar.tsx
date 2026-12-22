"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { Heart, Menu, ShoppingCart, X } from "lucide-react";
import { fetchWithTimeout } from "@/app/utils/fetchWithTimeout";
import { isSellableProduct } from "@/app/utils/productVisibility";
import { useCart } from "@/app/context/CartContext";
import NavUserMenu from "./navbar/NavUserMenu";
import NavSearchBar from "./navbar/NavSearchBar";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";

const navItems = [
  { label: "สินค้า", href: "/product" },
  { label: "ออกแบบจอ LED", href: "/design" },
  { label: "เช่าจอ LED", href: "/rental" },
  { label: "เกี่ยวกับเรา", href: "/about" },
  { label: "ติดต่อ", href: "/contact" },
];

export default function TopNavbar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeCategory = pathname.startsWith("/product") ? searchParams.get("category") : null;
  const { cartItems } = useCart();
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const checkLogin = async () => {
    try {
      const res = await fetchWithTimeout(`${API_BASE_URL}/api/carts`, { credentials: "include" });
      setIsLoggedIn(res.status === 200);
    } catch {
      setIsLoggedIn(false);
    }
  };

  useEffect(() => {
    const name = localStorage.getItem("username");
    if (name) setUsername(name);
    checkLogin();
  }, []);

  useEffect(() => {
    function handleLoginSuccess() {
      setTimeout(() => {
        setUsername(localStorage.getItem("username") || null);
        checkLogin();
      }, 50);
    }
    window.addEventListener("login-success", handleLoginSuccess);
    return () => window.removeEventListener("login-success", handleLoginSuccess);
  }, []);

  // หมวดหมู่จริงจากสินค้าที่ขายอยู่ — ใช้ทำแถบหมวดใต้หัวเว็บ
  useEffect(() => {
    (async () => {
      try {
        const res = await fetchWithTimeout(`${API_BASE_URL}/api/products`);
        const json = await res.json();
        const data = Array.isArray(json.data) ? json.data.filter(isSellableProduct) : [];
        const unique: string[] = Array.from(
          new Set(data.filter((p: any) => p.category?.name).map((p: any) => String(p.category.name)))
        );
        setCategories(unique);
      } catch {
        /* ไม่มีแถบหมวดก็ยังใช้เว็บได้ */
      }
    })();
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  const iconBtn =
    "relative inline-flex h-11 w-11 items-center justify-center rounded-lg text-white hover:bg-white/10 transition-colors";

  return (
    <nav aria-label="เมนูหลัก">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 md:gap-8 md:px-8">
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(true)}
          className={`${iconBtn} -ml-2 xl:hidden`}
          aria-label="เปิดเมนู"
          aria-expanded={isMobileMenuOpen}
        >
          <Menu className="h-6 w-6" />
        </button>

        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <Image
            src="/image/logo_black-removebg-preview.png"
            alt=""
            width={44}
            height={44}
            className="h-9 w-auto md:h-11"
            priority
          />
          <span className="text-lg font-bold tracking-tight text-white md:text-xl">BuriThaiTeam</span>
        </Link>

        <ul className="hidden items-center gap-7 text-[15px] font-medium xl:flex">
          {navItems.map(({ label, href }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={isActive(href) ? "page" : undefined}
                className={`whitespace-nowrap py-2 transition-colors ${
                  isActive(href) ? "text-[#f5b800]" : "text-slate-200 hover:text-white"
                }`}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden flex-1 md:block">
          <NavSearchBar />
        </div>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <Link href="/wishlist" className={`${iconBtn} hidden sm:inline-flex`} aria-label="รายการโปรด">
            <Heart className="h-[22px] w-[22px]" strokeWidth={1.8} />
          </Link>
          <Link
            href="/shoppingcart"
            className={iconBtn}
            aria-label={totalItems > 0 ? `ตะกร้าสินค้า ${totalItems} ชิ้น` : "ตะกร้าสินค้า"}
          >
            <ShoppingCart className="h-[22px] w-[22px]" strokeWidth={1.8} />
            {totalItems > 0 && (
              <span className="absolute right-1 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#f5b800] px-1 text-[11px] font-semibold text-[#0b1424]">
                {totalItems}
              </span>
            )}
          </Link>

          {!isLoggedIn ? (
            <Link
              href="/login"
              className="ml-2 hidden h-11 items-center whitespace-nowrap rounded-lg bg-[#f5b800] px-4 text-sm font-semibold text-[#0b1424] transition-colors hover:bg-[#e0a800] sm:inline-flex"
            >
              เข้าสู่ระบบ
            </Link>
          ) : (
            <NavUserMenu
              isLoggedIn={isLoggedIn}
              username={username}
              setIsLoggedIn={setIsLoggedIn}
              setUsername={setUsername}
            />
          )}
        </div>
      </div>

      {/* ค้นหาบนมือถือ */}
      <div className="px-4 pb-3 md:hidden">
        <NavSearchBar />
      </div>

      {/* แถบหมวดหมู่ */}
      {categories.length > 0 && (
        <div className="hidden border-t border-white/10 bg-[#111c30] md:block"><div className="mx-auto max-w-7xl px-8 py-2">
          <ul className="flex flex-wrap justify-center gap-1.5 text-sm">
            <li>
              <Link
                href="/product"
                className={`inline-block rounded-full px-3 py-1.5 transition-colors ${
                  pathname === "/product" && !activeCategory
                    ? "bg-white/15 font-medium text-white"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                ทั้งหมด
              </Link>
            </li>
            {categories.map((cat) => (
              <li key={cat}>
                <Link
                  href={`/product?category=${encodeURIComponent(cat)}`}
                  className={`inline-block rounded-full px-3 py-1.5 transition-colors ${
                    activeCategory === cat
                      ? "bg-white/15 font-medium text-white"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {cat}
                </Link>
              </li>
            ))}
          </ul>
        </div></div>
      )}

      {/* เมนูมือถือ (ลิ้นชักซ้าย) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-[1100] xl:hidden" role="dialog" aria-modal="true" aria-label="เมนู">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40"
            aria-label="ปิดเมนู"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[84%] max-w-[340px] flex-col overflow-y-auto bg-white text-slate-900 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <span className="text-lg font-bold">เมนู</span>
              <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-900 hover:bg-slate-100" aria-label="ปิดเมนู" onClick={() => setIsMobileMenuOpen(false)}>
                <X className="h-6 w-6" />
              </button>
            </div>
            <ul className="py-2">
              {[
                { label: "หน้าแรก", href: "/" },
                ...navItems,
                { label: "รายการโปรด", href: "/wishlist" },
                { label: "ตรวจสอบคำสั่งซื้อ", href: "/check_order" },
              ].map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    className={`block px-5 py-3 text-base ${
                      isActive(href) ? "bg-slate-50 font-semibold text-[#b45309]" : "text-slate-900"
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
            {categories.length > 0 && (
              <div className="border-t border-slate-200 px-5 py-4">
                <div className="mb-2 text-sm font-semibold text-slate-500">หมวดหมู่สินค้า</div>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <Link
                      key={cat}
                      href={`/product?category=${encodeURIComponent(cat)}`}
                      className="rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-700"
                    >
                      {cat}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {!isLoggedIn && (
              <div className="mt-auto border-t border-slate-200 p-4">
                <Link
                  href="/login"
                  className="flex h-12 items-center justify-center rounded-lg bg-[#0b1424] font-semibold text-white"
                >
                  เข้าสู่ระบบ / สมัครสมาชิก
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
