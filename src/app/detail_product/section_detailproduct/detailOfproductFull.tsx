"use client";
import "flowbite";
import React from "react";

type ProductSpecTable = {
  firstColumnHeader?: string;
  columnHeaders?: string[];
  rows?: { label?: string; values?: string[] }[];
};

const hasMeaningfulSpecTable = (table?: ProductSpecTable) => {
  if (!table) return false;
  const headers = Array.isArray(table.columnHeaders) ? table.columnHeaders : [];
  const rows = Array.isArray(table.rows) ? table.rows : [];
  if (headers.length === 0 || rows.length === 0) return false;
  const hasHeaderValue = headers.some((h) => `${h ?? ""}`.trim().length > 0);
  const hasRowValue = rows.some((row) => {
    const label = `${row?.label ?? ""}`.trim();
    const values = Array.isArray(row?.values) ? row.values : [];
    return label.length > 0 || values.some((v) => `${v ?? ""}`.trim().length > 0);
  });
  return hasHeaderValue && hasRowValue;
};

export default function DetailOfProductFull({ product }: any) {
  const description = product.description ?? "ไม่มีรายละเอียดสินค้า";
  const specTable = product?.spec_table as ProductSpecTable | undefined;
  const hasSpecTable = hasMeaningfulSpecTable(specTable);
  const pdfAsset = Array.isArray(product?.images)
    ? product.images.find((img: any) => img?.type === "pdf" && img?.url)
    : null;

  const handleDownloadPdf = async () => {
    if (!pdfAsset?.url) return;
    const fileName = `${product?.name || "product"}-document.pdf`;
    try {
      const response = await fetch(pdfAsset.url);
      if (!response.ok) throw new Error("Download failed");
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      const directLink = document.createElement("a");
      directLink.href = pdfAsset.url;
      directLink.target = "_blank";
      directLink.rel = "noopener noreferrer";
      directLink.download = fileName;
      document.body.appendChild(directLink);
      directLink.click();
      directLink.remove();
    }
  };

  return (
    <div>

      {/* Section header */}
      <div className="flex items-center gap-3 mb-4">
        <h3 className="text-2xl font-bold tracking-tight text-slate-900">
          รายละเอียดสินค้า
        </h3>
      </div>

      {/* Description */}
      <p className="max-w-3xl whitespace-pre-line text-[15px] text-slate-700 leading-relaxed mb-8 break-words">
        {description}
      </p>

      {/* Spec table */}
      {hasSpecTable && (
        <div className="mb-6 max-w-4xl overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200">
                <th className="border-r border-slate-200 px-4 py-3 text-left text-sm font-semibold text-slate-900">
                  {specTable?.firstColumnHeader || "Model"}
                </th>
                {specTable?.columnHeaders?.map((header, index) => (
                  <th
                    key={`spec-header-${index}`}
                    className="border-r last:border-r-0 border-slate-200 px-4 py-3 text-left text-sm font-semibold text-slate-900"
                  >
                    {header || "-"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {specTable?.rows?.map((row, rowIndex) => (
                <tr
                  key={`spec-row-${rowIndex}`}
                  className={`border-b border-slate-200 last:border-b-0 transition-colors ${
                    rowIndex % 2 === 0 ? "bg-white" : "bg-white"
                  }`}
                >
                  <td className="border-r border-slate-200 px-4 py-3 text-left text-slate-600 font-medium text-sm w-[38%] bg-slate-50">
                    {row.label || "-"}
                  </td>
                  {specTable.columnHeaders?.map((_, columnIndex) => (
                    <td
                      key={`spec-row-${rowIndex}-value-${columnIndex}`}
                      className="border-r last:border-r-0 border-slate-200 px-4 py-3 text-left text-slate-900 text-sm"
                    >
                      {row.values?.[columnIndex] || "-"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* PDF download */}
      {pdfAsset?.url && (
        <button
          type="button"
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-2 btn-gold text-sm"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          ดาวน์โหลดไฟล์ PDF
        </button>
      )}
    </div>
  );
}
