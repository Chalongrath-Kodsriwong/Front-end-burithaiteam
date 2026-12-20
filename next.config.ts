import path from "path";
import type { NextConfig } from "next";

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://accounts.google.com https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://accounts.google.com https://cloudflareinsights.com",
  "frame-src https://accounts.google.com https://www.google.com",
  "media-src 'self' https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  // ไม่บอกว่าใช้ Next.js (ลดข้อมูลให้คนที่สแกนหาช่องโหว่)
  poweredByHeader: false,
  outputFileTracingRoot: path.join(__dirname),

  // Facebook/social crawlers get non-streamed HTML for OG tags
  htmlLimitedBots:
    /facebookexternalhit|Facebot|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|WhatsApp|TelegramBot|Discordbot/i,

  // Tree-shake icon libraries — reduces bundle size significantly
  experimental: {
    optimizePackageImports: [
      "@heroicons/react",
      "lucide-react",
      "react-icons",
      "framer-motion",
    ],
  },

  // Allow Next.js Image optimization for product images from backend
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "burithaiteam.com",
      },
      {
        protocol: "http",
        hostname: "localhost",
        port: "5001",
      },
      {
        protocol: "http",
        hostname: "66.212.22.21",
        port: "5001",
      },
    ],
    formats: ["image/avif", "image/webp"],
  },

  async redirects() {
    return [
      {
        source: "/detail_product",
        destination: "/product",
        permanent: false,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // Google OAuth popup ต้องการ allow-popups
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          // ป้องกัน MIME-type sniffing
          { key: "X-Content-Type-Options", value: "nosniff" },
          // ป้องกัน clickjacking
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // ลด referrer info ที่ส่งออกไป
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // ปิด browser features ที่ไม่ได้ใช้
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          // CSP — จำกัดว่าหน้าเว็บโหลดสคริปต์/เฟรม/ส่งข้อมูลไปที่ไหนได้บ้าง
          // ใช้กับ: Google Sign-In (accounts.google.com), แผนที่หน้า contact (google.com/maps),
          // Cloudflare analytics, รูปสินค้าจาก S3 (img-src https:)
          // 'unsafe-inline' ใน script-src ยังต้องมี เพราะ Next ใส่สคริปต์ inline ในหน้า
          { key: "Content-Security-Policy", value: CSP },
          // Force HTTPS ทุก request (1 ปี)
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
