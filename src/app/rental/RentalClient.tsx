"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, CheckCircle2, LoaderCircle, MonitorPlay, Phone } from "lucide-react";
import { fetchWithTimeout } from "@/app/utils/fetchWithTimeout";
import type { AchievementItem } from "@/types/Achievement";

const API = process.env.NEXT_PUBLIC_API_URL || "";

type RentalPackage = {
  id: number;
  name: string;
  description: string;
  environment: "indoor" | "outdoor" | "both";
  width_m: number | null;
  height_m: number | null;
  price_per_day: number | null;
  includes: string[];
  image_url: string | null;
};

const ENV = { indoor: "ในร่ม", outdoor: "กลางแจ้ง", both: "ในร่มและกลางแจ้ง" } as const;
const EVENT_TYPES = ["คอนเสิร์ต / งานดนตรี", "งานประชุม / สัมมนา", "งานแต่งงาน / งานเลี้ยง", "งานแสดงสินค้า / เปิดตัวสินค้า", "งานวัด / งานเทศกาล", "งานกีฬา", "อื่นๆ"];
const EMPTY = {
  start_date: "", end_date: "", event_type: "", province: "", venue: "",
  width_m: "", height_m: "", name: "", phone: "", line_id: "", note: "", website: "",
};

/** วันนี้ตามเวลาไทย (YYYY-MM-DD) */
const thaiToday = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);

const input =
  "mt-1.5 h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#b45309] focus:outline-none focus:ring-2 focus:ring-[#f5b800]/40";
const label = "block text-sm font-medium text-slate-700";

export default function RentalClient() {
  const [packages, setPackages] = useState<RentalPackage[]>([]);
  const [works, setWorks] = useState<AchievementItem[]>([]);
  const [packageId, setPackageId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [today, setToday] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [doneId, setDoneId] = useState<number | null>(null);
  const formRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setToday(thaiToday());
    const get = async (url: string) => {
      const res = await fetchWithTimeout(url, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    };
    // โหลดไม่ได้ก็ยังส่งฟอร์มได้ แค่ไม่โชว์ส่วนนั้น
    get(`${API}/api/rental/packages`)
      .then((j) => setPackages(Array.isArray(j?.data) ? j.data : []))
      .catch(() => {});
    get(`${API}/api/archive?limit=50`)
      .then((j) => {
        const rows: AchievementItem[] = Array.isArray(j?.data?.data) ? j.data.data : [];
        setWorks(rows.filter((r) => r.category_name?.includes("เช่า") && r.url?.length).slice(0, 6));
      })
      .catch(() => {});
  }, []);

  const set = (key: keyof typeof EMPTY, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const scrollToForm = () => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const choosePackage = (p: RentalPackage) => {
    setPackageId(p.id);
    setForm((f) => ({ ...f, width_m: p.width_m?.toString() ?? f.width_m, height_m: p.height_m?.toString() ?? f.height_m }));
    setDoneId(null);
    scrollToForm();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const res = await fetchWithTimeout(
        `${API}/api/rental/requests`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, package_id: packageId }) },
        20_000
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message || "ส่งคำขอไม่สำเร็จ กรุณาลองใหม่");
      setDoneId(json.data.id);
      setForm(EMPTY);
      setPackageId(null);
      scrollToForm();
    } catch (err) {
      const offline = err instanceof TypeError || (err instanceof DOMException && err.name === "AbortError");
      setError(offline ? "เชื่อมต่อไม่ได้ กรุณาลองใหม่ หรือโทร 087-368-3548" : err instanceof Error ? err.message : "ส่งคำขอไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <section className="relative overflow-hidden bg-[#0b1424] text-white">
        <div className="hero-led pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 md:px-8 md:py-20">
          <h1 className="max-w-3xl text-[32px] font-bold leading-[1.25] tracking-tight sm:text-5xl sm:leading-[1.2]">
            เช่าจอ LED สำหรับงานของคุณ
          </h1>
          <p className="mt-5 max-w-xl leading-relaxed text-slate-300 sm:text-lg">
            คอนเสิร์ต งานประชุม งานแต่ง และงานแสดงสินค้า บอกวันงานกับสถานที่มา ทีมงานจะติดต่อกลับพร้อมราคา
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={scrollToForm} className="inline-flex h-[52px] items-center justify-center rounded-lg bg-[#f5b800] px-7 font-semibold text-[#0b1424] transition-colors hover:bg-[#e0a800]">
              ขอราคาเช่าจอ
            </button>
            <a href="tel:+66873683548" className="inline-flex h-[52px] items-center justify-center gap-2 rounded-lg border border-slate-500 px-7 font-semibold text-white transition-colors hover:border-white">
              <Phone className="h-4 w-4" /> โทร 087-368-3548
            </a>
          </div>
        </div>
      </section>

      {packages.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14 md:px-8 md:pt-20">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">แพ็กเกจจอเช่า</h2>
          <p className="mt-1.5 text-slate-600">ราคาจริงขึ้นกับสถานที่และจำนวนวัน ขนาดอื่นสอบถามได้</p>
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((p) => (
              <article key={p.id} className={`flex flex-col overflow-hidden rounded-xl border bg-white ${packageId === p.id ? "border-[#f5b800] ring-2 ring-[#f5b800]/40" : "border-slate-200"}`}>
                <div className="relative aspect-[16/9] bg-slate-100">
                  {p.image_url ? (
                    <Image src={p.image_url} alt={p.name} fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" unoptimized />
                  ) : (
                    <div className="flex h-full items-center justify-center text-slate-300"><MonitorPlay className="h-14 w-14" strokeWidth={1.2} /></div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-lg font-semibold text-slate-900">{p.name}</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {p.width_m && p.height_m ? `กว้าง ${p.width_m} x สูง ${p.height_m} ม. · ` : ""}{ENV[p.environment]}
                  </p>
                  {p.description && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">{p.description}</p>}
                  {p.includes.length > 0 && (
                    <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                      {p.includes.map((i, n) => (
                        <li key={n} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />{i}</li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-auto pt-5">
                    <p className="text-lg font-bold text-[#b45309]">
                      {p.price_per_day ? <>เริ่มต้น {p.price_per_day.toLocaleString("th-TH")} บาท/วัน</> : "สอบถามราคา"}
                    </p>
                    <button type="button" onClick={() => choosePackage(p)} className="mt-3 h-11 w-full rounded-lg bg-[#0b1424] font-semibold text-white transition-colors hover:bg-[#16233a]">
                      ขอราคาแพ็กเกจนี้
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section ref={formRef} className="mx-auto grid max-w-7xl scroll-mt-36 gap-10 px-4 pt-14 md:px-8 md:pt-20 lg:grid-cols-[1fr_1.7fr]">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">ขอราคาเช่าจอ</h2>
          <p className="mt-3 leading-relaxed text-slate-600">
            ไม่ต้องสมัครสมาชิก และยังไม่ต้องจ่ายเงิน ถ้ายังไม่รู้ขนาดจอ เว้นว่างไว้ได้ ทีมงานช่วยแนะนำให้
          </p>
          <p className="mt-4 leading-relaxed text-slate-600">
            การส่งคำขอยังไม่ใช่การจอง คิวงานจะยืนยันเมื่อตกลงราคากับทีมงานแล้ว
          </p>
        </div>

        {doneId !== null ? (
          <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
            <h3 className="mt-4 text-xl font-bold text-slate-900">ส่งคำขอแล้ว</h3>
            {doneId > 0 && <p className="mt-2 text-slate-700">เลขที่คำขอของคุณคือ <strong>#{doneId}</strong></p>}
            <p className="mt-2 text-slate-600">ทีมงานจะโทรกลับตามเบอร์ที่ให้ไว้ ถ้างานด่วน โทร <a className="font-semibold text-[#b45309] hover:underline" href="tel:+66873683548">087-368-3548</a></p>
            <button type="button" onClick={() => setDoneId(null)} className="mt-6 h-11 rounded-lg border border-slate-300 bg-white px-6 font-semibold text-slate-900 hover:border-slate-400">ส่งคำขออีกงาน</button>
          </div>
        ) : (
          <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
            <div className="grid gap-5 sm:grid-cols-2">
              {packages.length > 0 && (
                <label className={`${label} sm:col-span-2`}>
                  แพ็กเกจ
                  <select className={input} value={packageId ?? ""} onChange={(e) => setPackageId(e.target.value ? Number(e.target.value) : null)}>
                    <option value="">ยังไม่เลือก ให้ทีมงานแนะนำ</option>
                    {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
              )}
              <label className={label}>วันเริ่มงาน *
                <input className={input} type="date" required min={today} value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value, end_date: !f.end_date || f.end_date < e.target.value ? e.target.value : f.end_date }))} />
              </label>
              <label className={label}>วันจบงาน *
                <input className={input} type="date" required min={form.start_date || today} value={form.end_date} onChange={(e) => set("end_date", e.target.value)} />
              </label>
              <label className={label}>ประเภทงาน *
                <select className={input} required value={form.event_type} onChange={(e) => set("event_type", e.target.value)}>
                  <option value="" disabled>เลือกประเภทงาน</option>
                  {EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
              <label className={label}>จังหวัดที่จัดงาน *
                <input className={input} required maxLength={80} autoComplete="address-level1" value={form.province} onChange={(e) => set("province", e.target.value)} />
              </label>
              <label className={`${label} sm:col-span-2`}>สถานที่จัดงาน
                <input className={input} maxLength={200} placeholder="เช่น ชื่อโรงแรม หอประชุม หรือลานกลางแจ้ง" value={form.venue} onChange={(e) => set("venue", e.target.value)} />
              </label>
              <label className={label}>จอกว้าง (เมตร)
                <input className={input} type="number" inputMode="decimal" min={0.1} max={100} step="any" value={form.width_m} onChange={(e) => set("width_m", e.target.value)} />
              </label>
              <label className={label}>จอสูง (เมตร)
                <input className={input} type="number" inputMode="decimal" min={0.1} max={100} step="any" value={form.height_m} onChange={(e) => set("height_m", e.target.value)} />
              </label>
              <label className={label}>ชื่อผู้ติดต่อ *
                <input className={input} required maxLength={100} autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} />
              </label>
              <label className={label}>เบอร์โทร *
                <input className={input} type="tel" required maxLength={20} autoComplete="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
              </label>
              <label className={`${label} sm:col-span-2`}>LINE ID
                <input className={input} maxLength={60} value={form.line_id} onChange={(e) => set("line_id", e.target.value)} />
              </label>
              <label className={`${label} sm:col-span-2`}>รายละเอียดเพิ่มเติม
                <textarea className={`${input} h-auto py-3`} rows={3} maxLength={1000} value={form.note} onChange={(e) => set("note", e.target.value)} />
              </label>
              {/* ช่องล่อบอต คนจริงมองไม่เห็น */}
              <div className="absolute -left-[9999px]" aria-hidden="true">
                <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set("website", e.target.value)} /></label>
              </div>
            </div>
            {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="mt-6 inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-lg bg-[#f5b800] font-semibold text-[#0b1424] transition-colors hover:bg-[#e0a800] disabled:opacity-60">
              {busy && <LoaderCircle className="h-5 w-5 animate-spin" />} ส่งคำขอราคา
            </button>
            <p className="mt-3 text-sm text-slate-500">
              เราใช้ข้อมูลนี้เพื่อติดต่อกลับและเสนอราคาเท่านั้น อ่าน<Link href="/privacy" className="text-[#b45309] hover:underline">นโยบายความเป็นส่วนตัว</Link>
            </p>
          </form>
        )}
      </section>

      {works.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14 md:px-8 md:pt-20">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">ผลงานเช่าจอที่ผ่านมา</h2>
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {works.map((w) => (
              <figure key={w.id}>
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-200">
                  <Image src={w.url[0]} alt={w.name} fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" unoptimized />
                </div>
                <figcaption className="mt-3 font-semibold text-slate-900">{w.name}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
