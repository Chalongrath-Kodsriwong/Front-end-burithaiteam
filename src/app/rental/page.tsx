import type { Metadata } from "next";
import RentalClient from "./RentalClient";

const title = "เช่าจอ LED งานอีเวนต์ คอนเสิร์ต งานประชุม | BuriThaiTeam";
const description =
  "บริการให้เช่าจอ LED สำหรับคอนเสิร์ต งานประชุม งานแต่ง และงานแสดงสินค้า แจ้งวันงานและสถานที่ ทีมงานติดต่อกลับพร้อมใบเสนอราคา";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/rental" },
  openGraph: { title, description, url: "/rental" },
};

export default function RentalPage() {
  return <RentalClient />;
}
