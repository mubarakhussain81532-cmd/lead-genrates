"use client";

import { ArrowDownToLine, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/axios";
import type { PublicProduct } from "@/types/api";

type DemoPurchase = {
  transactionId: string;
  productId: string;
  amountPaise: number;
  currency: "INR";
  mode: "DEMO";
  status: "pending" | "succeeded" | "failed";
};

function getErrorMessage(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "response" in error &&
    typeof error.response === "object" &&
    error.response !== null &&
    "data" in error.response &&
    typeof error.response.data === "object" &&
    error.response.data !== null &&
    "error" in error.response.data &&
    typeof error.response.data.error === "string"
  ) {
    return error.response.data.error;
  }
  return "The demo payment could not be completed. Please try again.";
}

function formatPrice(pricePaise: number): string {
  return `₹${(pricePaise / 100).toLocaleString("en-IN")}`;
}

export default function ProductDemoPayment({
  productId,
}: {
  productId: string;
}) {
  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [purchase, setPurchase] = useState<DemoPurchase | null>(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(true);
  const [paying, setPaying] = useState(false);

  const startPurchase = useCallback(async () => {
    setStarting(true);
    setError("");
    try {
      const { data } = await apiClient.post<DemoPurchase>("/demo-payments", {
        productId,
      });
      setPurchase(data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setStarting(false);
    }
  }, [productId]);

  useEffect(() => {
    const controller = new AbortController();
    async function initialize() {
      try {
        const { data } = await apiClient.get<{ item: PublicProduct }>(
          `/products/${encodeURIComponent(productId)}`,
          { signal: controller.signal },
        );
        if (controller.signal.aborted) {
          return;
        }
        setProduct(data.item);
        await startPurchase();
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(requestError));
          setStarting(false);
        }
      }
    }
    void initialize();
    return () => controller.abort();
  }, [productId, startPurchase]);

  async function completePayment(simulationResult: "success" | "failure") {
    if (!purchase || !product || paying) {
      return;
    }
    setPaying(true);
    setError("");
    try {
      const { data } = await apiClient.post<DemoPurchase>(
        `/demo-payments/${encodeURIComponent(purchase.transactionId)}/complete`,
        { simulationResult },
      );
      if (data.productId !== product.id) {
        throw new Error("The demo payment does not match this product.");
      }
      setPurchase(data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setPaying(false);
    }
  }

  const downloads =
    purchase?.status === "succeeded" && product
      ? product.files.map((file) => ({
          ...file,
          href: `/api/products/${encodeURIComponent(product.id)}/files/${encodeURIComponent(file.id)}/download`,
        }))
      : [];

  return (
    <section className="mx-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-800">
        DEMO PAYMENT
      </p>
      {product ? (
        <>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-950">
            {product.name}
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            {product.description}
          </p>
          <div className="mt-5 flex items-center justify-between border-y border-slate-100 py-4">
            <span className="text-sm text-slate-600">Demo price</span>
            <span className="text-2xl font-bold text-slate-950">
              {product.pricePaise === null
                ? "Unavailable"
                : formatPrice(product.pricePaise)}
            </span>
          </div>
        </>
      ) : (
        <p role="status" className="mt-4 text-sm text-slate-500">
          Loading product…
        </p>
      )}
      <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">
        DEMO PAYMENT ONLY. No real payment or financial transaction will occur.
        Choose a successful or failed result to test the flow.
      </p>
      {purchase && (
        <p className="mt-4 break-all text-[11px] text-slate-500">
          Demo transaction ID: {purchase.transactionId}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">
          {error}
        </p>
      )}
      {downloads.length > 0 ? (
        <div className="mt-5 grid gap-2">
          {downloads.map((file) => (
            <a
              key={file.id}
              href={file.href}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#087f75] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#05645d]"
            >
              Download {file.name} <ArrowDownToLine size={16} />
            </a>
          ))}
        </div>
      ) : purchase?.status === "failed" ? (
        <button
          type="button"
          onClick={() => void startPurchase()}
          disabled={starting}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {starting ? (
            <>
              Starting new demo <LoaderCircle size={15} className="animate-spin" />
            </>
          ) : (
            "Try Another Demo Payment"
          )}
        </button>
      ) : (
        <div className="mt-5 grid gap-3">
          <button
            type="button"
            onClick={() => void completePayment("success")}
            disabled={starting || paying || !purchase}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#087f75] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#05645d] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {starting || paying ? (
              <>
                Processing demo <LoaderCircle size={15} className="animate-spin" />
              </>
            ) : product?.pricePaise !== null && product?.pricePaise !== undefined ? (
              `Pay Now - ${formatPrice(product.pricePaise)}`
            ) : (
              "Pay Now"
            )}
          </button>
          <button
            type="button"
            onClick={() => void completePayment("failure")}
            disabled={starting || paying || !purchase}
            className="inline-flex w-full items-center justify-center rounded-full border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Simulate Failed Payment
          </button>
        </div>
      )}
      {purchase?.status === "failed" && (
        <p role="status" className="mt-4 text-xs text-rose-700">
          Demo payment failed. No download access was granted.
        </p>
      )}
      {downloads.length > 0 && (
        <p role="status" className="mt-4 text-xs text-emerald-700">
          Successful demo purchase recorded. Downloads are available for this
          product in this browser session.
        </p>
      )}
      <Link
        href={`/products/${encodeURIComponent(productId)}`}
        className="mt-5 inline-block text-xs font-semibold text-[#087f75] underline underline-offset-4"
      >
        Back to product details
      </Link>
    </section>
  );
}
