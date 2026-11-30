"use client";

import { ArrowDownToLine, LoaderCircle } from "lucide-react";
import { useState } from "react";
import type { PublicProduct } from "@/types/api";

export default function DirectSampleDownload({
  product,
}: {
  product: PublicProduct;
}) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  if (product.sampleFiles.length === 0) {
    return (
      <button
        type="button"
        disabled
        title="No free sample files are available."
        className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-full bg-slate-300 px-4 py-2.5 text-xs font-semibold text-white"
      >
        Download Sample Data
      </button>
    );
  }

  async function downloadSample(fileId: string, fileName: string) {
    setError("");
    setDownloadingId(fileId);
    try {
      const response = await fetch(
        `/api/products/${encodeURIComponent(product.id)}/samples/${encodeURIComponent(fileId)}`,
        { cache: "no-store" },
      );
      if (!response.ok) {
        throw new Error("The sample file could not be downloaded.");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      setError("The sample file could not be downloaded. Please try again.");
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="grid gap-2">
      {product.sampleFiles.map((file) => (
        <a
          key={file.id}
          href={`/api/products/${encodeURIComponent(product.id)}/samples/${encodeURIComponent(file.id)}`}
          onClick={(event) => {
            event.preventDefault();
            void downloadSample(file.id, file.name);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#087f75] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#05645d]"
        >
          {downloadingId === file.id ? (
            <>
              Downloading <LoaderCircle size={14} className="animate-spin" />
            </>
          ) : (
            <>
              Download Sample Data · {file.format} <ArrowDownToLine size={14} />
            </>
          )}
        </a>
      ))}
      {error && (
        <p role="alert" className="text-[11px] text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
