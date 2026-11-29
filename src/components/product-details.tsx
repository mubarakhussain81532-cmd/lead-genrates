"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import DownloadSampleDialog from "@/components/download-sample-dialog";
import { apiClient } from "@/lib/axios";
import type { PublicProduct } from "@/types/api";

function formatPrice(pricePaise: number): string {
  return `₹${(pricePaise / 100).toLocaleString("en-IN")}`;
}

export default function ProductDetails({ productId }: { productId: string }) {
  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiClient
      .get<{ item: PublicProduct }>(`/products/${encodeURIComponent(productId)}`, {
        signal: controller.signal,
      })
      .then(({ data }) => {
        setProduct(data.item);
        setError("");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError("This database product is unavailable right now.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [productId]);

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-5 py-16 sm:px-8">
        <p role="status" className="text-sm text-slate-500">
          Loading product details…
        </p>
      </main>
    );
  }

  if (!product || error) {
    return (
      <main className="mx-auto max-w-5xl px-5 py-16 sm:px-8">
        <p role="alert" className="rounded-xl bg-rose-50 p-5 text-sm text-rose-800">
          {error || "This database product is unavailable right now."}
        </p>
      </main>
    );
  }

  return (
    <main className="bg-white py-12 sm:py-16 lg:py-20">
      <article className="mx-auto max-w-5xl px-5 sm:px-8 lg:px-10">
        <div className="grid gap-8 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:items-start">
          <div className="relative min-h-56 overflow-hidden rounded-2xl bg-[#eef7f4]">
            <Image
              src={product.image}
              alt=""
              fill
              unoptimized
              sizes="(max-width: 768px) 100vw, 40vw"
              className="object-cover"
            />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#087f75]">
              {product.category}
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              {product.name}
            </h1>
            <p className="mt-4 text-base leading-7 text-slate-600">
              {product.description}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {product.originalPricePaise !== null && (
                <span className="text-sm text-slate-400 line-through">
                  Original price: {formatPrice(product.originalPricePaise)}
                </span>
              )}
              {product.pricePaise !== null ? (
                <span className="text-2xl font-bold text-slate-950">
                  {formatPrice(product.pricePaise)}
                </span>
              ) : (
                <span className="text-sm text-slate-500">Price not set</span>
              )}
              {product.discountPercent !== null && (
                <span className="rounded-full bg-rose-100 px-3 py-1 text-[10px] font-bold text-rose-700">
                  {product.discountPercent}% OFF
                </span>
              )}
            </div>
            <section className="mt-7 rounded-2xl border border-slate-200 bg-[#f7faf9] p-5">
              <h2 className="text-sm font-semibold text-slate-900">
                Available files
              </h2>
              {product.files.length ? (
                <ul className="mt-3 space-y-2">
                  {product.files.map((file) => (
                    <li
                      key={file.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600"
                    >
                      <span className="break-all">{file.name}</span>
                      <span>
                        {file.format}
                        {file.size !== undefined
                          ? ` · ${(file.size / (1024 * 1024)).toFixed(1)} MB`
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No downloadable files are currently attached.
                </p>
              )}
            </section>
          </div>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {product.pricePaise !== null && product.downloadAvailable ? (
            <Link
              href={`/products/${encodeURIComponent(product.id)}/payment`}
              className="inline-flex items-center justify-center rounded-full bg-[#087f75] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#05645d]"
            >
              Purchase Now - {formatPrice(product.pricePaise)}
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center justify-center rounded-full bg-slate-300 px-5 py-3 text-sm font-semibold text-white"
            >
              {product.pricePaise === null
                ? "Purchase Now - Price not set"
                : "Purchase Now - Files unavailable"}
            </button>
          )}
          <DownloadSampleDialog product={product} />
          <a
            href="#details"
            className="inline-flex items-center justify-center rounded-full border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Read More Details
          </a>
        </div>
        <section id="details" className="mt-8 rounded-2xl border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-950">
            Product details
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
            {product.description}
          </p>
        </section>
      </article>
    </main>
  );
}
