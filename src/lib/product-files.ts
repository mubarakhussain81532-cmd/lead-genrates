import "server-only";

import ExcelJS from "exceljs";
import { v2 as cloudinary } from "cloudinary";
import { Readable } from "node:stream";
import { getCloudinaryEnv } from "@/lib/env";
import { createSampleDownloadUrl } from "@/lib/object-storage";
import type { ProductFileRecord, ProductRecord } from "@/types/records";

const maxProductFileBytes = 20 * 1024 * 1024;
const sampleDataRows = 10;

function getFileNameFromReference(reference: string): string {
  try {
    const url = new URL(reference);
    const filename = url.pathname.split("/").filter(Boolean).at(-1);
    return filename ? decodeURIComponent(filename) : "database-file";
  } catch {
    const filename = reference.split(/[\\/]/).filter(Boolean).at(-1);
    return filename ?? "database-file";
  }
}

function getContentTypeFromName(name: string): string | undefined {
  switch (name.split(".").at(-1)?.toLowerCase()) {
    case "csv":
      return "text/csv";
    case "pdf":
      return "application/pdf";
    case "xls":
      return "application/vnd.ms-excel";
    case "xlsx":
      return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    default:
      return undefined;
  }
}

export function getProductFiles(product: ProductRecord): ProductFileRecord[] {
  return [...(product.files ?? [])];
}

export function getProductSampleFiles(product: ProductRecord): ProductFileRecord[] {
  const files = [...(product.sampleFiles ?? [])];
  if (
    product.sampleFile &&
    !files.some((sample) => sample.url === product.sampleFile)
  ) {
    const name = getFileNameFromReference(product.sampleFile);
    files.push({
      id: "legacy-sample",
      name,
      url: product.sampleFile,
      contentType: getContentTypeFromName(name),
      uploadedAt: product.createdAt,
      approvedSample: true,
    });
  }
  for (const file of getProductFiles(product)) {
    if (
      ["csv", "xlsx", "xls", "pdf"].includes(getExtension(file)) &&
      !files.some((sample) => sample.id === file.id || sample.url === file.url)
    ) {
      if (
        getExtension(file) !== "pdf" ||
        file.approvedSample
      ) {
        files.push(file);
      }
    }
  }
  return files;
}

export function findProductFile(
  product: ProductRecord,
  fileId: string,
): ProductFileRecord | null {
  return getProductFiles(product).find((file) => file.id === fileId) ?? null;
}

export function isPrivateProductFile(file: ProductFileRecord): boolean {
  if (!/^https:\/\//i.test(file.url)) {
    return (
      /^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/.test(file.url) &&
      file.url.split("/").every((part) => part !== "." && part !== "..")
    );
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  if (!cloudName) {
    return false;
  }
  try {
    const url = new URL(file.url);
    const segments = url.pathname.split("/").filter(Boolean);
    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      segments[0] === cloudName &&
      segments[1] === "raw" &&
      segments[2] === "authenticated"
    );
  } catch {
    return false;
  }
}

export function hasPrivateProductFiles(product: ProductRecord): boolean {
  const files = getProductFiles(product);
  return files.length > 0 && files.every(isPrivateProductFile);
}

function getExtension(file: ProductFileRecord): string {
  return file.name.split(".").at(-1)?.toLowerCase() ?? "";
}

export function getProductSampleFile(
  product: ProductRecord,
): ProductFileRecord | null {
  const files = getProductSampleFiles(product);
  return (
    files.find((file) => ["csv", "xlsx", "xls"].includes(getExtension(file))) ??
    files.find(
      (file) => getExtension(file) === "pdf" && file.approvedSample,
    ) ??
    null
  );
}

export function hasSafeProductSample(product: ProductRecord): boolean {
  return getProductSampleFiles(product).some(
    (file) =>
      isPrivateProductFile(file) &&
      (["csv", "xlsx", "xls"].includes(getExtension(file)) ||
        (getExtension(file) === "pdf" && file.approvedSample)),
  );
}

function getAuthenticatedCloudinaryPublicId(reference: string): {
  publicId: string;
  format: string;
} {
  const env = getCloudinaryEnv();
  const url = new URL(reference);
  const segments = url.pathname.split("/").filter(Boolean);
  if (
    url.protocol !== "https:" ||
    url.hostname !== "res.cloudinary.com" ||
    segments[0] !== env.CLOUDINARY_CLOUD_NAME ||
    segments[1] !== "raw"
  ) {
    throw new Error("The product file is not in supported private storage.");
  }

  const deliveryIndex = segments.indexOf("authenticated");
  if (deliveryIndex !== 2) {
    throw new Error("The product file is not protected for private downloads.");
  }

  const assetSegments = segments.slice(deliveryIndex + 1);
  if (/^s--[A-Za-z0-9_-]+--$/.test(assetSegments[0] ?? "")) {
    assetSegments.shift();
  }
  if (/^v\d+$/.test(assetSegments[0] ?? "")) {
    assetSegments.shift();
  }

  let publicId: string;
  try {
    publicId = assetSegments.map(decodeURIComponent).join("/");
  } catch {
    throw new Error("The product file reference is invalid.");
  }
  const format = publicId.split(".").at(-1)?.toLowerCase() ?? "";
  if (
    !publicId ||
    publicId.split("/").some((part) => part === "." || part === "..") ||
    !/^[a-z0-9]{2,8}$/.test(format)
  ) {
    throw new Error("The product file reference is invalid.");
  }

  return { publicId, format };
}

async function getPrivateFileResponse(
  file: ProductFileRecord,
): Promise<Response> {
  let sourceUrl: string;
  if (/^https:\/\//i.test(file.url)) {
    const { publicId, format } = getAuthenticatedCloudinaryPublicId(file.url);
    const env = getCloudinaryEnv();
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    sourceUrl = cloudinary.utils.private_download_url(publicId, format, {
      resource_type: "raw",
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + 60,
      attachment: true,
    });
  } else {
    if (
      !/^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/.test(file.url) ||
      file.url.split("/").some((part) => part === "." || part === "..")
    ) {
      throw new Error("The product file reference is invalid.");
    }
    sourceUrl = await createSampleDownloadUrl(file.url, file.name);
  }

  const response = await fetch(sourceUrl, { cache: "no-store" });
  if (!response.ok || !response.body) {
    throw new Error("The product file could not be retrieved.");
  }
  return response;
}

function contentDisposition(fileName: string, disposition: "attachment" | "inline") {
  const safeAsciiName = fileName
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/["\\;]/g, "_");
  return `${disposition}; filename="${safeAsciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function createProductFileResponse(
  file: ProductFileRecord,
  disposition: "attachment" | "inline" = "attachment",
): Promise<Response> {
  const upstream = await getPrivateFileResponse(file);
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Content-Disposition": contentDisposition(file.name, disposition),
    "Content-Type": file.contentType ?? "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  const contentLength = upstream.headers.get("content-length");
  if (contentLength) {
    headers.set("Content-Length", contentLength);
  }
  return new Response(upstream.body, { headers });
}

async function readLimitedFile(file: ProductFileRecord): Promise<ArrayBuffer> {
  const response = await getPrivateFileResponse(file);
  const declaredSize = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredSize) && declaredSize > maxProductFileBytes) {
    await response.body?.cancel();
    throw new Error("The product file is too large to prepare a sample.");
  }
  if (!response.body) {
    throw new Error("The product file could not be retrieved.");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBufferLike>[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      size += value.byteLength;
      if (size > maxProductFileBytes) {
        await reader.cancel();
        throw new Error("The product file is too large to prepare a sample.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    for (let index = 0; index < chunk.byteLength; index += 1) {
      output[offset + index] = chunk[index] ?? 0;
    }
    offset += chunk.byteLength;
  }
  return output.buffer;
}

function copyLimitedRows(
  source: ExcelJS.Worksheet,
  target: ExcelJS.Worksheet,
): number {
  let rowCount = 0;
  source.eachRow({ includeEmpty: false }, (sourceRow) => {
    if (rowCount >= sampleDataRows + 1) {
      return;
    }
    rowCount += 1;
    const targetRow = target.getRow(rowCount);
    for (let column = 1; column <= sourceRow.cellCount; column += 1) {
      targetRow.getCell(column).value = sourceRow.getCell(column).value;
    }
  });
  return rowCount;
}

function sampleFileResponse(
  file: ProductFileRecord,
  body: Blob,
  contentType: string,
): Response {
  const extension = getExtension(file);
  const name = file.name.replace(/\.[^.]+$/, "") || "database-sample";
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Content-Disposition": contentDisposition(
      `${name}-sample.${extension}`,
      "attachment",
    ),
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  return new Response(body, { headers });
}

export async function createProductSampleResponse(
  product: ProductRecord,
): Promise<Response | null> {
  const file = getProductSampleFile(product);
  if (!file) {
    return null;
  }

  const extension = getExtension(file);
  if (extension === "xlsx") {
    const source = await readLimitedFile(file);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(source);
    const sourceSheet = workbook.worksheets[0];
    if (!sourceSheet) {
      throw new Error("The product workbook does not contain a worksheet.");
    }
    const sampleWorkbook = new ExcelJS.Workbook();
    const sampleSheet = sampleWorkbook.addWorksheet("Sample");
    const rowCount = copyLimitedRows(sourceSheet, sampleSheet);
    if (rowCount <= 1) {
      throw new Error("The product workbook does not contain sample records.");
    }
    const output = await sampleWorkbook.xlsx.writeBuffer();
    return sampleFileResponse(
      file,
      new Blob([new Uint8Array(output).buffer]),
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
  }

  if (extension === "csv") {
    const source = await readLimitedFile(file);
    const workbook = new ExcelJS.Workbook();
    const sourceSheet = await workbook.csv.read(
      Readable.from([new TextDecoder().decode(source)]),
    );
    const sampleWorkbook = new ExcelJS.Workbook();
    const sampleSheet = sampleWorkbook.addWorksheet("Sample");
    const rowCount = copyLimitedRows(sourceSheet, sampleSheet);
    if (rowCount <= 1) {
      throw new Error("The product CSV does not contain sample records.");
    }
    const output = await sampleWorkbook.csv.writeBuffer({
      sheetName: sampleSheet.name,
    });
    return sampleFileResponse(
      file,
      new Blob([new Uint8Array(output).buffer]),
      "text/csv; charset=utf-8",
    );
  }

  if (extension === "pdf" && file.approvedSample) {
    const output = await readLimitedFile(file);
    return sampleFileResponse(
      file,
      new Blob([output]),
      file.contentType ?? "application/octet-stream",
    );
  }

  return null;
}
