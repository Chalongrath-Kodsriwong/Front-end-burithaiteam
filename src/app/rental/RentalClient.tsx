"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Building2, Check, CheckCircle2, LoaderCircle, MonitorPlay, Phone, Sun, X } from "lucide-react";
import { fetchWithTimeout } from "@/app/utils/fetchWithTimeout";
import type { AchievementItem } from "@/types/Achievement";
import ProvinceInput from "./ProvinceInput";

const API = process.env.NEXT_PUBLIC_API_URL || "";

type Place = "indoor" | "outdoor";

type RentalPackage = {
  id: number;
  name: string;
  description: string;
  environment: Place | "both";
  pixel_pitch: string;
  width_m: number | null;
  height_m: number | null;
  price_per_day: number | null;
  includes: string[];
  image_url: string | null;
};

const PLACES = [
  { key: "indoor", name: "Indoor", hint: "ในอาคาร ห้องประชุม ฮอลล์", Icon: Building2 },
  { key: "outdoor", name: "Outdoor", hint: "กลางแจ้ง ลานงาน เวทีคอนเสิร์ต", Icon: Sun },
] as const;
/** ชื่อเรียกต้องตรงกับ Management (client/src/app/rental/components/api.ts) */
const PITCHES = [
  { key: "P2.604", name: "คมชัดพิเศษ", hint: "ภาพละเอียด เหมาะกับงานที่คนดูอยู่ใกล้จอ เช่น งานประชุม" },
  { key: "P3.91", name: "คมชัดมาตรฐาน", hint: "คุ้มค่า เหมาะกับเวทีและงานที่คนดูจากระยะไกล" },
];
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
  const [place, setPlace] = useState<Place>("indoor");
  const [pitch, setPitch] = useState("");
  /** รุ่นจอที่เลือกในฟอร์ม ว่าง = ให้ทีมงานแนะนำ (คนละตัวกับปุ่มกรองการ์ดด้านบน) */
  const [formPitch, setFormPitch] = useState("");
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

  // แพ็กเกจของหัวข้อที่เลือก ใช้ทั้งการ์ดและช่องเลือกในฟอร์ม
  const inPlace = packages.filter((p) => p.environment === place || p.environment === "both");
  const pitches = PITCHES.filter((t) => inPlace.some((p) => p.pixel_pitch === t.key));
  const shown = pitch ? inPlace.filter((p) => p.pixel_pitch === pitch) : inPlace;

  const chosen = packages.find((p) => p.id === packageId) ?? null;
  // โหลดแพ็กเกจไม่ได้ก็ยังเลือกรุ่นจอได้
  const formPitches = packages.length ? pitches : PITCHES;

  const changePlace = (next: Place) => {
    if (next === place) return;
    setPlace(next);
    setPitch("");
    // สิ่งที่เลือกไว้ไม่มีในหัวข้อใหม่ ให้ล้างออก
    if (chosen && chosen.environment !== "both") setPackageId(null);
    if (!packages.some((p) => p.pixel_pitch === formPitch && (p.environment === next || p.environment === "both"))) {
      setFormPitch("");
    }
  };

  const changeFormPitch = (next: string) => {
    setFormPitch(next);
    if (chosen && chosen.pixel_pitch !== next) setPackageId(null);
  };

  // กดแพ็กเกจ = เติมพื้นที่กับรุ่นจอให้ ส่วนขนาดจอลูกค้ากรอกเอง
  const choosePackage = (p: RentalPackage) => {
    setPackageId(p.id);
    setFormPitch(p.pixel_pitch);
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
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, environment: place, pixel_pitch: formPitch, package_id: packageId }) },
        20_000
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message || "ส่งคำขอไม่สำเร็จ กรุณาลองใหม่");
      setDoneId(json.data.id);
      setForm(EMPTY);
      setFormPitch("");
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

          <div role="group" aria-label="พื้นที่จัดงาน" className="mt-7 grid grid-cols-2 gap-3 sm:gap-5">
            {PLACES.map(({ key, name, hint, Icon }) => (
              <button
                key={key}
                type="button"
                aria-pressed={place === key}
                onClick={() => changePlace(key)}
                className={`flex flex-col items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors sm:flex-row sm:items-center sm:gap-5 sm:p-6 ${
                  place === key ? "border-[#f5b800] bg-[#0b1424] text-white" : "border-slate-200 bg-white text-slate-900 hover:border-slate-400"
                }`}
              >
                <Icon className={`h-8 w-8 shrink-0 sm:h-10 sm:w-10 ${place === key ? "text-[#f5b800]" : "text-slate-400"}`} strokeWidth={1.6} />
                <span>
                  <span className="block text-xl font-bold sm:text-2xl">{name}</span>
                  <span className={`mt-0.5 block text-sm ${place === key ? "text-slate-300" : "text-slate-600"}`}>{hint}</span>
                </span>
              </button>
            ))}
          </div>

          {/* มีรุ่นเดียวก็ไม่ต้องให้เลือก (ตอนนี้ Outdoor มีแค่ P3.91) */}
          {pitches.length > 1 && (
            <div className="mt-6">
              <div role="group" aria-label="ความคมชัด" className="flex flex-wrap items-center gap-2">
                <span className="mr-1 w-full text-sm font-medium text-slate-700 sm:w-auto">ความคมชัด</span>
                {[{ key: "", name: "ทั้งหมด" }, ...pitches].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={pitch === t.key}
                    onClick={() => setPitch(t.key)}
                    className={`h-11 rounded-full border px-4 text-sm font-medium transition-colors ${
                      pitch === t.key ? "border-[#0b1424] bg-[#0b1424] text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-500"
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
              {pitch && <p className="mt-3 text-sm text-slate-600">{pitches.find((t) => t.key === pitch)?.hint}</p>}
            </div>
          )}

          {shown.length === 0 && (
            <p className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-600">
              ยังไม่มีแพ็กเกจในหัวข้อนี้ กรอกฟอร์มด้านล่างเพื่อขอราคาได้เลย
            </p>
          )}
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((p) => (
              <article key={p.id} className={`flex flex-col overflow-hidden rounded-xl border bg-white ${packageId === p.id ? "border-[#f5b800] ring-2 ring-[#f5b800]/40" : "border-slate-200"}`}>
                <div className="relative aspect-[16/9] bg-slate-100">
                  {p.image_url ? (
                    <Image src={p.image_url} alt={p.name} fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" unoptimized />
                  ) : (
                    <div className="flex h-full items-center justify-center text-slate-300"><MonitorPlay className="h-14 w-14" strokeWidth={1.2} /></div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  {p.pixel_pitch && (
                    <p className="mb-2 text-sm font-semibold text-[#b45309]">
                      {[PITCHES.find((t) => t.key === p.pixel_pitch)?.name, p.pixel_pitch].filter(Boolean).join(" · ")}
                    </p>
                  )}
                  <h3 className="text-lg font-semibold text-slate-900">{p.name}</h3>
                  {p.width_m && p.height_m && (
                    <p className="mt-1 text-sm text-slate-600">กว้าง {p.width_m} x สูง {p.height_m} ม.</p>
                  )}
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
              {chosen && (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-100 py-1.5 pl-4 pr-1.5 text-sm text-slate-700 sm:col-span-2">
                  <span>แพ็กเกจที่สนใจ: <strong className="font-semibold text-slate-900">{chosen.name}</strong></span>
                  <button type="button" aria-label="เอาแพ็กเกจออก" onClick={() => setPackageId(null)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 hover:text-slate-900">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
              <label className={label}>พื้นที่จัดงาน *
                <select className={input} value={place} onChange={(e) => changePlace(e.target.value as Place)}>
                  <option value="indoor">Indoor ในอาคาร</option>
                  <option value="outdoor">Outdoor กลางแจ้ง</option>
                </select>
              </label>
              <label className={label}>รุ่นจอ (ไม่บังคับ)
                <select className={input} value={formPitch} onChange={(e) => changeFormPitch(e.target.value)}>
                  <option value="">ไม่แน่ใจ ให้ทีมงานแนะนำ</option>
                  {formPitches.map((t) => <option key={t.key} value={t.key}>{t.name} ({t.key})</option>)}
                </select>
              </label>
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
              <div>
                <label htmlFor="rental-province" className={label}>จังหวัดที่จัดงาน *</label>
                <ProvinceInput id="rental-province" className={input} value={form.province} onChange={(v) => set("province", v)} />
              </div>
              <label className={`${label} sm:col-span-2`}>สถานที่จัดงาน
                <input className={input} maxLength={200} placeholder="เช่น ชื่อโรงแรม หอประชุม หรือลานกลางแจ้ง" value={form.venue} onChange={(e) => set("venue", e.target.value)} />
              </label>
              <label className={label}>จอกว้าง (เมตร)
                <input className={input} type="number" inputMode="decimal" min={0.1} max={100} step="any" placeholder={chosen?.width_m ? `แพ็กเกจนี้กว้าง ${chosen.width_m}` : "ไม่แน่ใจ เว้นว่างได้"} value={form.width_m} onChange={(e) => set("width_m", e.target.value)} />
              </label>
              <label className={label}>จอสูง (เมตร)
                <input className={input} type="number" inputMode="decimal" min={0.1} max={100} step="any" placeholder={chosen?.height_m ? `แพ็กเกจนี้สูง ${chosen.height_m}` : "ไม่แน่ใจ เว้นว่างได้"} value={form.height_m} onChange={(e) => set("height_m", e.target.value)} />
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
