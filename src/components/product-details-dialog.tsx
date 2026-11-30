"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PublicProduct } from "@/types/api";

export default function ProductDetailsDialog({
  product,
}: {
  product: PublicProduct;
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const listSection = (title: string, items: string[]) =>
    items.length > 0 ? (
      <section>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <ul className="mt-3 space-y-2">
          {items.map((item) => (
            <li key={item} className="flex gap-2 text-sm leading-6 text-slate-600">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#087f75]" />
              {item}
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-[#087f75]"
      >
        Read More Details
      </button>
      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-950/60"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-100 bg-white px-5 py-4 sm:px-7">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#087f75]">
              {product.category}
            </p>
            <h2 className="mt-2 text-xl font-semibold text-slate-950">{product.name}</h2>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close details" className="grid size-9 place-items-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50">
            <X size={17} />
          </button>
        </div>
        <div className="space-y-6 p-5 sm:p-7">
          <section>
            <h3 className="text-sm font-semibold text-slate-900">Database overview</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">
              {product.overview || product.description}
            </p>
          </section>
          <div className="grid gap-3 sm:grid-cols-2">
            {product.totalRecords !== null && (
              <div className="rounded-xl bg-[#f1f7f5] p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total records</p>
                <p className="mt-2 text-2xl font-semibold text-slate-950">{product.totalRecords.toLocaleString()}</p>
              </div>
            )}
            {product.dataCoverage && (
              <div className="rounded-xl bg-[#f1f7f5] p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Data coverage</p>
                <p className="mt-2 text-sm leading-6 text-slate-700">{product.dataCoverage}</p>
              </div>
            )}
          </div>
          {listSection("Available fields", product.availableFields)}
          {listSection("Benefits", product.benefits)}
          {listSection("Use cases", product.useCases)}
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
            {product.pricePaise !== null && product.downloadAvailable && (
              <Link href={`/products/${encodeURIComponent(product.id)}/payment`} className="inline-flex items-center justify-center rounded-full bg-[#087f75] px-5 py-3 text-sm font-semibold text-white">
                Purchase Now - ₹{(product.pricePaise / 100).toLocaleString("en-IN")}
              </Link>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
