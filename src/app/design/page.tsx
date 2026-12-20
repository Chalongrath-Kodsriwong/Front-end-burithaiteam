"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useCart } from "../context/CartContext";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";
const BASE_GRID_ROWS = 12;
const BASE_GRID_COLS = 8;
const DESIGN_STORAGE_KEY = "design_simulator_v1";
const MAX_FILL_SIDE = 60;

type ProductImage = { url: string; type?: string };
type ApiProduct = {
  id_products: number;
  name: string;
  brand?: string | null;
  short_description?: string | null;
  quality?: string | null;
  spec_table?: unknown;
  category?: { name?: string | null } | null;
  images?: ProductImage[];
  prices?: number[];
  discount?: {
    finalPrices?: number[];
  } | null;
};

type CatalogItem = {
  id: number;
  name: string;
  brand: string;
  image: string;
  price: number;
  category: string;
  shortDescription: string;
  widthMm?: number;
  heightMm?: number;
  pixelWidth?: number;
  pixelHeight?: number;
  maxPixels?: number;
  /** Processor: false = มีการ์ดส่งในตัว (All in One) ไม่ต้องเลือกการ์ด Sender */
  needsSenderCard?: boolean;
};

type SteelItem = {
  id: string;
  name: string;
  brand: string;
  image: string;
  price: number;
  category: string;
};

type PlacedCell = {
  row: number;
  col: number;
  moduleId: number;
};

type CatalogGroupKey =
  | "module"
  | "magnet"
  | "receiver"
  | "switching"
  | "processor"
  | "sender";

type SummaryRow = {
  key: string;
  label: string;
  /** มีเฉพาะแถวที่เป็นสินค้าในร้าน (ใส่ตะกร้าได้) — แถวเหล็กไม่มี */
  productId?: number;
  quantity: number;
  unitPrice: number;
  total: number;
};

type ZoomMode = "fit" | "75" | "90" | "110" | "125" | "150" | "175";

const steelOptions: SteelItem[] = [
  {
    id: "steel-1",
    name: "เหล็กกล่อง 1x1",
    brand: "Steel",
    image: "/image/logo_white.jpeg",
    price: 220,
    category: "steel",
  },
  {
    id: "steel-2",
    name: "เหล็กกล่อง 2x1",
    brand: "Steel",
    image: "/image/logo_white.jpeg",
    price: 320,
    category: "steel",
  },
  {
    id: "steel-3",
    name: "เหล็กกล่อง 2x2",
    brand: "Steel",
    image: "/image/logo_white.jpeg",
    price: 420,
    category: "steel",
  },
];

type ApiInventory = {
  inventory_id: number;
  inventory_name?: string;
  stock: number;
  price: number;
  finalPrice?: number;
  purchase_mode?: string | null;
  regular_discount?: number | null;
  regular_discount_end_date?: string | null;
};

/**
 * ราคาที่ลูกค้าจ่ายจริงเมื่อซื้อแบบปกติ — คิดแบบเดียวกับตะกร้า (backend cart.service):
 * ถูกสุดระหว่างราคาหลัง campaign (finalPrice จาก API) กับราคาหลังส่วนลดปกติที่ยังไม่หมดอายุ
 */
function effectiveInventoryPrice(inv: ApiInventory): number {
  const base = Number(inv.price);
  const campaign = Number(inv.finalPrice ?? base);
  const end = inv.regular_discount_end_date;
  const regularActive = !end || new Date(end).getTime() > Date.now();
  const pct = regularActive ? Number(inv.regular_discount ?? 0) : 0;
  const regular = pct > 0 ? Math.round(base * (1 - pct / 100)) : base;
  return Math.min(campaign, regular);
}

function getDisplayPrice(product: ApiProduct): number {
  const finalPrices = Array.isArray(product.discount?.finalPrices)
    ? product.discount?.finalPrices
    : [];
  const prices = Array.isArray(product.prices) ? product.prices : [];
  const source = finalPrices.length > 0 ? finalPrices : prices;
  const valid = source
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0);

  if (valid.length === 0) return 0;
  return Math.min(...valid);
}

function inferPanelDimensions(product: ApiProduct) {
  const specRoot =
    typeof product.spec_table === "object" &&
    product.spec_table !== null &&
    !Array.isArray(product.spec_table)
      ? (product.spec_table as Record<string, unknown>)
      : null;
  const simulatorConfig =
    specRoot &&
    typeof specRoot.simulator_config === "object" &&
    specRoot.simulator_config !== null &&
    !Array.isArray(specRoot.simulator_config)
      ? (specRoot.simulator_config as Record<string, unknown>)
      : specRoot &&
          typeof specRoot.simulatorConfig === "object" &&
          specRoot.simulatorConfig !== null &&
          !Array.isArray(specRoot.simulatorConfig)
        ? (specRoot.simulatorConfig as Record<string, unknown>)
        : null;

  const configWidth = Number(simulatorConfig?.widthMm);
  const configHeight = Number(simulatorConfig?.heightMm);
  if (
    Number.isFinite(configWidth) &&
    configWidth > 0 &&
    Number.isFinite(configHeight) &&
    configHeight > 0
  ) {
    return { widthMm: configWidth, heightMm: configHeight };
  }

  // อ่านจาก spec table rows — หาแถวที่ label มีคำว่า "mm" หรือ "มม"
  const specRows = specRoot && Array.isArray(specRoot.rows)
    ? (specRoot.rows as Array<{ label?: unknown; values?: unknown[] }>)
    : [];
  for (const row of specRows) {
    const label = String(row.label ?? "").toLowerCase();
    const isMmRow =
      (label.includes("mm") || label.includes("มม") || label.includes("ขนาดแผ่น") || label.includes("ขนาด")) &&
      !label.includes("pixel") && !label.includes("พิกเซล") && !label.includes("px");
    if (isMmRow) {
      const allValues = Array.isArray(row.values) ? row.values : [];
      for (const cell of allValues) {
        const m = String(cell ?? "").match(/(\d{2,4})\s*[x×]\s*(\d{2,4})/);
        if (m) {
          const w = Number(m[1]), h = Number(m[2]);
          if (Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0)
            return { widthMm: w, heightMm: h };
        }
      }
    }
  }

  const haystack = `${product.name || ""} ${product.short_description || ""}`;
  const match = haystack.match(/(\d{2,4})\s*[x×]\s*(\d{2,4})\s*(?:mm)?/i);
  if (!match) return null;

  const widthMm = Number(match[1]);
  const heightMm = Number(match[2]);
  if (!Number.isFinite(widthMm) || !Number.isFinite(heightMm)) return null;

  return { widthMm, heightMm };
}

function inferPanelPixels(product: ApiProduct) {
  const specRoot =
    typeof product.spec_table === "object" &&
    product.spec_table !== null &&
    !Array.isArray(product.spec_table)
      ? (product.spec_table as Record<string, unknown>)
      : null;
  const simulatorConfig =
    specRoot &&
    typeof specRoot.simulator_config === "object" &&
    specRoot.simulator_config !== null &&
    !Array.isArray(specRoot.simulator_config)
      ? (specRoot.simulator_config as Record<string, unknown>)
      : specRoot &&
          typeof specRoot.simulatorConfig === "object" &&
          specRoot.simulatorConfig !== null &&
          !Array.isArray(specRoot.simulatorConfig)
        ? (specRoot.simulatorConfig as Record<string, unknown>)
        : null;

  const configPixelWidth = Number(simulatorConfig?.pixelWidth);
  const configPixelHeight = Number(simulatorConfig?.pixelHeight);
  if (
    Number.isFinite(configPixelWidth) &&
    configPixelWidth > 0 &&
    Number.isFinite(configPixelHeight) &&
    configPixelHeight > 0
  ) {
    return { pixelWidth: configPixelWidth, pixelHeight: configPixelHeight };
  }

  // อ่านจาก spec table rows — หาแถวที่ label มีคำว่า "pixel" หรือ "พิกเซล" (ไม่ใช่ "สูงสุด" ซึ่งเป็นของ receiver)
  const specRows = specRoot && Array.isArray(specRoot.rows)
    ? (specRoot.rows as Array<{ label?: unknown; values?: unknown[] }>)
    : [];
  for (const row of specRows) {
    const label = String(row.label ?? "").toLowerCase();
    const isPixelRow =
      (label.includes("pixel") || label.includes("พิกเซล") || label.includes("px") ||
       label.includes("ความละเอียด") || label.includes("resolution")) &&
      !label.includes("สูงสุด") && !label.includes("mm") && !label.includes("มม");
    if (isPixelRow) {
      const allValues = Array.isArray(row.values) ? row.values : [];
      for (const cell of allValues) {
        const m = String(cell ?? "").match(/(\d{2,4})\s*[x×]\s*(\d{2,4})/);
        if (m) {
          const w = Number(m[1]), h = Number(m[2]);
          if (Number.isFinite(w) && w > 0 && w <= 256 && Number.isFinite(h) && h > 0 && h <= 256)
            return { pixelWidth: w, pixelHeight: h };
        }
      }
    }
  }

  const haystack = `${product.name || ""} ${product.short_description || ""}`;

  const labeledMatch = haystack.match(
    /(\d{2,4})\s*[x×]\s*(\d{2,4})\s*(?:pixel|pixels|พิกเซล)/i,
  );
  if (labeledMatch) {
    const pixelWidth = Number(labeledMatch[1]);
    const pixelHeight = Number(labeledMatch[2]);
    if (Number.isFinite(pixelWidth) && Number.isFinite(pixelHeight)) {
      return { pixelWidth, pixelHeight };
    }
  }

  const genericMatches = [
    ...haystack.matchAll(/(\d{2,4})\s*[x×]\s*(\d{2,4})/gi),
  ];
  const pixelCandidate = genericMatches
    .map((match) => ({
      pixelWidth: Number(match[1]),
      pixelHeight: Number(match[2]),
    }))
    .find(
      (value) =>
        Number.isFinite(value.pixelWidth) &&
        Number.isFinite(value.pixelHeight) &&
        value.pixelWidth <= 128 &&
        value.pixelHeight <= 128,
    );

  return pixelCandidate || null;
}

function classifyProduct(product: ApiProduct): CatalogGroupKey | null {
  const category = String(product.category?.name || "").toLowerCase();
  const name = String(product.name || "").toLowerCase();
  const brand = String(product.brand || "").toLowerCase();
  const shortDescription = String(
    product.short_description || "",
  ).toLowerCase();
  const text = `${category} ${name} ${brand} ${shortDescription}`;

  // Prefer explicit categories first so accessory products that mention
  // "LED Module" in their titles/descriptions do not fall into the module group.
  if (/megnent|magnet|magnete|แม่เหล็ก/.test(category)) return "magnet";
  if (/receiver|receiving|receivers/.test(category)) return "receiver";
  if (/switching/.test(category)) return "switching";
  if (/processor/.test(category)) return "processor";
  if (/sender/.test(category)) return "sender";
  if (/^led$|led\s*module|module/.test(category)) return "module";
  // สายไฟ/สายแพ (หมวด Land Cable) ไม่ใช่อุปกรณ์หลักของเครื่องคำนวณ — คำอธิบายสายไฟมีคำว่า Switching ทำให้เคยถูกจัดเป็น Power Supply ผิด
  if (/cable|สาย/.test(category)) return null;

  if (/magnet|magnete|แม่เหล็ก/.test(text)) return "magnet";
  if (/receiver|receiving|receivers/.test(text)) return "receiver";
  if (/switching/.test(text)) return "switching";
  if (/processor/.test(text)) return "processor";
  if (/sender/.test(text)) return "sender";
  if (/led\s*module|module/.test(text)) return "module";
  return null;
}

function inferReceiverMaxPixels(product: ApiProduct): number {
  const specRoot =
    typeof product.spec_table === "object" &&
    product.spec_table !== null &&
    !Array.isArray(product.spec_table)
      ? (product.spec_table as Record<string, unknown>)
      : null;

  const config =
    specRoot &&
    typeof specRoot.receiver_simulator_config === "object" &&
    specRoot.receiver_simulator_config !== null
      ? (specRoot.receiver_simulator_config as Record<string, unknown>)
      : null;

  // 1. explicit maxPixels ใน receiver_simulator_config (override สูงสุด)
  const explicit = Number(config?.maxPixels);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;

  // 2. อ่านจาก spec table rows — หาแถวที่ label เกี่ยวกับ pixel สูงสุด
  //    ข้ามแถว Common IC เพราะค่าต่ำกว่า PWM IC
  //    สแกนทุก column value (ไม่ใช่แค่ index 0) เผื่อย้าย column
  const rows = Array.isArray(specRoot?.rows)
    ? (specRoot!.rows as Array<{ label?: unknown; values?: unknown[] }>)
    : [];

  for (const row of rows) {
    const label = String(row.label ?? "").toLowerCase();
    const isMaxPixelRow =
      (label.includes("pixel") || label.includes("พิกเซล") || label.includes("px")) &&
      (label.includes("สูงสุด") || label.includes("max") || label.includes("maximum") || label.includes("รองรับ")) &&
      !label.includes("common") && !label.includes("common ic");
    if (!isMaxPixelRow) continue;

    const allValues = Array.isArray(row.values) ? row.values : [];
    for (const cell of allValues) {
      const val = String(cell ?? "");
      const m = val.match(/(\d{3,6})\s*[x×]\s*(\d{3,6})/i);
      if (m) {
        const w = Number(m[1]), h = Number(m[2]);
        if (w > 0 && h > 0) return w * h;
      }
      // รองรับกรณีเขียนตัวเลขตรงๆ เช่น "65536" หรือ "65,536"
      const single = val.replace(/,/g, "").match(/^(\d{4,6})$/);
      if (single) {
        const n = Number(single[1]);
        if (n > 0) return n;
      }
    }
  }

  // 3. Parse จากชื่อ/คำอธิบายสินค้า เช่น "256×256 pixels"
  const haystack = `${product.name || ""} ${product.short_description || ""}`;
  const match = haystack.match(/(\d{3,4})\s*[x×]\s*(\d{3,4})\s*pixels?/i);
  if (match) {
    const w = Number(match[1]), h = Number(match[2]);
    if (w > 0 && h > 0) return w * h;
  }

  // 4. Fallback
  return 65536;
}

function toCatalogItem(product: ApiProduct): CatalogItem {
  const inferred = inferPanelDimensions(product);
  const inferredPixels = inferPanelPixels(product);

  return {
    id: product.id_products,
    name: product.name || "No name",
    brand: product.brand || "-",
    image: product.images?.[0]?.url || "/image/logo_white.jpeg",
    price: getDisplayPrice(product),
    category: product.category?.name || "",
    shortDescription: product.short_description || "",
    widthMm: inferred?.widthMm,
    heightMm: inferred?.heightMm,
    pixelWidth: inferredPixels?.pixelWidth,
    pixelHeight: inferredPixels?.pixelHeight,
    maxPixels: inferReceiverMaxPixels(product),
  };
}

function formatBaht(value: number) {
  return `${value.toLocaleString()} ฿`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function CatalogCarousel({
  title,
  items,
  sectionKey,
  selectedId,
  onSelect,
  scrollRefs,
  draggable,
}: {
  title: string;
  items: Array<CatalogItem | SteelItem>;
  sectionKey: string;
  selectedId: string | number | null;
  onSelect: (item: CatalogItem | SteelItem) => void;
  scrollRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
  draggable?: boolean;
}) {
  const scrollByAmount = (direction: "left" | "right") => {
    const node = scrollRefs.current[sectionKey];
    if (!node) return;
    node.scrollBy({
      left: direction === "left" ? -300 : 300,
      behavior: "smooth",
    });
  };

  return (
    <section className="rounded-sm border border-slate-200 bg-[#f8fafc] p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-base font-bold text-[#0f172a]">{title}</h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollByAmount("left")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-slate-200 bg-[#ffffff] text-[#b45309] transition hover:border-slate-300"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount("right")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-slate-200 bg-[#ffffff] text-[#b45309] transition hover:border-slate-300"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={(node) => {
          scrollRefs.current[sectionKey] = node;
        }}
        className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.length === 0 ? (
          <div className="rounded-sm border border-dashed border-slate-200 px-4 py-6 text-sm text-[#94a3b8]">
            ยังไม่มีข้อมูลในหมวดนี้
          </div>
        ) : (
          items.map((item) => {
            const isSelected = String(selectedId) === String(item.id);
            return (
              <button
                key={String(item.id)}
                type="button"
                onClick={() => onSelect(item)}
                draggable={draggable}
                onDragStart={(event) => {
                  if (!draggable) return;
                  event.dataTransfer.setData(
                    "application/x-design-module",
                    String(item.id),
                  );
                  event.dataTransfer.effectAllowed = "copy";
                }}
                className={`min-w-[150px] max-w-[150px] rounded-sm border p-3 text-left transition ${
                  isSelected
                    ? "border-[#0b1424] bg-slate-100"
                    : "border-slate-200 bg-[#ffffff] hover:border-slate-300"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="mb-3 aspect-[4/3] overflow-hidden rounded-sm bg-[#ffffff] border border-slate-200">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.src = "/image/logo_white.jpeg";
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <p className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold text-[#0f172a]">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#94a3b8]">{item.brand}</p>
                  <p className="text-sm font-bold text-[#b45309]">
                    {formatBaht(item.price)}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}

export default function DesignPage() {
  const [moduleItems, setModuleItems] = useState<CatalogItem[]>([]);
  const [magnetItems, setMagnetItems] = useState<CatalogItem[]>([]);
  const [receiverItems, setReceiverItems] = useState<CatalogItem[]>([]);
  const [switchingItems, setSwitchingItems] = useState<CatalogItem[]>([]);
  const [processorItems, setProcessorItems] = useState<CatalogItem[]>([]);
  const [senderItems, setSenderItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedModule, setSelectedModule] = useState<CatalogItem | null>(
    null,
  );
  const [selectedMagnet, setSelectedMagnet] = useState<CatalogItem | null>(
    null,
  );
  const [selectedReceiver, setSelectedReceiver] = useState<CatalogItem | null>(
    null,
  );
  const [selectedSwitching, setSelectedSwitching] =
    useState<CatalogItem | null>(null);
  const [selectedProcessor, setSelectedProcessor] =
    useState<CatalogItem | null>(null);
  const [selectedSender, setSelectedSender] = useState<CatalogItem | null>(
    null,
  );
  const [selectedSteel, setSelectedSteel] = useState<SteelItem>(
    steelOptions[0],
  );
  // ลูกค้าต้องกดเลือกเหล็กเอง (selectedSteel มีค่าเริ่มต้นเพื่อให้โค้ดคำนวณไม่พัง)
  const [steelChosen, setSteelChosen] = useState(false);
  // หมวดที่ลูกค้ากด ✕ "ไม่เอา" (ไม่บังคับเลือก และไม่นับในรายการวัสดุ)
  const [skippedSteps, setSkippedSteps] = useState<string[]>([]);

  const [placedCells, setPlacedCells] = useState<PlacedCell[]>([]);
  const [gridSize, setGridSize] = useState({
    rows: BASE_GRID_ROWS,
    cols: BASE_GRID_COLS,
  });
  const [sizeWidthM, setSizeWidthM] = useState("");
  const [sizeHeightM, setSizeHeightM] = useState("");
  const [sizeNote, setSizeNote] = useState("");
  const [zoomMode, setZoomMode] = useState<ZoomMode>("fit");
  const [switchingMode, setSwitchingMode] = useState<"safe" | "max">("safe");
  const [receiverMode, setReceiverMode] = useState<"general" | "camera" | "broadcast">("general");
  const isPointerDownRef = useRef(false);
  const selectionAnchorRef = useRef<{ row: number; col: number } | null>(null);
  const selectionCursorRef = useRef<{ row: number; col: number } | null>(null);
  const [selectionBoundsVis, setSelectionBoundsVis] = useState<{
    minRow: number;
    maxRow: number;
    minCol: number;
    maxCol: number;
  } | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<{
    x: number;
    y: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);
  const [restoredState, setRestoredState] = useState<{
    moduleId?: number;
    receiverId?: number;
    switchingId?: number;
    processorId?: number;
    senderId?: number;
    magnetId?: number;
    steelId?: string;
    skipped?: string[];
    placedCells?: PlacedCell[];
  } | null>(null);
  const [boardViewportSize, setBoardViewportSize] = useState({
    width: 0,
    height: 0,
  });

  const scrollRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const boardViewportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const raw = window.localStorage.getItem(DESIGN_STORAGE_KEY);
      if (!raw) return;
      setRestoredState(JSON.parse(raw));
    } catch (error) {
      console.warn("Failed to restore saved design state", error);
    }
  }, []);

  useEffect(() => {
    const node = boardViewportRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setBoardViewportSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    async function fetchCatalog() {
      try {
        setLoading(true);
        const res = await fetch(`${API_URL}/api/products`, {
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        const data = Array.isArray(json?.data) ? json.data : [];

        const grouped = {
          module: [] as CatalogItem[],
          magnet: [] as CatalogItem[],
          receiver: [] as CatalogItem[],
          switching: [] as CatalogItem[],
          processor: [] as CatalogItem[],
          sender: [] as CatalogItem[],
        };

        data.forEach((product: ApiProduct) => {
          const kind = classifyProduct(product);
          if (!kind) return;
          const item = toCatalogItem(product);
          if (item.price <= 0) return;
          grouped[kind].push(item);
        });

        // รายการสินค้า (/api/products) ไม่มีส่วนลดปกติราย option → ดึงรายละเอียดมาคิดราคาจริง
        // ให้ตรงกับที่ตะกร้าคิด (ถ้าดึงไม่ได้ ใช้ราคาจากรายการเดิม)
        const allItems = Object.values(grouped).flat();
        await Promise.all(
          allItems.map(async (item) => {
            try {
              const r = await fetch(`${API_URL}/api/products/${item.id}`, { cache: "no-store" });
              if (!r.ok) return;
              const dj = await r.json();
              const detail = dj?.data ?? dj;
              if (typeof detail?.needs_sender_card === "boolean") item.needsSenderCard = detail.needs_sender_card;
              const prices: number[] = [];
              for (const v of detail?.variants ?? []) {
                for (const inv of (v?.inventories ?? []) as ApiInventory[]) {
                  if ((inv.purchase_mode ?? "normal") === "preorder_only") continue;
                  const p = effectiveInventoryPrice(inv);
                  if (Number.isFinite(p) && p > 0) prices.push(p);
                }
              }
              if (prices.length > 0) item.price = Math.min(...prices);
            } catch {
              /* ใช้ราคาเดิม */
            }
          }),
        );

        setModuleItems(grouped.module);
        setMagnetItems(grouped.magnet);
        setReceiverItems(grouped.receiver);
        setSwitchingItems(grouped.switching);
        setProcessorItems(grouped.processor);
        setSenderItems(grouped.sender);

        setSelectedModule(
          (prev) =>
            prev ||
            grouped.module.find(
              (item) => item.id === restoredState?.moduleId,
            ) ||
            null,
        );
        setSelectedMagnet(
          (prev) =>
            prev ||
            grouped.magnet.find((item) => item.id === restoredState?.magnetId) ||
            null,
        );
        setSelectedReceiver(
          (prev) =>
            prev ||
            grouped.receiver.find(
              (item) => item.id === restoredState?.receiverId,
            ) ||
            null,
        );
        setSelectedSwitching(
          (prev) =>
            prev ||
            grouped.switching.find(
              (item) => item.id === restoredState?.switchingId,
            ) ||
            null,
        );
        setSelectedProcessor(
          (prev) =>
            prev ||
            grouped.processor.find(
              (item) => item.id === restoredState?.processorId,
            ) ||
            null,
        );
        setSelectedSender(
          (prev) =>
            prev ||
            grouped.sender.find(
              (item) => item.id === restoredState?.senderId,
            ) ||
            null,
        );
        const restoredSteel = steelOptions.find((item) => item.id === restoredState?.steelId);
        setSelectedSteel(restoredSteel || steelOptions[0]);
        if (restoredSteel) setSteelChosen(true);
        if (Array.isArray(restoredState?.skipped)) {
          // เก็บเฉพาะหมวดที่ไม่เอาได้ (ค่าที่บันทึกจากเวอร์ชันก่อนอาจมีหมวดอื่น)
          setSkippedSteps(restoredState.skipped.filter((k) => SKIPPABLE_STEPS.includes(k as DesignStepKey)));
        }
        setPlacedCells(
          Array.isArray(restoredState?.placedCells)
            ? restoredState.placedCells
            : [],
        );
        const restoredCells = Array.isArray(restoredState?.placedCells)
          ? restoredState.placedCells
          : [];
        const restoredMaxRow = restoredCells.reduce(
          (max, cell) => Math.max(max, cell.row),
          -1,
        );
        const restoredMaxCol = restoredCells.reduce(
          (max, cell) => Math.max(max, cell.col),
          -1,
        );
        setGridSize({
          rows: Math.max(BASE_GRID_ROWS, restoredMaxRow + 4),
          cols: Math.max(BASE_GRID_COLS, restoredMaxCol + 4),
        });
      } catch (error) {
        console.error("Failed to fetch design catalog:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchCatalog();
  }, [restoredState]);

  useEffect(() => {
    if (typeof window === "undefined" || loading) return;

    window.localStorage.setItem(
      DESIGN_STORAGE_KEY,
      JSON.stringify({
        moduleId: selectedModule?.id,
        receiverId: selectedReceiver?.id,
        switchingId: selectedSwitching?.id,
        processorId: selectedProcessor?.id,
        senderId: selectedSender?.id,
        magnetId: selectedMagnet?.id,
        steelId: steelChosen ? selectedSteel?.id : undefined,
        skipped: skippedSteps,
        placedCells,
      }),
    );
  }, [
    loading,
    placedCells,
    selectedModule,
    selectedProcessor,
    selectedReceiver,
    selectedSender,
    selectedSteel,
    selectedSwitching,
    selectedMagnet,
    steelChosen,
    skippedSteps,
  ]);

  const placeAt = (row: number, col: number, moduleIdOverride?: number) => {
    const targetModuleId = moduleIdOverride ?? selectedModule?.id;
    if (!targetModuleId) return;

    setPlacedCells((prev) => {
      const exists = prev.find((cell) => cell.row === row && cell.col === col);
      if (exists) {
        return prev.filter((cell) => !(cell.row === row && cell.col === col));
      }

      return [...prev, { row, col, moduleId: targetModuleId }];
    });
  };

  const fillBySize = () => {
    if (!ensureReadyToPlace() || !selectedModule) {
      if (!loading && missingItems.length > 0) {
        setSizeNote(`กรุณาเลือกอุปกรณ์ให้ครบก่อนวางจอ — ยังไม่ได้เลือก: ${missingItems.map((m) => m.label).join(", ")}`);
      }
      return;
    }
    const widthM = parseFloat(sizeWidthM);
    const heightM = parseFloat(sizeHeightM);
    if (!(widthM > 0) || !(heightM > 0)) {
      setSizeNote("ใส่ความกว้างและความสูงเป็นเมตร เช่น 3 และ 2");
      return;
    }
    const panelW = selectedModule.widthMm ?? 320;
    const panelH = selectedModule.heightMm ?? 160;
    const cols = Math.max(1, Math.round((widthM * 1000) / panelW));
    const rows = Math.max(1, Math.round((heightM * 1000) / panelH));
    if (cols > MAX_FILL_SIDE || rows > MAX_FILL_SIDE) {
      setSizeNote(
        `ขนาดนี้ต้องใช้ ${cols} x ${rows} แผ่น ใหญ่เกินกว่าที่ตารางรองรับ กรุณาติดต่อเราเพื่อออกแบบโดยตรง`,
      );
      return;
    }
    const cells: PlacedCell[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        cells.push({ row: r + 1, col: c + 1, moduleId: selectedModule.id });
      }
    }
    setPlacedCells(cells);
    const realW = ((cols * panelW) / 1000).toFixed(2);
    const realH = ((rows * panelH) / 1000).toFixed(2);
    setSizeNote(
      `วางจอ ${cols} x ${rows} = ${cols * rows} แผ่น ขนาดจริง ${realW} x ${realH} ม. (ปัดให้ลงตัวกับขนาดแผ่นจอ)`,
    );
  };

  const placementMap = useMemo(() => {
    const map = new Map<string, PlacedCell>();
    placedCells.forEach((cell) => {
      map.set(`${cell.row}-${cell.col}`, cell);
    });
    return map;
  }, [placedCells]);

  const moduleLookup = useMemo(() => {
    const map = new Map<number, CatalogItem>();
    moduleItems.forEach((item) => map.set(item.id, item));
    return map;
  }, [moduleItems]);

  const moduleCounts = useMemo(() => {
    const counts = new Map<number, number>();
    placedCells.forEach((cell) => {
      counts.set(cell.moduleId, (counts.get(cell.moduleId) || 0) + 1);
    });
    return counts;
  }, [placedCells]);

  const occupiedBounds = useMemo(() => {
    if (placedCells.length === 0) return null;
    const rows = placedCells.map((cell) => cell.row);
    const cols = placedCells.map((cell) => cell.col);
    const minRow = Math.min(...rows);
    const maxRow = Math.max(...rows);
    const minCol = Math.min(...cols);
    const maxCol = Math.max(...cols);
    return {
      minRow,
      maxRow,
      minCol,
      maxCol,
      width: maxCol - minCol + 1,
      height: maxRow - minRow + 1,
    };
  }, [placedCells]);

  const totalModuleCount = placedCells.length;
  const estimatedMagnetCount = totalModuleCount * 4;
  const receiverMaxPixels = selectedReceiver?.maxPixels ?? 65536;
  const modulePxPerPanel =
    (selectedModule?.pixelWidth ?? 64) * (selectedModule?.pixelHeight ?? 64);
  const maxPanelsPerReceiver = Math.max(1, Math.floor(receiverMaxPixels / modulePxPerPanel));
  const receiverModeFactor =
    receiverMode === "broadcast" ? 0.40 : receiverMode === "camera" ? 0.65 : 0.85;
  const receiverPanelsPerUnit = Math.max(1, Math.floor(maxPanelsPerReceiver * receiverModeFactor));
  const estimatedReceiverCount =
    totalModuleCount > 0 ? Math.ceil(totalModuleCount / receiverPanelsPerUnit) : 0;
  const switchingModulesPerUnit = switchingMode === "max" ? 5 : 4;
  const estimatedSwitchingCount =
    totalModuleCount > 0
      ? Math.ceil(totalModuleCount / switchingModulesPerUnit)
      : 0;
  const estimatedProcessorCount =
    totalModuleCount > 0 && selectedProcessor ? 1 : 0;
  // Processor ที่มีการ์ดส่งในตัว (All in One) ไม่ต้องใช้การ์ด Sender แยก (ไม่รู้ข้อมูล = ถือว่าต้องใช้)
  const processorNeedsSender = !!selectedProcessor && selectedProcessor.needsSenderCard !== false;
  const estimatedSenderCount =
    totalModuleCount > 0 && selectedSender && processorNeedsSender ? 1 : 0;
  // เปลี่ยนไปเลือก Processor แบบ All in One → ล้างการ์ด Sender ที่เคยเลือกไว้
  useEffect(() => {
    if (selectedProcessor && !processorNeedsSender) setSelectedSender(null);
  }, [selectedProcessor, processorNeedsSender]);
  const selectedModuleWidthMm = selectedModule?.widthMm ?? 320;
  const selectedModuleHeightMm = selectedModule?.heightMm ?? 160;
  const moduleAspectRatio = selectedModuleWidthMm / selectedModuleHeightMm;
  const cellHeightPx = Math.round(
    clamp((selectedModuleHeightMm / 128) * 54, 48, 116),
  );
  const cellWidthPx = Math.round(
    clamp(cellHeightPx * moduleAspectRatio, 84, 230),
  );
  const maxPlacedRow = placedCells.reduce(
    (max, cell) => Math.max(max, cell.row),
    -1,
  );
  const maxPlacedCol = placedCells.reduce(
    (max, cell) => Math.max(max, cell.col),
    -1,
  );
  const gridRows = gridSize.rows;
  const gridCols = gridSize.cols;
  const canvasWidthPx = gridCols * cellWidthPx;
  const canvasHeightPx = gridRows * cellHeightPx;
  const boardPaddingPx = 56;
  const rawFitScale = Math.min(
    1,
    boardViewportSize.width > 0
      ? (boardViewportSize.width - boardPaddingPx) / canvasWidthPx
      : 1,
    boardViewportSize.height > 0
      ? (boardViewportSize.height - boardPaddingPx) / canvasHeightPx
      : 1,
  );
  const fitScale = Number(rawFitScale.toFixed(3));
  const manualZoomScaleMap: Record<Exclude<ZoomMode, "fit">, number> = {
    "75": 0.75,
    "90": 0.9,
    "110": 1.1,
    "125": 1.25,
    "150": 1.5,
    "175": 1.75,
  };
  const boardChromePadding = 72;
  const stageBaseWidth = canvasWidthPx + boardChromePadding;
  const stageBaseHeight = canvasHeightPx + boardChromePadding;
  const manualZoom = zoomMode === "fit" ? 1 : manualZoomScaleMap[zoomMode];
  const viewScale = Number(
    (zoomMode === "fit" ? fitScale : fitScale * manualZoom).toFixed(3),
  );
  const fittedCanvasWidth = stageBaseWidth * viewScale;
  const fittedCanvasHeight = stageBaseHeight * viewScale;
  const isZoomedView = zoomMode !== "fit";
  const screenWidthM = occupiedBounds
    ? Number(((occupiedBounds.width * selectedModuleWidthMm) / 1000).toFixed(2))
    : 0;
  const screenHeightM = occupiedBounds
    ? Number(
        ((occupiedBounds.height * selectedModuleHeightMm) / 1000).toFixed(2),
      )
    : 0;
  const screenAreaSqM = Number((screenWidthM * screenHeightM).toFixed(2));
  // ขนาดจอ = กรอบที่วางแผ่นจริง (เดิมเอาจำนวนแผ่นทั้งหมด × ความกว้าง ทำให้ 4×4 แผ่นกลายเป็น 5.12×2.56 ม.)
  const approximatePanelWidthM = totalModuleCount ? screenWidthM : 0;
  const approximatePanelHeightM = totalModuleCount ? screenHeightM : 0;
  const approximatePanelAreaSqM = totalModuleCount
    ? Number(
        (
          totalModuleCount *
          (selectedModuleWidthMm / 1000) *
          (selectedModuleHeightMm / 1000)
        ).toFixed(2),
      )
    : 0;
  const steelYPieceCount = totalModuleCount * 2;
  const steelXPieceCount = totalModuleCount * 2;
  const steelYPieceLengthM = Number((selectedModuleHeightMm / 1000).toFixed(3));
  const steelXPieceLengthM = Number((selectedModuleWidthMm / 1000).toFixed(3));
  const steelYPerPanelM = Number((2 * steelYPieceLengthM).toFixed(3));
  const steelXPerPanelM = Number((2 * steelXPieceLengthM).toFixed(3));
  const steelYLinearMeters = Number(
    (steelYPieceCount * steelYPieceLengthM).toFixed(2),
  );
  const steelXLinearMeters = Number(
    (steelXPieceCount * steelXPieceLengthM).toFixed(2),
  );
  const estimatedSteelLinearMeters = Number(
    (steelXLinearMeters + steelYLinearMeters).toFixed(2),
  );

  const summaryRows = useMemo<SummaryRow[]>(() => {
    const rows: SummaryRow[] = [];

    moduleCounts.forEach((quantity, moduleId) => {
      const item = moduleLookup.get(moduleId);
      if (!item) return;
      rows.push({
        key: `module-${moduleId}`,
        productId: moduleId,
        label: `รุ่นจอ ${item.name}`,
        quantity,
        unitPrice: item.price,
        total: quantity * item.price,
      });
    });

    if (selectedReceiver && estimatedReceiverCount > 0) {
      rows.push({
        key: `receiver-${selectedReceiver.id}`,
        productId: selectedReceiver.id,
        label: `รุ่นการ์ด Receiver ${selectedReceiver.name}`,
        quantity: estimatedReceiverCount,
        unitPrice: selectedReceiver.price,
        total: estimatedReceiverCount * selectedReceiver.price,
      });
    }

    if (selectedSwitching && estimatedSwitchingCount > 0) {
      rows.push({
        key: `switching-${selectedSwitching.id}`,
        productId: selectedSwitching.id,
        label: `รุ่น Switching ${selectedSwitching.name}`,
        quantity: estimatedSwitchingCount,
        unitPrice: selectedSwitching.price,
        total: estimatedSwitchingCount * selectedSwitching.price,
      });
    }

    if (selectedProcessor && estimatedProcessorCount > 0) {
      rows.push({
        key: `processor-${selectedProcessor.id}`,
        productId: selectedProcessor.id,
        label: `รุ่น Processor ${selectedProcessor.name}`,
        quantity: estimatedProcessorCount,
        unitPrice: selectedProcessor.price,
        total: estimatedProcessorCount * selectedProcessor.price,
      });
    }

    if (selectedSender && estimatedSenderCount > 0) {
      rows.push({
        key: `sender-${selectedSender.id}`,
        productId: selectedSender.id,
        label: `รุ่นการ์ด Sender ${selectedSender.name}`,
        quantity: estimatedSenderCount,
        unitPrice: selectedSender.price,
        total: estimatedSenderCount * selectedSender.price,
      });
    }

    if (steelChosen && estimatedSteelLinearMeters > 0) {
      rows.push({
        key: `${selectedSteel.id}-x`,
        label: `เหล็กแกน X ${selectedSteel.name} (${steelXPieceLengthM.toLocaleString()} ม./ช่วงคาน)`,
        quantity: steelXLinearMeters,
        unitPrice: selectedSteel.price,
        total: steelXLinearMeters * selectedSteel.price,
      });
      rows.push({
        key: `${selectedSteel.id}-y`,
        label: `เหล็กแกน Y ${selectedSteel.name} (${steelYPieceLengthM.toLocaleString()} ม./ช่วงราง)`,
        quantity: steelYLinearMeters,
        unitPrice: selectedSteel.price,
        total: steelYLinearMeters * selectedSteel.price,
      });
    }

    return rows;
  }, [
    estimatedProcessorCount,
    estimatedReceiverCount,
    estimatedSenderCount,
    estimatedSwitchingCount,
    moduleCounts,
    moduleLookup,
    selectedProcessor,
    selectedReceiver,
    selectedSender,
    selectedSteel,
    selectedSwitching,
    skippedSteps,
    steelChosen,
    steelXLinearMeters,
    steelXPerPanelM,
    steelXPieceLengthM,
    steelYLinearMeters,
    steelYPerPanelM,
    steelYPieceLengthM,
  ]);

  const grandTotal = summaryRows.reduce((sum, row) => sum + row.total, 0);

  // ─── ใส่ตะกร้าทั้งชุด ─────────────────────────────────────────────────
  const { refreshCart } = useCart();
  // แท็บขั้นตอนเลือกอุปกรณ์ (แผงจอ → Receiver → Power Supply → Sender/Processor → เหล็ก/แม่เหล็ก)
  type DesignStepKey = "module" | "receiver" | "switching" | "control" | "frame";
  const designSteps: { key: DesignStepKey; label: string }[] = [
    { key: "module", label: "แผงจอ" },
    { key: "receiver", label: "การ์ด Receiver" },
    { key: "switching", label: "Power Supply" },
    { key: "control", label: "Processor / Sender" },
    { key: "frame", label: "เหล็ก / แม่เหล็ก" },
  ];
  const [activeStep, setActiveStep] = useState<DesignStepKey>("module");
  const activeStepIndex = Math.max(0, designSteps.findIndex((step) => step.key === activeStep));

  // ต้องเลือกอุปกรณ์ให้ครบก่อนวางจอ (หมวดที่ร้านยังไม่มีสินค้าเลย ไม่บังคับ)
  // ทุกหมวดต้องเลือกเสมอ (ตอนนี้ไม่มีหมวดที่ "ไม่เอา" ได้) — ✕ ที่แท็บ = ล้างตัวที่เลือก
  const SKIPPABLE_STEPS: DesignStepKey[] = [];
  const isSkippable = (key: DesignStepKey) => SKIPPABLE_STEPS.includes(key);
  const isSkipped = (key: DesignStepKey) => isSkippable(key) && skippedSteps.includes(key);
  const stepHasSelection = (key: DesignStepKey) =>
    key === "module" ? !!selectedModule
    : key === "receiver" ? !!selectedReceiver
    : key === "switching" ? !!selectedSwitching
    : key === "control" ? !!selectedProcessor
    : steelChosen || !!selectedMagnet;
  /**
   * กด ✕ ที่แท็บ
   * - หมวดที่ต้องเลือก: ล้างตัวที่เลือกไว้ (ต้องเลือกใหม่ก่อนวางจอ)
   * - Sender / Processor: ไม่เอาหมวดนี้
   */
  function toggleSkipStep(key: DesignStepKey) {
    if (!isSkippable(key)) {
      if (key === "module") setSelectedModule(null);
      if (key === "receiver") setSelectedReceiver(null);
      if (key === "switching") setSelectedSwitching(null);
      if (key === "control") {
        setSelectedSender(null);
        setSelectedProcessor(null);
      }
      if (key === "frame") {
        setSteelChosen(false);
        setSelectedMagnet(null);
      }
      setActiveStep(key);
      return;
    }
    if (isSkipped(key)) {
      setSkippedSteps((prev) => prev.filter((k) => k !== key));
      setActiveStep(key);
      return;
    }
    if (key === "receiver") setSelectedReceiver(null);
    if (key === "switching") setSelectedSwitching(null);
    if (key === "control") {
      setSelectedSender(null);
      setSelectedProcessor(null);
    }
    if (key === "frame") {
      setSteelChosen(false);
      setSelectedMagnet(null);
    }
    setSkippedSteps((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setActiveStep(key);
  }
  // เลือกสินค้าในหมวดที่เคยกดไม่เอา → นับว่าเอากลับมาใช้
  useEffect(() => {
    const picked: DesignStepKey[] = [];
    if (selectedReceiver) picked.push("receiver");
    if (selectedSwitching) picked.push("switching");
    if (selectedSender || selectedProcessor) picked.push("control");
    if (steelChosen || selectedMagnet) picked.push("frame");
    if (picked.some((k) => skippedSteps.includes(k))) {
      setSkippedSteps((prev) => prev.filter((k) => !picked.includes(k as DesignStepKey)));
    }
  }, [selectedReceiver, selectedSwitching, selectedSender, selectedProcessor, steelChosen, selectedMagnet, skippedSteps]);

  const missingItems: { step: DesignStepKey; label: string }[] = [];
  if (!selectedModule && moduleItems.length > 0) missingItems.push({ step: "module", label: "รุ่นแผงจอ LED" });
  if (!selectedReceiver && receiverItems.length > 0 && !isSkipped("receiver")) missingItems.push({ step: "receiver", label: "การ์ด Receiver" });
  if (!selectedSwitching && switchingItems.length > 0 && !isSkipped("switching")) missingItems.push({ step: "switching", label: "Power Supply" });
  if (!selectedProcessor && processorItems.length > 0 && !isSkipped("control")) missingItems.push({ step: "control", label: "Processor" });
  if (processorNeedsSender && !selectedSender && senderItems.length > 0 && !isSkipped("control")) missingItems.push({ step: "control", label: "การ์ด Sender" });
  if (!steelChosen && !isSkipped("frame")) missingItems.push({ step: "frame", label: "ขนาดเหล็ก" });
  if (!selectedMagnet && magnetItems.length > 0 && !isSkipped("frame")) missingItems.push({ step: "frame", label: "แม่เหล็กยึดจอ" });
  const isStepDone = (key: DesignStepKey) => !missingItems.some((m) => m.step === key);
  const [placeWarning, setPlaceWarning] = useState(false);

  /** เช็กก่อนวางจอ: ถ้ายังเลือกไม่ครบ → เตือน + เปิดแท็บที่ขาด + เลื่อนไปที่เมนู */
  function ensureReadyToPlace(): boolean {
    if (loading) return false;
    if (missingItems.length === 0) return true;
    setPlaceWarning(true);
    setActiveStep(missingItems[0].step);
    requestAnimationFrame(() => {
      document.getElementById("design-steps")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return false;
  }

  const [bulkAdding, setBulkAdding] = useState(false);
  const [bulkResult, setBulkResult] = useState<{
    added: Array<{ label: string; quantity: number; option: string }>;
    failed: Array<{ label: string; reason: string }>;
    skipped: string[];
  } | null>(null);

  const cartableRows = summaryRows.filter((row) => row.productId && row.quantity > 0);
  const nonCartableRows = summaryRows.filter((row) => !row.productId);

  async function handleAddAllToCart() {
    if (bulkAdding || cartableRows.length === 0) return;
    setBulkAdding(true);
    setBulkResult(null);
    const added: Array<{ label: string; quantity: number; option: string }> = [];
    const failed: Array<{ label: string; reason: string }> = [];
    try {
      // ยังไม่ล็อกอิน → ไปหน้าล็อกอินแล้วกลับมาหน้านี้ (แบบที่ออกแบบไว้ถูกเก็บใน localStorage อยู่แล้ว)
      const me = await fetch(`${API_URL}/api/auth/me`, { credentials: "include" });
      if (me.status === 401 || me.status === 403) {
        window.location.href = `/login?redirect=${encodeURIComponent("/design")}`;
        return;
      }

      for (const row of cartableRows) {
        const quantity = Math.max(1, Math.round(row.quantity));
        try {
          const res = await fetch(`${API_URL}/api/products/${row.productId}`, { credentials: "include" });
          if (!res.ok) throw new Error("โหลดข้อมูลสินค้าไม่ได้");
          const json = await res.json();
          const product = json?.data ?? json;
          type Inv = ApiInventory;
          const options: Array<{ variantId: number; inv: Inv }> = [];
          for (const v of product?.variants ?? []) {
            for (const inv of (v?.inventories ?? []) as Inv[]) {
              if ((inv.purchase_mode ?? "normal") === "preorder_only") continue;
              options.push({ variantId: v.variant_id, inv });
            }
          }
          if (options.length === 0) throw new Error("สินค้านี้ยังไม่เปิดขายแบบปกติ");
          // เลือกตัวเลือกที่ราคาตรงกับที่โชว์ในตาราง (ราคาต่อชิ้น) ก่อน แล้วค่อยดูว่าสต็อกพอ
          const priceOf = (o: { inv: Inv }) => effectiveInventoryPrice(o.inv);
          // ตารางอาจโชว์ราคาปกติหรือราคาหลังลด → นับว่าตรงถ้าตรงอย่างใดอย่างหนึ่ง
          const matches = (o: { inv: Inv }) =>
            Math.abs(priceOf(o) - row.unitPrice) < 0.01 || Math.abs(Number(o.inv.price) - row.unitPrice) < 0.01;
          const ranked = [...options].sort((a, b) => {
            const am = matches(a) ? 0 : 1;
            const bm = matches(b) ? 0 : 1;
            if (am !== bm) return am - bm;
            const as = a.inv.stock >= quantity ? 0 : 1;
            const bs = b.inv.stock >= quantity ? 0 : 1;
            if (as !== bs) return as - bs;
            return priceOf(a) - priceOf(b);
          });
          const pick = ranked[0];
          if (pick.inv.stock < quantity) {
            throw new Error(
              pick.inv.stock <= 0
                ? "สินค้าหมดชั่วคราว"
                : `สต็อกเหลือ ${pick.inv.stock} ชิ้น ไม่พอกับ ${quantity} ชิ้น`,
            );
          }
          const add = await fetch(`${API_URL}/api/carts/items`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
            body: JSON.stringify({
              productId: row.productId,
              quantity,
              variantId: pick.variantId,
              inventoryId: pick.inv.inventory_id,
              isPreorder: false,
            }),
          });
          if (!add.ok) {
            const err = await add.json().catch(() => ({}));
            throw new Error(err?.message || "ใส่ตะกร้าไม่สำเร็จ");
          }
          // ชื่อตัวเลือกโชว์เฉพาะสินค้าที่มีหลายแบบ (สินค้าแบบเดียวในระบบชื่อ "No Inventory")
          const optionName = options.length > 1 ? pick.inv.inventory_name || "" : "";
          added.push({ label: row.label, quantity, option: optionName });
        } catch (e) {
          failed.push({ label: row.label, reason: e instanceof Error ? e.message : "ใส่ตะกร้าไม่สำเร็จ" });
        }
      }
      await refreshCart().catch(() => {});
      setBulkResult({ added, failed, skipped: nonCartableRows.map((r) => r.label) });
    } finally {
      setBulkAdding(false);
    }
  }

  useEffect(() => {
    setGridSize((prev) => {
      const targetRows = Math.max(BASE_GRID_ROWS, maxPlacedRow + 4);
      const targetCols = Math.max(BASE_GRID_COLS, maxPlacedCol + 4);

      if (targetRows === prev.rows && targetCols === prev.cols) {
        return prev;
      }

      return { rows: targetRows, cols: targetCols };
    });
  }, [maxPlacedCol, maxPlacedRow]);

  function computeSelBounds(
    a: { row: number; col: number },
    b: { row: number; col: number },
  ) {
    return {
      minRow: Math.min(a.row, b.row),
      maxRow: Math.max(a.row, b.row),
      minCol: Math.min(a.col, b.col),
      maxCol: Math.max(a.col, b.col),
    };
  }

  function commitSelection() {
    const anchor = selectionAnchorRef.current;
    const cursor = selectionCursorRef.current;
    if (!anchor || !cursor) return;
    const bounds = computeSelBounds(anchor, cursor);
    for (let r = bounds.minRow; r <= bounds.maxRow; r++) {
      for (let c = bounds.minCol; c <= bounds.maxCol; c++) {
        placeAt(r, c);
      }
    }
    selectionAnchorRef.current = null;
    selectionCursorRef.current = null;
    setSelectionBoundsVis(null);
  }

  function cancelSelection() {
    selectionAnchorRef.current = null;
    selectionCursorRef.current = null;
    setSelectionBoundsVis(null);
  }

  // useLayoutEffect fires synchronously after DOM mutation but before browser processes
  // pointer events — guarantees new cells see isPointerDownRef=false on their first onPointerEnter
  useLayoutEffect(() => {
    isPointerDownRef.current = false;
    selectionAnchorRef.current = null;
    selectionCursorRef.current = null;
    setSelectionBoundsVis(null);
  }, [gridSize.rows, gridSize.cols]);

  useEffect(() => {
    if (!isZoomedView) {
      setIsPanning(false);
      setPanStart(null);
      const viewport = boardViewportRef.current;
      if (viewport) {
        viewport.scrollTo({ left: 0, top: 0, behavior: "smooth" });
      }
    }
  }, [isZoomedView]);

  return (
    <div className="min-h-screen bg-[#ffffff] px-4 py-6 text-[#0f172a] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div>
          <h1 className="text-2xl font-black sm:text-3xl text-[#0f172a]">
            LED Design Simulator
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-[#475569] sm:text-base">
            เริ่มจากเลือกอุปกรณ์ให้ครบทั้ง 5 ขั้น (รุ่นจอ การ์ด Power Supply ฯลฯ) แล้วใส่ขนาดจอหรือคลิก/ลากบนตารางเพื่อวางแผ่นจอ
            ระบบจะคำนวณจำนวนอุปกรณ์และราคารวมให้อัตโนมัติ แล้วใส่ตะกร้าได้ทั้งชุด
          </p>
        </div>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(340px,0.95fr)]">
          <section className="rounded-sm border border-slate-200 bg-[#f8fafc] p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#b45309]">
                  Grid Canvas
                </p>
                <h2 className="text-lg font-bold sm:text-xl text-[#0f172a]">
                  หน้าตารางออกแบบจอ
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlacedCells([])}
                  className="rounded-sm border border-slate-200 bg-[#ffffff] px-4 py-2 text-sm font-semibold text-[#b45309] transition hover:border-slate-400"
                >
                  <RotateCcw className="mr-1 inline h-4 w-4" /> ล้างทั้งหมด
                </button>
              </div>
            </div>

            <form
              className="mb-4 rounded-sm border border-slate-200 bg-[#ffffff] p-3 text-sm"
              onSubmit={(event) => {
                event.preventDefault();
                fillBySize();
              }}
            >
              <p className="mb-2 font-semibold text-[#0f172a]">
                รู้ขนาดจออยู่แล้ว? ใส่ขนาดแล้วให้ระบบวางแผ่นจอให้
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1 text-[#64748b]">
                  กว้าง (ม.)
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={sizeWidthM}
                    onChange={(event) => setSizeWidthM(event.target.value)}
                    placeholder="เช่น 3"
                    className="h-10 w-28 rounded-sm border border-slate-300 px-3 text-[#0f172a] outline-none focus:border-[#b45309]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[#64748b]">
                  สูง (ม.)
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={sizeHeightM}
                    onChange={(event) => setSizeHeightM(event.target.value)}
                    placeholder="เช่น 2"
                    className="h-10 w-28 rounded-sm border border-slate-300 px-3 text-[#0f172a] outline-none focus:border-[#b45309]"
                  />
                </label>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-10 rounded-sm bg-[#0f172a] px-5 font-semibold text-white transition hover:bg-[#1e293b] disabled:opacity-50"
                >
                  วางจอตามขนาด
                </button>
              </div>
              {sizeNote && (
                <p className="mt-2 text-[#b45309]">{sizeNote}</p>
              )}
            </form>

            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-sm border border-slate-200 bg-[#ffffff] p-3 text-sm text-[#64748b]">
              <span>
                รุ่นจอที่กำลังเลือก:{" "}
                <strong className="text-[#0f172a]">
                  {selectedModule?.name || "ยังไม่ได้เลือก"}
                </strong>
              </span>
              <span>
                จำนวนแผ่นที่วาง:{" "}
                <strong className="text-[#0f172a]">{totalModuleCount}</strong>
              </span>
              {occupiedBounds && (
                <span>
                  พื้นที่รวม:{" "}
                  <strong className="text-[#0f172a]">
                    {occupiedBounds.width} x {occupiedBounds.height}
                  </strong>
                </span>
              )}
              {screenAreaSqM > 0 && (
                <span>
                  ขนาดจริง:{" "}
                  <strong className="text-[#b45309]">
                    {screenWidthM} x {screenHeightM} ม.
                  </strong>
                </span>
              )}
            </div>

            <div
              className="relative h-[min(78vh,820px)] overflow-hidden rounded-[28px] border-2 border-[#ecd7b8] bg-[#fffdf9] p-4 shadow-[inset_0_0_0_1px_rgba(228,215,195,0.45)]"
              onPointerUp={() => {
                isPointerDownRef.current = false;
                commitSelection();
              }}
              onPointerLeave={() => {
                isPointerDownRef.current = false;
                cancelSelection();
              }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-slate-500">
                <div className="flex flex-wrap items-center gap-3">
                  <span>Simulator Board</span>
                  <span>
                    ช่อง {gridCols} x {gridRows}
                  </span>
                  <span>
                    Scale {cellWidthPx} x {cellHeightPx} px / panel
                  </span>
                  <span>
                    Zoom {zoomMode === "fit" ? "Fit" : `${zoomMode}%`}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 rounded-full bg-white/90 px-2 py-1 shadow-sm">
                    {(
                      [
                        "75",
                        "90",
                        "fit",
                        "110",
                        "125",
                        "150",
                        "175",
                      ] as ZoomMode[]
                    ).map((option) => (
                      <label
                        key={option}
                        className={`flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 transition ${
                          zoomMode === option
                            ? "bg-black text-amber-700"
                            : "text-gray-600 hover:bg-gray-100"
                        }`}
                      >
                        <input
                          type="radio"
                          name="design-zoom"
                          value={option}
                          checked={zoomMode === option}
                          onChange={() => setZoomMode(option)}
                          className="led-radio"
                        />
                        <span>{option === "fit" ? "Fit" : `${option}%`}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="rounded-full bg-white px-3 py-1 text-[11px] text-gray-600 shadow-sm">
                  {isZoomedView
                    ? "ซูมแล้วสามารถกดลากเพื่อเลื่อนขึ้นลงซ้ายขวาได้"
                    : "ตารางจะขยายและซูมออกอัตโนมัติเมื่อวางจอใกล้ขอบ"}
                </div>
              </div>

              <div
                ref={boardViewportRef}
                className="h-[calc(100%-2.5rem)] rounded-[22px] bg-white p-6 overflow-auto"
                onPointerDown={(event) => {
                  if (!isZoomedView || !boardViewportRef.current) return;
                  setIsPanning(true);
                  setPanStart({
                    x: event.clientX,
                    y: event.clientY,
                    scrollLeft: boardViewportRef.current.scrollLeft,
                    scrollTop: boardViewportRef.current.scrollTop,
                  });
                }}
                onPointerMove={(event) => {
                  if (
                    !isZoomedView ||
                    !isPanning ||
                    !panStart ||
                    !boardViewportRef.current
                  ) {
                    return;
                  }
                  boardViewportRef.current.scrollLeft =
                    panStart.scrollLeft - (event.clientX - panStart.x);
                  boardViewportRef.current.scrollTop =
                    panStart.scrollTop - (event.clientY - panStart.y);
                }}
                onPointerUp={() => {
                  setIsPanning(false);
                  setPanStart(null);
                }}
                onPointerLeave={() => {
                  setIsPanning(false);
                  setPanStart(null);
                }}
                style={{
                  cursor: isZoomedView
                    ? isPanning
                      ? "grabbing"
                      : "grab"
                    : "default",
                }}
              >
                <div
                  className={`min-h-full min-w-full ${
                    isZoomedView ? "" : "flex items-start justify-center pt-0"
                  }`}
                >
                  <div
                    className="relative"
                    style={{
                      width: fittedCanvasWidth,
                      height: fittedCanvasHeight,
                    }}
                  >
                    <div
                      className="absolute left-0 top-0"
                      style={{
                        width: stageBaseWidth,
                        height: stageBaseHeight,
                        transform: `scale(${viewScale || 1})`,
                        transformOrigin: "top left",
                      }}
                    >
                      {/* <div className="pointer-events-none absolute left-4 top-8 text-3xl font-light text-gray-800">
                  X:
                </div>
                <div className="pointer-events-none absolute left-0 top-[5.6rem] rotate-[-90deg] text-3xl font-light text-gray-800">
                  Y:
                </div> */}

                      <div
                        className="relative ml-12 mt-10"
                        style={{ width: canvasWidthPx, height: canvasHeightPx }}
                      >
                        <div className="pointer-events-none absolute inset-x-0 -top-6 flex text-[11px] font-semibold text-slate-500">
                          {Array.from({ length: gridCols }).map((_, col) => (
                            <div
                              key={`col-label-${col}`}
                              className="text-center"
                              style={{ width: cellWidthPx }}
                            >
                              {col + 1}
                            </div>
                          ))}
                        </div>
                        <div className="pointer-events-none absolute inset-y-0 -left-8 flex flex-col text-[11px] font-semibold text-slate-500">
                          {Array.from({ length: gridRows }).map((_, row) => (
                            <div
                              key={`row-label-${row}`}
                              className="flex items-center justify-center"
                              style={{ height: cellHeightPx }}
                            >
                              {row + 1}
                            </div>
                          ))}
                        </div>

                        <div
                          className="relative z-[2] grid"
                          style={{
                            gridTemplateColumns: `repeat(${gridCols}, ${cellWidthPx}px)`,
                            gridTemplateRows: `repeat(${gridRows}, ${cellHeightPx}px)`,
                            width: canvasWidthPx,
                            height: canvasHeightPx,
                            touchAction: "none",
                          }}
                          onPointerMove={(e) => {
                            if (!isPointerDownRef.current || !selectionAnchorRef.current) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            // ใช้ขนาด rect จริงบนหน้าจอ (หลัง scale) เพื่อให้ตรงกับนิ้ว
                            const cellW = rect.width / gridCols;
                            const cellH = rect.height / gridRows;
                            const col = Math.floor((e.clientX - rect.left) / cellW);
                            const row = Math.floor((e.clientY - rect.top) / cellH);
                            const clampedRow = Math.max(0, Math.min(row, gridRows - 1));
                            const clampedCol = Math.max(0, Math.min(col, gridCols - 1));
                            const prev = selectionCursorRef.current;
                            if (prev?.row === clampedRow && prev?.col === clampedCol) return;
                            selectionCursorRef.current = { row: clampedRow, col: clampedCol };
                            setSelectionBoundsVis(
                              computeSelBounds(selectionAnchorRef.current, { row: clampedRow, col: clampedCol })
                            );
                          }}
                        >
                          {Array.from({ length: gridRows * gridCols }).map(
                            (_, index) => {
                              const row = Math.floor(index / gridCols);
                              const col = index % gridCols;
                              const cell = placementMap.get(`${row}-${col}`);
                              const module = cell
                                ? moduleLookup.get(cell.moduleId)
                                : null;
                              const pixelCols = module?.pixelWidth ?? 64;
                              const pixelRows = module?.pixelHeight ?? 32;

                              return (
                                <button
                                  key={`${row}-${col}`}
                                  type="button"
                                  onPointerDown={() => {
                                    // วางแผ่นใหม่ได้เมื่อเลือกอุปกรณ์ครบ (กดเอาแผ่นที่วางแล้วออกได้เสมอ)
                                    if (!cell && !ensureReadyToPlace()) return;
                                    isPointerDownRef.current = true;
                                    selectionAnchorRef.current = { row, col };
                                    selectionCursorRef.current = { row, col };
                                    setSelectionBoundsVis({
                                      minRow: row,
                                      maxRow: row,
                                      minCol: col,
                                      maxCol: col,
                                    });
                                  }}
                                  onPointerEnter={() => {
                                    if (
                                      isPointerDownRef.current &&
                                      selectionAnchorRef.current
                                    ) {
                                      selectionCursorRef.current = { row, col };
                                      setSelectionBoundsVis(
                                        computeSelBounds(
                                          selectionAnchorRef.current,
                                          { row, col },
                                        ),
                                      );
                                    }
                                  }}
                                  onDragOver={(event) => {
                                    event.preventDefault();
                                    event.dataTransfer.dropEffect = "copy";
                                  }}
                                  onDrop={(event) => {
                                    event.preventDefault();
                                    const draggedModuleId = Number(
                                      event.dataTransfer.getData(
                                        "application/x-design-module",
                                      ),
                                    );
                                    if (
                                      Number.isFinite(draggedModuleId) &&
                                      draggedModuleId > 0
                                    ) {
                                      const draggedFirst = moduleItems.find(
                                        (item) => item.id === draggedModuleId,
                                      );
                                      if (draggedFirst && !selectedModule) setSelectedModule(draggedFirst);
                                      if (missingItems.some((m) => m.step !== "module") && !ensureReadyToPlace()) return;
                                      placeAt(row, col, draggedModuleId);
                                      const draggedModule = moduleItems.find(
                                        (item) => item.id === draggedModuleId,
                                      );
                                      if (draggedModule) {
                                        setSelectedModule(draggedModule);
                                      }
                                    }
                                  }}
                                  className={`relative border border-[#eddcc7] transition ${
                                    cell
                                      ? "bg-white"
                                      : "bg-white hover:bg-[#fff8ee]"
                                  }`}
                                  style={{
                                    width: cellWidthPx,
                                    height: cellHeightPx,
                                  }}
                                >
                                  {module && (
                                    <>
                                      <div className="absolute inset-0 border-[2px] border-[#67d84c] bg-[#e8fde8]" />
                                      <div className="pointer-events-none absolute left-1 top-1 rounded bg-white/90 px-1 py-[1px] text-[8px] font-bold text-[#41b52c] shadow-sm sm:text-[9px]">
                                        {pixelCols} x {pixelRows}
                                      </div>
                                    </>
                                  )}
                                </button>
                              );
                            },
                          )}
                        </div>

                        {occupiedBounds && (
                          <div
                            className="pointer-events-none absolute border-[6px] border-[#775138]"
                            style={{
                              top: occupiedBounds.minRow * cellHeightPx,
                              left: occupiedBounds.minCol * cellWidthPx,
                              width: occupiedBounds.width * cellWidthPx,
                              height: occupiedBounds.height * cellHeightPx,
                            }}
                          />
                        )}

                        {selectionBoundsVis && (
                          <div
                            className="pointer-events-none absolute z-10 border-2 border-[rgba(0,150,255,0.85)] bg-[rgba(0,150,255,0.12)]"
                            style={{
                              top: selectionBoundsVis.minRow * cellHeightPx,
                              left: selectionBoundsVis.minCol * cellWidthPx,
                              width:
                                (selectionBoundsVis.maxCol -
                                  selectionBoundsVis.minCol +
                                  1) *
                                cellWidthPx,
                              height:
                                (selectionBoundsVis.maxRow -
                                  selectionBoundsVis.minRow +
                                  1) *
                                cellHeightPx,
                            }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <aside className="space-y-4 xl:sticky xl:top-[140px] xl:self-start xl:max-h-[calc(100vh-160px)] xl:overflow-y-auto">
            {/* สรุปสั้น — เห็นขนาดจอและราคารวมตลอดเวลา */}
            <div className="rounded-sm border border-amber-300 bg-[#ffffff] px-4 py-3 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm text-[#475569]">
                  {approximatePanelWidthM > 0 && approximatePanelHeightM > 0 ? (
                    <>
                      จอ ≈ <span className="font-bold text-[#0f172a]">{approximatePanelWidthM}×{approximatePanelHeightM} ม.</span>
                      <span className="mx-1 text-[#94a3b8]">·</span>
                      <span className="font-bold text-[#0f172a]">{totalModuleCount}</span> แผ่น
                    </>
                  ) : (
                    <span className="text-[#94a3b8]">ยังไม่ได้วางแผ่นจอ</span>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[#b45309]">ราคารวมโดยประมาณ</div>
                  <div className="text-xl font-black text-[#0f172a]">{formatBaht(grandTotal)}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => document.getElementById("design-summary")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="mt-3 w-full rounded-sm bg-[#0b1424] px-4 py-2 text-sm font-bold text-white hover:bg-[#1e293b]"
              >
                ดูรายการวัสดุ / ใส่ตะกร้าทั้งชุด ↓
              </button>
            </div>

            <section id="design-steps" className="scroll-mt-36 rounded-sm border border-slate-200 bg-[#f8fafc] p-4 shadow-sm sm:p-5">
              <h2 className="mb-1 text-lg font-black text-[#0f172a]">เลือกอุปกรณ์ทีละขั้น</h2>
              <p className="mb-3 text-xs text-[#64748b]">
                {missingItems.length === 0
                  ? "✓ เลือกครบแล้ว วางแผ่นจอบนตารางได้เลย"
                  : "เลือกอุปกรณ์ให้ครบทุกขั้นก่อน แล้วจึงวางแผ่นจอบนตาราง"}
                <span className="ml-1 text-[#94a3b8]">· ทุกขั้นต้องเลือก · กด ✕ ที่มุมแท็บเพื่อล้างแล้วเลือกใหม่</span>
              </p>

              {placeWarning && missingItems.length > 0 && (
                <div role="alert" className="mb-3 rounded-sm border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                  <div className="font-bold">กรุณาเลือกอุปกรณ์ให้ครบก่อนวางจอ</div>
                  <div className="mt-1">
                    ยังไม่ได้เลือก:{" "}
                    {missingItems.map((m, i) => (
                      <span key={m.label}>
                        {i > 0 && ", "}
                        <button
                          type="button"
                          onClick={() => setActiveStep(m.step)}
                          className="font-semibold underline underline-offset-2 hover:text-red-900"
                        >
                          {m.label}
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* แท็บขั้นตอน */}
              <div role="tablist" aria-label="ขั้นตอนเลือกอุปกรณ์" className="mb-4 flex flex-wrap gap-1">
                {designSteps.map((step, index) => {
                  const active = activeStep === step.key;
                  const skipped = isSkipped(step.key);
                  const done = !loading && !skipped && isStepDone(step.key);
                  // แผงจอแม้กดไม่ซื้อ ก็ยังต้องเลือกรุ่นไว้คำนวณ → ถ้ายังไม่เลือกให้ขึ้นเตือน
                  const flagged = !loading && placeWarning && !isStepDone(step.key);
                  return (
                    <div key={step.key} className="relative shrink-0 pr-1.5 pt-1.5">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveStep(step.key)}
                      className={`flex shrink-0 items-center gap-1.5 rounded-sm border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        active
                          ? `border-[#0b1424] bg-[#0b1424] text-white ${skipped ? "line-through decoration-white/70" : ""}`
                          : flagged
                            ? "border-red-300 bg-red-50 text-red-700 hover:border-red-400"
                          : skipped
                            ? "border-dashed border-slate-300 bg-slate-50 text-[#94a3b8] line-through"
                          : flagged
                            ? "border-red-300 bg-red-50 text-red-700 hover:border-red-400"
                            : "border-slate-200 bg-white text-[#334155] hover:border-slate-400"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black ${
                          flagged
                            ? "bg-red-500 text-white"
                            : skipped
                            ? "bg-slate-200 text-[#94a3b8]"
                            : done
                            ? "bg-[#16a34a] text-white"
                            : flagged
                              ? "bg-red-500 text-white"
                              : active
                                ? "bg-[#f59e0b] text-[#0b1424]"
                                : "bg-slate-100 text-[#64748b]"
                        }`}
                      >
                        {flagged ? "!" : skipped ? "–" : done ? "✓" : index + 1}
                      </span>
                      {step.label}
                    </button>
                    {!skipped && (isSkippable(step.key) || stepHasSelection(step.key)) && (
                      <button
                        type="button"
                        onClick={() => toggleSkipStep(step.key)}
                        aria-label={isSkippable(step.key) ? `ไม่เอา ${step.label}` : `ล้างตัวเลือก ${step.label}`}
                        title={isSkippable(step.key) ? "ไม่เอาหมวดนี้" : "ล้างที่เลือกไว้ (หมวดนี้ต้องเลือกก่อนวางจอ)"}
                        className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-full border border-red-300 bg-white text-[11px] font-black leading-none text-red-600 shadow-sm transition hover:bg-red-50"
                      >
                        ✕
                      </button>
                    )}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-3 text-sm text-[#475569]">
                {isSkipped(activeStep) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-dashed border-slate-300 bg-white px-3 py-2 text-sm text-[#64748b]">
                    <span>
                      {activeStep === "module" ? (
                        <>คุณเลือก <b>ไม่ซื้อแผงจอ</b> — ยังใช้รุ่นที่เลือกไว้คำนวณขนาดจอและจำนวนอุปกรณ์ แต่ไม่นับราคาแผงจอ</>
                      ) : (
                        <>คุณเลือก <b>ไม่เอา</b> หมวดนี้ — ไม่นับในรายการวัสดุ (เลือกสินค้าด้านล่างเพื่อเอากลับมาได้)</>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleSkipStep(activeStep)}
                      className="rounded-sm border border-slate-300 px-3 py-1 text-xs font-semibold text-[#334155] hover:border-slate-500"
                    >
                      เอากลับมา
                    </button>
                  </div>
                )}
                {activeStep === "module" && (
                  <>
                <div className="rounded-sm border border-slate-200 bg-[#ffffff] px-4 py-3 space-y-3">
                  <div className="font-semibold text-[#0f172a]">
                    แผ่นจอ LED Module
                  </div>
                  <div className="flex items-center justify-between rounded-sm bg-[#ffffff] px-3 py-2 border border-slate-200">
                    <span className="text-xs text-[#64748b]">จำนวนแผ่นจอ</span>
                    <span>
                      <span className="text-[#b45309] font-bold text-base">
                        {totalModuleCount}
                      </span>
                      <span className="text-xs text-[#64748b] ml-1">แผ่น</span>
                    </span>
                  </div>

                  {/* Pixel info */}
                  <div className="rounded-sm bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-[#64748b] space-y-1">
                    <div>
                      ความละเอียด{" "}
                      <span className="text-[#b45309] font-bold">
                        {selectedModule?.pixelWidth ?? "-"}×{selectedModule?.pixelHeight ?? "-"}
                      </span>{" "}
                      px/แผ่น
                      {selectedModule?.pixelWidth && selectedModule?.pixelHeight && (
                        <span className="text-[#94a3b8] ml-1">
                          = {modulePxPerPanel.toLocaleString()} px
                        </span>
                      )}
                    </div>
                    {totalModuleCount > 0 && selectedModule?.pixelWidth && (
                      <div>
                        pixel รวมทั้งจอ{" "}
                        <span className="text-[#b45309] font-bold">
                          {(totalModuleCount * modulePxPerPanel).toLocaleString()}
                        </span>{" "}
                        px
                        <span className="text-[#94a3b8] ml-1">
                          ({totalModuleCount} × {modulePxPerPanel.toLocaleString()})
                        </span>
                      </div>
                    )}
                    <div>
                      ขนาดแผ่น{" "}
                      <span className="text-[#334155] font-bold">
                        {selectedModuleWidthMm}×{selectedModuleHeightMm}
                      </span>{" "}
                      มม.
                    </div>
                  </div>

                  {selectedModule && (
                    <div className="text-sm text-[#334155]">
                      <span className="text-[#64748b]">รุ่น Module: </span>
                      {selectedModule.name}
                    </div>
                  )}
                  <CatalogCarousel
                    title="รุ่นของแผงจอ LED Module"
                    items={moduleItems}
                    sectionKey="module"
                    selectedId={selectedModule?.id ?? null}
                    onSelect={(item) => {
                      setSelectedModule(item as CatalogItem);
                    }}
                    scrollRefs={scrollRefs}
                    draggable
                  />
                </div>
                <div className="rounded-sm border border-slate-200 bg-[#ffffff] px-4 py-3 space-y-3">
                  <div className="font-semibold text-[#0f172a]">
                    ขนาดจอโดยประมาณ
                  </div>
                  <div className="flex items-center justify-between rounded-sm bg-[#ffffff] px-3 py-2 border border-slate-200">
                    {approximatePanelWidthM > 0 &&
                    approximatePanelHeightM > 0 ? (
                      <>
                        <span className="text-xs text-[#64748b]">
                          กว้าง × สูง
                        </span>
                        <span>
                          <span className="text-[#b45309] font-bold text-base">
                            {approximatePanelWidthM}
                          </span>
                          <span className="text-xs text-[#64748b] mx-1">×</span>
                          <span className="text-[#b45309] font-bold text-base">
                            {approximatePanelHeightM}
                          </span>
                          <span className="text-xs text-[#64748b] ml-1">
                            ม.
                          </span>
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-[#94a3b8]">
                        ยังไม่ได้วางแผ่นจอ
                      </span>
                    )}
                  </div>
                  {approximatePanelAreaSqM > 0 && (
                    <div className="text-sm text-[#334155]">
                      <span className="text-[#64748b]">พื้นที่รวม: </span>
                      {approximatePanelAreaSqM} ตร.ม.
                    </div>
                  )}
                </div>
                  </>
                )}
                {activeStep === "receiver" && (
                  <>
                <div className="rounded-sm border border-slate-200 bg-[#ffffff] px-4 py-3 space-y-3">
                  <div className="font-semibold text-[#0f172a]">การ์ด Receiver</div>

                  {/* Pixel info */}
                  <div className="rounded-sm bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-[#64748b] space-y-1">
                    <div>
                      การ์ดนี้รองรับ{" "}
                      <span className="text-[#b45309] font-bold">
                        {receiverMaxPixels.toLocaleString()}
                      </span>{" "}
                      px
                      {selectedReceiver?.maxPixels
                        ? <span className="text-[#2A8A4A] ml-1">● อ่านจากสเปคการ์ด</span>
                        : <span className="text-[#94a3b8] ml-1">(ค่าเริ่มต้น)</span>
                      }
                    </div>
                    <div>
                      แผ่นจอที่เลือก{" "}
                      <span className="text-[#b45309] font-bold">
                        {selectedModule?.pixelWidth ?? 64}×{selectedModule?.pixelHeight ?? 64}
                      </span>{" "}
                      px = {modulePxPerPanel.toLocaleString()} px/แผ่น
                      <span className="ml-2 text-[#94a3b8] font-medium">
                        → สูงสุด {maxPanelsPerReceiver} แผ่น/การ์ด
                      </span>
                    </div>
                  </div>

                  {/* Mode selector */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        {
                          key: "general",
                          label: "ทั่วไป",
                          sub: "เวที กลางแจ้ง",
                          note: "● ใช้งานได้ดี",
                          color: "cyan",
                          panels: Math.max(1, Math.floor(maxPanelsPerReceiver * 0.85)),
                        },
                        {
                          key: "camera",
                          label: "ถ่ายกล้อง",
                          sub: "Event ถ่ายทำ",
                          note: "📷 คมชัด",
                          color: "purple",
                          panels: Math.max(1, Math.floor(maxPanelsPerReceiver * 0.65)),
                        },
                        {
                          key: "broadcast",
                          label: "Broadcast",
                          sub: "Studio คุณภาพสูง",
                          note: "★ สูงสุด",
                          color: "gold",
                          panels: Math.max(1, Math.floor(maxPanelsPerReceiver * 0.40)),
                        },
                      ] as const
                    ).map((m) => {
                      const isSelected = receiverMode === m.key;
                      const borderColor =
                        m.color === "cyan"
                          ? isSelected ? "border-[#0b1424] bg-slate-100" : "border-slate-200 bg-[#f8fafc] hover:border-slate-300"
                          : m.color === "purple"
                          ? isSelected ? "border-[#9B6DFF] bg-[rgba(155,109,255,0.08)]" : "border-slate-200 bg-[#f8fafc] hover:border-[rgba(155,109,255,0.3)]"
                          : isSelected ? "border-[#f59e0b] bg-amber-50" : "border-slate-200 bg-[#f8fafc] hover:border-amber-300";
                      const labelColor =
                        m.color === "cyan" ? "text-[#b45309]" : m.color === "purple" ? "text-[#9B6DFF]" : "text-[#b45309]";
                      const checkColor =
                        m.color === "cyan" ? "text-[#b45309]" : m.color === "purple" ? "text-[#9B6DFF]" : "text-[#b45309]";
                      return (
                        <button
                          key={m.key}
                          onClick={() => setReceiverMode(m.key)}
                          className={`relative flex flex-col items-start rounded-sm border px-2 py-2 text-left transition-all ${borderColor}`}
                        >
                          {isSelected && (
                            <span className={`absolute right-1.5 top-1.5 text-[9px] ${checkColor}`}>✓</span>
                          )}
                          <span className={`text-[11px] font-bold ${labelColor}`}>{m.label}</span>
                          <span className="text-[9px] text-[#64748b] mt-0.5">{m.sub}</span>
                          <span className={`text-[9px] mt-1 font-medium ${labelColor} opacity-70`}>{m.note}</span>
                          <span className="text-[9px] text-[#94a3b8] mt-1">{m.panels} แผ่น/การ์ด</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Result */}
                  <div className="flex items-center justify-between rounded-sm bg-[#ffffff] px-3 py-2 border border-slate-200">
                    <span className="text-xs text-[#64748b]">ต้องการ Receiver</span>
                    <span>
                      <span className="text-[#b45309] font-bold text-base">{estimatedReceiverCount}</span>
                      <span className="text-xs text-[#64748b] ml-1">ตัว</span>
                    </span>
                  </div>

                  {selectedReceiver && (
                    <div className="text-sm text-[#334155]">
                      <span className="text-[#64748b]">รุ่น Receiver: </span>
                      {selectedReceiver.name}
                    </div>
                  )}
                  <CatalogCarousel
                    title="รุ่นของการ์ด Receiver"
                    items={receiverItems}
                    sectionKey="receiver"
                    selectedId={selectedReceiver?.id ?? null}
                    onSelect={(item) =>
                      setSelectedReceiver(item as CatalogItem)
                    }
                    scrollRefs={scrollRefs}
                  />
                </div>
                  </>
                )}
                {activeStep === "switching" && (
                  <>
                <div className="rounded-sm border border-slate-200 bg-[#ffffff] px-4 py-3 space-y-3">
                  <div className="font-semibold text-[#0f172a]">
                    จำนวน Switching
                  </div>

                  {/* Mode selector */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setSwitchingMode("safe")}
                      className={`relative flex flex-col items-start rounded-sm border px-3 py-2 text-left transition-all ${
                        switchingMode === "safe"
                          ? "border-[#0b1424] bg-slate-100"
                          : "border-slate-200 bg-[#f8fafc] hover:border-slate-300"
                      }`}
                    >
                      {switchingMode === "safe" && (
                        <span className="absolute right-2 top-2 text-[#b45309] text-[10px]">
                          ✓
                        </span>
                      )}
                      <span className="text-[13px] font-bold text-[#b45309]">
                        มาตรฐาน
                      </span>
                      <span className="text-[12px] text-[#334155] mt-0.5">
                        4 แผ่น 
                        {/* 4 แผ่น + 1 Receiver */}
                      </span>
                      <span className="text-[11px] text-[#2A8A4A] mt-1 font-medium">
                        ● ปลอดภัย แนะนำ
                      </span>
                    </button>

                    <button
                      onClick={() => setSwitchingMode("max")}
                      className={`relative flex flex-col items-start rounded-sm border px-3 py-2 text-left transition-all ${
                        switchingMode === "max"
                          ? "border-[#f59e0b] bg-amber-50"
                          : "border-slate-200 bg-[#f8fafc] hover:border-amber-300"
                      }`}
                    >
                      {switchingMode === "max" && (
                        <span className="absolute right-2 top-2 text-[#b45309] text-[10px]">
                          ✓
                        </span>
                      )}
                      <span className="text-[13px] font-bold text-[#b45309]">
                        สูงสุด
                      </span>
                      <span className="text-[12px] text-[#334155] mt-0.5">
                        5 แผ่น 
                        {/* 5 แผ่น + 1 Receiver */}
                      </span>
                      <span className="text-[11px] text-[#8A6A2A] mt-1 font-medium">
                        ⚡ ประหยัด ไม่เกินขีดจำกัด
                      </span>
                    </button>
                  </div>

                  {/* Result */}
                  <div className="flex items-center justify-between rounded-sm bg-[#ffffff] px-3 py-2 border border-slate-200">
                    <span className="text-xs text-[#64748b]">
                      ต้องการ Switching
                    </span>
                    <span>
                      <span className="text-[#b45309] font-bold text-base">
                        {estimatedSwitchingCount}
                      </span>
                      <span className="text-xs text-[#64748b] ml-1">ตัว</span>
                    </span>
                  </div>

                  {selectedSwitching && (
                    <div className="text-sm text-[#334155]">
                      <span className="text-[#64748b]">รุ่น Switching: </span>
                      {selectedSwitching.name}
                    </div>
                  )}
                  <CatalogCarousel
                    title="รุ่นของ Switching"
                    items={switchingItems}
                    sectionKey="switching"
                    selectedId={selectedSwitching?.id ?? null}
                    onSelect={(item) =>
                      setSelectedSwitching(item as CatalogItem)
                    }
                    scrollRefs={scrollRefs}
                  />
                </div>
                  </>
                )}
                {activeStep === "control" && (
                  <>
                <div className="rounded-sm border border-slate-200 bg-[#ffffff] px-4 py-3 space-y-3">
                  <div className="font-semibold text-[#0f172a]">
                    Processor / Sender
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col items-center rounded-sm bg-[#ffffff] px-3 py-2 border border-slate-200">
                      <span className="text-[10px] text-[#64748b]">
                        Processor
                      </span>
                      <span>
                        <span className="text-[#b45309] font-bold text-base">
                          {estimatedProcessorCount}
                        </span>
                        <span className="text-xs text-[#64748b] ml-1">ตัว</span>
                      </span>
                    </div>
                    <div className="flex flex-col items-center rounded-sm bg-[#ffffff] px-3 py-2 border border-slate-200">
                      <span className="text-[10px] text-[#64748b]">Sender</span>
                      <span>
                        <span className="text-[#b45309] font-bold text-base">
                          {estimatedSenderCount}
                        </span>
                        <span className="text-xs text-[#64748b] ml-1">ตัว</span>
                      </span>
                    </div>
                  </div>
                  {selectedProcessor && (
                    <div className="text-sm text-[#334155]">
                      <span className="text-[#64748b]">รุ่น Processor: </span>
                      {selectedProcessor.name}
                    </div>
                  )}
                  {selectedSender && processorNeedsSender && (
                    <div className="text-sm text-[#334155]">
                      <span className="text-[#64748b]">รุ่น Sender: </span>
                      {selectedSender.name}
                    </div>
                  )}
                  <CatalogCarousel
                    title="1. เลือกรุ่น Processor"
                    items={processorItems}
                    sectionKey="processor"
                    selectedId={selectedProcessor?.id ?? null}
                    onSelect={(item) =>
                      setSelectedProcessor(item as CatalogItem)
                    }
                    scrollRefs={scrollRefs}
                  />

                  {!selectedProcessor && senderItems.length > 0 && (
                    <div className="rounded-sm border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-[#64748b]">
                      เลือก Processor ก่อน แล้วระบบจะบอกว่าต้องใช้การ์ด Sender เพิ่มหรือไม่
                    </div>
                  )}
                  {selectedProcessor && !processorNeedsSender && (
                    <div className="rounded-sm border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                      ✓ รุ่นนี้เป็น All in One มีการ์ดส่งในตัวแล้ว ไม่ต้องเลือกการ์ด Sender เพิ่ม
                    </div>
                  )}
                  {selectedProcessor && processorNeedsSender && (
                    <>
                  <CatalogCarousel
                    title="2. เลือกการ์ด Sender (รุ่นนี้ต้องใช้เพิ่ม)"
                    items={senderItems}
                    sectionKey="sender"
                    selectedId={selectedSender?.id ?? null}
                    onSelect={(item) => setSelectedSender(item as CatalogItem)}
                    scrollRefs={scrollRefs}
                  />
                    </>
                  )}
                </div>
                  </>
                )}
                {activeStep === "frame" && (
                  <>
                <div className="rounded-sm border border-slate-200 bg-[#ffffff] px-4 py-3 space-y-3">
                  <div className="font-semibold text-[#0f172a]">จำนวนเหล็ก</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col items-center rounded-sm bg-[#ffffff] px-3 py-2 border border-slate-200">
                      <span className="text-[10px] text-[#64748b]">
                        แกน X (คาน)
                      </span>
                      <span>
                        <span className="text-[#b45309] font-bold text-base">
                          {steelXLinearMeters.toLocaleString()}
                        </span>
                        <span className="text-xs text-[#64748b] ml-1">ม.</span>
                      </span>
                    </div>
                    <div className="flex flex-col items-center rounded-sm bg-[#ffffff] px-3 py-2 border border-slate-200">
                      <span className="text-[10px] text-[#64748b]">
                        แกน Y (ราง)
                      </span>
                      <span>
                        <span className="text-[#b45309] font-bold text-base">
                          {steelYLinearMeters.toLocaleString()}
                        </span>
                        <span className="text-xs text-[#64748b] ml-1">ม.</span>
                      </span>
                    </div>
                  </div>
                  {estimatedSteelLinearMeters > 0 && (
                    <div className="text-sm text-[#334155]">
                      <span className="text-[#64748b]">รุ่นเหล็ก: </span>
                      {selectedSteel.name}
                      <span className="text-[#64748b]"> • รวม </span>
                      {estimatedSteelLinearMeters.toLocaleString()} ม.
                    </div>
                  )}
                  <CatalogCarousel
                    title="ขนาดของเหล็ก"
                    items={steelOptions}
                    sectionKey="steel"
                    selectedId={steelChosen ? selectedSteel.id : null}
                    onSelect={(item) => {
                      setSelectedSteel(item as SteelItem);
                      setSteelChosen(true);
                    }}
                    scrollRefs={scrollRefs}
                  />
                </div>
                <div className="rounded-sm border border-slate-200 bg-[#ffffff] px-4 py-3 space-y-3">
                  <div className="font-semibold text-[#0f172a]">
                    แม่เหล็กยึดจอ
                  </div>
                  <div className="flex items-center justify-between rounded-sm bg-[#ffffff] px-3 py-2 border border-slate-200">
                    <span className="text-xs text-[#64748b]">
                      จำนวนแม่เหล็ก
                    </span>
                    <span>
                      <span className="text-[#b45309] font-bold text-base">
                        {estimatedMagnetCount > 0
                          ? estimatedMagnetCount.toLocaleString()
                          : "0"}
                      </span>
                      <span className="text-xs text-[#64748b] ml-1">ตัว</span>
                    </span>
                  </div>
                  {selectedMagnet && estimatedMagnetCount > 0 && (
                    <div className="text-sm text-[#334155]">
                      <span className="text-[#64748b]">รุ่น: </span>
                      {selectedMagnet.brand} • {selectedMagnet.name}
                    </div>
                  )}
                  <div className="text-xs text-[#94a3b8]">
                    1 แผ่นจอใช้ 4 ตัว
                  </div>
                  <CatalogCarousel
                    title="รุ่นของแม่เหล็กยึดจอ"
                    items={magnetItems}
                    sectionKey="magnet"
                    selectedId={selectedMagnet?.id ?? null}
                    onSelect={(item) => setSelectedMagnet(item as CatalogItem)}
                    scrollRefs={scrollRefs}
                  />
                </div>
                  </>
                )}
              </div>

              {/* ปุ่มก่อนหน้า / ถัดไป */}
              <div className="mt-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={activeStepIndex === 0}
                  onClick={() => setActiveStep(designSteps[Math.max(0, activeStepIndex - 1)].key)}
                  className="rounded-sm border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ← ก่อนหน้า
                </button>
                {activeStepIndex < designSteps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setActiveStep(designSteps[activeStepIndex + 1].key)}
                    className="rounded-sm bg-[#f59e0b] px-4 py-2 text-sm font-bold text-[#0b1424] hover:bg-[#d97706]"
                  >
                    ถัดไป: {designSteps[activeStepIndex + 1].label} →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => document.getElementById("design-summary")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                    className="rounded-sm bg-[#f59e0b] px-4 py-2 text-sm font-bold text-[#0b1424] hover:bg-[#d97706]"
                  >
                    ดูสรุปรายการวัสดุ ↓
                  </button>
                )}
              </div>
            </section>
          </aside>
        </div>

        <section id="design-summary" className="scroll-mt-36 rounded-sm border border-slate-200 bg-[#f8fafc] p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black text-[#0f172a]">
                รายการวัสดุทั้งหมด
              </h2>
              <p className="text-sm text-[#64748b]">
                คำนวณจากรายการที่เลือกและจำนวนแผ่นที่วางบนตารางในตอนนี้
              </p>
              {isSkipped("control") && (
                <p className="mt-1 text-xs text-[#94a3b8]">
                  ไม่รวม (เลือกไม่เอา):{" "}
                  {designSteps.filter((st) => isSkipped(st.key)).map((st) => st.label).join(", ")}
                </p>
              )}
            </div>
            <div className="rounded-sm border border-amber-300 bg-[#ffffff] px-5 py-3 text-right">
              <div className="text-xs uppercase tracking-[0.24em] text-[#b45309]">
                รวมราคาทั้งหมด
              </div>
              <div className="text-2xl font-black text-[#0f172a]">
                {formatBaht(grandTotal)}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="rounded-sm border border-dashed border-slate-200 px-4 py-10 text-center text-[#94a3b8]">
              กำลังโหลดข้อมูลสินค้า...
            </div>
          ) : summaryRows.length === 0 ? (
            <div className="rounded-sm border border-dashed border-slate-200 px-4 py-10 text-center text-[#94a3b8]">
              ยังไม่มีรายการที่เลือก
              ลองเลือกรุ่นจอทางขวาแล้วคลิกวางในตารางก่อนครับ
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full border-collapse overflow-hidden rounded-sm border border-slate-200">
                <thead className="bg-[#ffffff] text-sm font-semibold text-[#475569]">
                  <tr>
                    <th className="border-b border-slate-200 px-4 py-3 text-left">
                      รายการ
                    </th>
                    <th className="border-b border-slate-200 px-4 py-3 text-center">
                      จำนวน
                    </th>
                    <th className="border-b border-slate-200 px-4 py-3 text-right">
                      ราคาต่อชิ้น
                    </th>
                    <th className="border-b border-slate-200 px-4 py-3 text-right">
                      รวมทั้งหมด
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {summaryRows.map((row) => (
                    <tr
                      key={row.key}
                      className="text-sm text-[#475569] odd:bg-[#f8fafc] even:bg-[#ffffff]"
                    >
                      <td className="border-b border-slate-200 px-4 py-3 text-[#0f172a]">
                        {row.label}
                      </td>
                      <td className="border-b border-slate-200 px-4 py-3 text-center text-[#b45309] font-bold">
                        {row.label.includes("เหล็กแกน")
                          ? `${row.quantity.toLocaleString()} ม.`
                          : row.quantity}
                      </td>
                      <td className="border-b border-slate-200 px-4 py-3 text-right">
                        {formatBaht(row.unitPrice)}
                      </td>
                      <td className="border-b border-slate-200 px-4 py-3 text-right font-semibold text-[#b45309]">
                        {formatBaht(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#ffffff] text-sm font-bold border-t border-amber-300">
                    <td className="px-4 py-4 text-[#0f172a]" colSpan={3}>
                      รวมราคาทั้งหมด
                    </td>
                    <td className="px-4 py-4 text-right text-[#b45309] text-lg">
                      {formatBaht(grandTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {!loading && cartableRows.length > 0 && (
            <div className="mt-4 rounded-sm border border-slate-200 bg-white p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm text-[#475569]">
                  <div className="font-semibold text-[#0f172a]">สั่งอุปกรณ์ทั้งชุดในครั้งเดียว</div>
                  <div>
                    ใส่สินค้า {cartableRows.length} รายการตามจำนวนในตารางลงตะกร้า แล้วไปตรวจ/แก้จำนวนต่อที่หน้าตะกร้าได้
                  </div>
                  {nonCartableRows.length > 0 && (
                    <div className="mt-1 text-xs text-[#94a3b8]">
                      เหล็กโครงไม่มีขายหน้าเว็บ — สอบถามราคาเพิ่มได้ที่ 087-368-3548
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleAddAllToCart}
                  disabled={bulkAdding}
                  className="shrink-0 rounded-md bg-[#0b1424] px-5 py-3 text-sm font-bold text-white hover:bg-[#1e293b] disabled:cursor-wait disabled:opacity-60"
                >
                  {bulkAdding ? "กำลังใส่ตะกร้า..." : "ใส่ตะกร้าทั้งชุด"}
                </button>
              </div>

              {bulkResult && (
                <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 text-sm">
                  {bulkResult.added.length > 0 && (
                    <div>
                      <div className="font-semibold text-emerald-700">
                        ✓ ใส่ตะกร้าแล้ว {bulkResult.added.length} รายการ
                      </div>
                      <ul className="mt-1 list-disc pl-5 text-[#475569]">
                        {bulkResult.added.map((a) => (
                          <li key={a.label}>
                            {a.label} × {a.quantity}
                            {a.option ? ` (${a.option})` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {bulkResult.failed.length > 0 && (
                    <div>
                      <div className="font-semibold text-red-600">
                        ใส่ไม่ได้ {bulkResult.failed.length} รายการ
                      </div>
                      <ul className="mt-1 list-disc pl-5 text-[#475569]">
                        {bulkResult.failed.map((f) => (
                          <li key={f.label}>
                            {f.label} — {f.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {bulkResult.added.length > 0 && (
                    <Link
                      href="/shoppingcart"
                      className="inline-block rounded-md bg-amber-500 px-5 py-2.5 font-bold text-[#0f172a] hover:bg-amber-400"
                    >
                      ไปที่ตะกร้า →
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
