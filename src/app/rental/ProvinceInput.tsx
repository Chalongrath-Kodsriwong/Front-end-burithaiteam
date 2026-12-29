"use client";

import { KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { provinceList } from "@/data/provinces";

/** ชื่อที่คนพิมพ์กันบ่อยแต่ไม่ตรงกับชื่อเต็ม */
const ALIASES: Record<string, string> = {
  "กทม": "กรุงเทพมหานคร",
  "กทม.": "กรุงเทพมหานคร",
  "กรุงเทพฯ": "กรุงเทพมหานคร",
  "โคราช": "นครราชสีมา",
  "อยุธยา": "พระนครศรีอยุธยา",
  "แปดริ้ว": "ฉะเชิงเทรา",
};

const search = (query: string) => {
  const q = query.trim();
  if (!q) return provinceList;
  const starts = provinceList.filter((p) => p.startsWith(q));
  const contains = provinceList.filter((p) => !p.startsWith(q) && p.includes(q));
  const alias = ALIASES[q];
  return [...new Set([...(alias ? [alias] : []), ...starts, ...contains])];
};

type Props = { id: string; className: string; value: string; onChange: (value: string) => void };

/** ช่องจังหวัด: กดเลือกจากรายการ หรือพิมพ์เพื่อค้นหาก็ได้ */
export default function ProvinceInput({ id, className, value, onChange }: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // เปิดมาเห็นครบทุกจังหวัดเสมอ กรองเฉพาะตอนกำลังพิมพ์
  const options = typed ? search(value) : provinceList;

  useEffect(() => {
    // เลื่อนเฉพาะในรายการ ไม่ใช้ scrollIntoView เพราะจะพาทั้งหน้าเลื่อนไปด้วย
    const list = listRef.current;
    const item = list?.children[active] as HTMLElement | undefined;
    if (!open || !list || !item) return;
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
    }
  }, [open, active]);

  const show = () => {
    if (open) return;
    setTyped(false);
    setActive(provinceList.indexOf(value));
    setOpen(true);
  };
  const pick = (province: string) => {
    onChange(province);
    setOpen(false);
  };
  const close = () => {
    setOpen(false);
    const full = ALIASES[value.trim()];
    if (full) onChange(full);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return show();
      if (!options.length) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i < 0 && step < 0 ? options.length - 1 : (i + step + options.length) % options.length));
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      if (options[active]) pick(options[active]);
      else close();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        className={`${className} pr-12`}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        required
        maxLength={80}
        autoComplete="off"
        placeholder="เลือกหรือพิมพ์ชื่อจังหวัด"
        value={value}
        onFocus={(e) => {
          e.target.select(); // พิมพ์ทับจังหวัดเดิมได้เลย
          show();
        }}
        onClick={show}
        onBlur={close}
        onKeyDown={onKeyDown}
        onChange={(e) => {
          onChange(e.target.value);
          setTyped(true);
          setActive(e.target.value.trim() ? 0 : -1);
          setOpen(true);
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="เปิดรายชื่อจังหวัด"
        className="absolute bottom-0 right-0 flex h-12 w-11 items-center justify-center text-slate-500"
        // กันช่องเสียโฟกัสก่อนที่คลิกจะทำงาน
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (open) return setOpen(false);
          inputRef.current?.focus();
          show();
        }}
      >
        <ChevronDown className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && options.length > 0 && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="จังหวัด"
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto overscroll-contain rounded-lg border border-slate-300 bg-white py-1 shadow-lg"
        >
          {options.map((p, i) => (
            <li
              key={p}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={p === value}
              onClick={() => pick(p)}
              className={`flex min-h-11 cursor-pointer items-center px-3.5 text-base text-slate-900 hover:bg-slate-100 ${i === active ? "bg-slate-100" : ""} ${p === value ? "font-semibold" : ""}`}
            >
              {p}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
