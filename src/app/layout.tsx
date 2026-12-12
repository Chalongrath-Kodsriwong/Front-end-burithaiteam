import type { Metadata } from "next";
import { Suspense } from "react";
import { IBM_Plex_Sans_Thai } from "next/font/google";
import "./globals.css";

import TopNavbar from "./components/Topnarbar";
import Footer from "./components/Footer";
import { CartProvider } from "./context/CartContext"; // ✅ เพิ่มตรงนี้

import GlobalAuthGuard from "./components/GlobalAuthChecker";

const plex = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-plex",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://burithaiteam.com"),
  verification: {
    other: {
      "facebook-domain-verification": ["dvkiqpln0jbtvoa8cbaayn1mzz4xrr"],
    },
  },
  title: "BuriThaiTeam Store",
  description:
    "BuriThaiTeam Store ผู้เชี่ยวชาญด้านจอ LED Module อุปกรณ์ควบคุม และงานติดตั้งจอ LED คุณภาพสูง",
  openGraph: {
    title: "BuriThaiTeam Store - จอ LED Module คุณภาพสูง",
    description:
      "ผู้เชี่ยวชาญด้านจอ LED Module อุปกรณ์ควบคุม และงานติดตั้งจอ LED คุณภาพสูง",
    url: "https://burithaiteam.com/",
    siteName: "BuriThaiTeam Store",
    images: [
      {
        url: "/image/logo_black.jpg",
        width: 1200,
        height: 630,
        alt: "BuriThaiTeam Store",
      },
    ],
    locale: "th_TH",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "BuriThaiTeam Store - จอ LED Module คุณภาพสูง",
    description:
      "ผู้เชี่ยวชาญด้านจอ LED Module อุปกรณ์ควบคุม และงานติดตั้งจอ LED คุณภาพสูง",
    images: ["/image/logo_black.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={plex.variable}>
      <body className="antialiased bg-white text-slate-900">
        <CartProvider>
          <GlobalAuthGuard />
          <header className="sticky top-0 z-[1000] bg-white border-b border-slate-200">
            <Suspense fallback={<div className="h-[68px]" />}>
              <TopNavbar />
            </Suspense>
          </header>
          <main>{children}</main>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
