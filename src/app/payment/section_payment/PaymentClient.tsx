"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";
const POLL_INTERVAL_MS = 4000;

type OrderStatus = "pending" | "checking" | "confirmed" | "success" | "canceled";

type PaymentInfo = {
  order_id: number;
  order_status: OrderStatus;
  total_price: number;
  payment_id: string | null;
  qrDataUrl: string | null;
  expires_at: string | null;
  has_slip: boolean;
};

type PromptPayAccount = { first_name?: string; last_name?: string; payKey?: string };

function formatMMSS(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function formatBaht(value: number) {
  return new Intl.NumberFormat("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function formatPayKey(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return digits.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3");
  if (digits.length === 13) return digits.replace(/(\d{1})(\d{4})(\d{5})(\d{2})(\d{1})/, "$1-$2-$3-$4-$5");
  return value;
}

async function readError(res: Response) {
  const text = await res.text().catch(() => "");
  try {
    const json = JSON.parse(text);
    return json?.message || json?.error || `เกิดข้อผิดพลาด (${res.status})`;
  } catch {
    return text || `เกิดข้อผิดพลาด (${res.status})`;
  }
}

export default function PaymentPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const orderId = useMemo(() => Number(searchParams.get("order_id") || 0), [searchParams]);

  const [info, setInfo] = useState<PaymentInfo | null>(null);
  const [account, setAccount] = useState<PromptPayAccount | null>(null);
  const [shopOpen, setShopOpen] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState("");
  const [creatingQr, setCreatingQr] = useState(false);
  const [remainingSec, setRemainingSec] = useState(0);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const qrExpired = !info?.qrDataUrl || remainingSec <= 0;
  const canUpload =
    !!info?.payment_id && (info.order_status === "pending" || info.order_status === "checking");

  // ─── load ───────────────────────────────────────────────────────────────
  const loadInfo = useCallback(async () => {
    const res = await fetch(`${API_URL}/api/payment/order/${orderId}`, { credentials: "include" });
    if (res.status === 401) {
      router.push(`/login`);
      return null;
    }
    if (!res.ok) throw new Error(await readError(res));
    const json = await res.json();
    const data = json?.data as PaymentInfo;
    setInfo(data);
    return data;
  }, [orderId, router]);

  const createQr = useCallback(async () => {
    setCreatingQr(true);
    setErrorText("");
    try {
      const res = await fetch(`${API_URL}/api/payment`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_order: orderId, payment_method: "PROMPTPAY" }),
      });
      if (!res.ok) throw new Error(await readError(res));
      await loadInfo();
    } catch (error: any) {
      setErrorText(error?.message || "สร้าง QR ไม่สำเร็จ");
    } finally {
      setCreatingQr(false);
    }
  }, [loadInfo, orderId]);

  useEffect(() => {
    if (!(orderId > 0)) {
      setLoading(false);
      setErrorText("ไม่พบเลขออเดอร์");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [data, ppRes] = await Promise.all([
          loadInfo(),
          fetch(`${API_URL}/api/promtpay?page=1&limit=10`, { credentials: "include" })
            .then((r) => r.json())
            .catch(() => null),
        ]);
        if (cancelled) return;
        const active = (ppRes?.data?.data || []).find((item: any) => item.is_active === true);
        setAccount(active ? { first_name: active.first_name, last_name: active.last_name, payKey: active.payKey } : null);
        setShopOpen(!!active);
        // ยังไม่เคยสร้าง QR เลย → สร้างให้อัตโนมัติ
        if (data && data.order_status === "pending" && !data.payment_id && active) {
          await createQr();
        }
      } catch (error: any) {
        if (!cancelled) setErrorText(error?.message || "โหลดข้อมูลไม่สำเร็จ");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  // ─── countdown ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!info?.expires_at || !info.qrDataUrl) {
      setRemainingSec(0);
      return;
    }
    const expireMs = new Date(info.expires_at).getTime();
    const tick = () => setRemainingSec(Math.max(0, Math.floor((expireMs - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [info?.expires_at, info?.qrDataUrl]);

  // ─── poll (เผื่อยืนยันจากอีกเครื่อง/แอดมิน) ─────────────────────────────
  useEffect(() => {
    if (!info?.payment_id || info.order_status !== "pending") return;
    const pid = info.payment_id;
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/api/payment/poll/${pid}`, { credentials: "include" });
        if (!res.ok) return;
        const status: string = (await res.json())?.data?.order_status ?? "";
        if (["confirmed", "checking", "success"].includes(status)) {
          if (pollRef.current) clearInterval(pollRef.current);
          setConfirmed(true);
          setTimeout(() => router.push(`/check_order?order_id=${orderId}`), 1500);
        }
      } catch {}
    }, POLL_INTERVAL_MS);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [info?.payment_id, info?.order_status, orderId, router]);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // ─── upload ─────────────────────────────────────────────────────────────
  const handleUpload = async () => {
    if (!file || !info?.payment_id) return;
    setUploading(true);
    setUploadError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${API_URL}/api/payment/${info.payment_id}`, {
        method: "PUT",
        credentials: "include",
        body: formData,
      });
      if (!res.ok) throw new Error(await readError(res));
      const data = await res.json();
      if (data?.status !== "success") throw new Error(data?.message || "เกิดข้อผิดพลาด");
      setConfirmed(true);
      router.push(`/check_order?order_id=${orderId}`);
    } catch (error: any) {
      setUploadError(error?.message || "อัปโหลดไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  };

  // ─── render ─────────────────────────────────────────────────────────────
  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-[#0f172a]">
      <div className="mx-auto max-w-md">
        <div className="mb-5 flex items-baseline justify-between">
          <h1 className="text-2xl font-bold">ชำระเงิน</h1>
          {orderId > 0 && <span className="text-sm text-slate-500">ออเดอร์ #{orderId}</span>}
        </div>
        {children}
      </div>
    </div>
  );

  if (loading) return shell(<p className="py-16 text-center text-sm text-slate-500">กำลังโหลด…</p>);

  if (!info) {
    return shell(
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <p className="text-sm text-red-700">{errorText || "ไม่พบข้อมูลออเดอร์"}</p>
        <Link href="/history_payment" className="mt-4 inline-block text-sm font-semibold text-[#0f172a] underline">
          ไปที่ประวัติการสั่งซื้อ
        </Link>
      </div>,
    );
  }

  if (info.order_status === "canceled") {
    return shell(
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <p className="font-semibold">ออเดอร์นี้ถูกยกเลิกแล้ว</p>
        <p className="mt-1 text-sm text-slate-600">
          ถ้าโอนเงินไปแล้ว กรุณาติดต่อร้านพร้อมสลิป โทร{" "}
          <a href="tel:+66873683548" className="font-semibold underline">087-368-3548</a>
        </p>
      </div>,
    );
  }

  if (info.order_status === "confirmed" || info.order_status === "success" || confirmed) {
    return shell(
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5">
        <p className="font-semibold text-emerald-800">ชำระเงินเรียบร้อยแล้ว</p>
        <Link href={`/check_order?order_id=${orderId}`} className="mt-3 inline-block text-sm font-semibold text-emerald-800 underline">
          ดูสถานะออเดอร์
        </Link>
      </div>,
    );
  }

  return shell(
    <>
      {errorText && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{errorText}</div>
      )}

      {info.order_status === "checking" && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          ได้รับสลิปแล้ว ร้านกำลังตรวจสอบ ถ้าส่งรูปผิด อัปโหลดใหม่ได้ด้านล่าง
        </div>
      )}

      {/* ยอดและ QR */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5">
          <p className="text-sm text-slate-500">ยอดที่ต้องชำระ</p>
          <p className="mt-1 text-3xl font-bold">฿{formatBaht(info.total_price)}</p>
          {account && (
            <p className="mt-2 text-sm text-slate-600">
              พร้อมเพย์ {formatPayKey(account.payKey || "")} · {account.first_name} {account.last_name}
            </p>
          )}
        </div>

        {info.order_status === "pending" && (
          <div className="p-5 text-center">
            {!qrExpired && info.qrDataUrl ? (
              <>
                <img
                  src={info.qrDataUrl}
                  alt="QR พร้อมเพย์"
                  className="mx-auto h-60 w-60 rounded border border-slate-200 object-contain"
                />
                <p className="mt-3 text-sm text-slate-600">
                  สแกนด้วยแอปธนาคาร QR ใช้ได้อีก{" "}
                  <span className="font-semibold tabular-nums text-[#0f172a]">{formatMMSS(remainingSec)}</span>
                </p>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-600">
                  {info.payment_id ? "QR หมดอายุแล้ว ถ้ายังไม่ได้โอน กดสร้าง QR ใหม่" : "ยังไม่มี QR สำหรับออเดอร์นี้"}
                </p>
                <button
                  type="button"
                  onClick={createQr}
                  disabled={creatingQr || shopOpen === false}
                  className="mt-3 h-11 rounded-lg border border-slate-300 px-5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                >
                  {creatingQr ? "กำลังสร้าง…" : "สร้าง QR ใหม่"}
                </button>
                {shopOpen === false && (
                  <p className="mt-2 text-xs text-red-700">ร้านปิดรับชำระเงินชั่วคราว กรุณาติดต่อร้าน</p>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* อัปโหลดสลิป — ใช้ได้ตลอดจนกว่าออเดอร์จะยืนยันหรือถูกยกเลิก */}
      {canUpload && (
        <section className="mt-4 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">โอนแล้ว? อัปโหลดสลิป</h2>
          <p className="mt-1 text-sm text-slate-600">
            อัปโหลดได้แม้ QR จะหมดอายุ ระบบจะตรวจกับธนาคารให้ภายในไม่กี่วินาที
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              setUploadError("");
              setFile(e.target.files?.[0] ?? null);
            }}
          />

          {preview ? (
            <div className="mt-4 flex items-center gap-3">
              <img src={preview} alt="สลิปที่เลือก" className="h-24 w-20 rounded border border-slate-200 object-cover" />
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium">{file?.name}</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-1 text-slate-600 underline"
                >
                  เปลี่ยนรูป
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 h-24 w-full rounded-lg border border-dashed border-slate-300 text-sm text-slate-600 hover:bg-slate-50"
            >
              เลือกรูปสลิปจากเครื่อง
            </button>
          )}

          {uploadError && <p className="mt-3 text-sm text-red-700">{uploadError}</p>}

          <button
            type="button"
            onClick={handleUpload}
            disabled={!file || uploading}
            className="mt-4 h-12 w-full rounded-lg bg-[#f5b800] font-semibold text-[#0b1424] hover:bg-[#e0a800] disabled:opacity-50"
          >
            {uploading ? "กำลังตรวจสลิป…" : "ส่งสลิป"}
          </button>
        </section>
      )}

      <p className="mt-5 text-center text-sm text-slate-500">
        กลับมาหน้านี้ได้ทุกเมื่อจาก{" "}
        <Link href="/history_payment" className="underline">
          ประวัติการสั่งซื้อ
        </Link>
      </p>
    </>,
  );
}
