import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { getCloudinaryEnv } from "@/lib/env";
import {
  getUploadFileDetails,
  matchesFileSignature,
  type UploadKind,
} from "@/lib/upload-files";

type CloudinaryUploadResult = {
  secure_url: string;
  public_id: string;
  resource_type: string;
  type: string;
};

function createSignature(params: Record<string, string>, apiSecret: string) {
  const signed = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(`${signed}${apiSecret}`).digest("hex");
}

export async function uploadToCloudinary(
  kind: UploadKind,
  file: File,
): Promise<CloudinaryUploadResult> {
  const env = getCloudinaryEnv();
  const details = getUploadFileDetails(kind, file.type);
  if (!details) {
    throw new Error("The uploaded file type is not allowed.");
  }
  const extension = file.name.split(".").at(-1)?.toLowerCase();
  const validExtension =
    file.type === "image/jpeg"
      ? extension === "jpg" || extension === "jpeg"
      : extension === details.extension;
  if (!validExtension) {
    throw new Error("The uploaded file type is not allowed.");
  }
  if (file.size > details.maxBytes) {
    throw new Error("The uploaded file exceeds the size limit.");
  }
  const fileSignature = new Uint8Array(
    await file.slice(0, 16).arrayBuffer(),
  );
  if (!matchesFileSignature(kind, file.type, fileSignature)) {
    throw new Error("The uploaded file type is not allowed.");
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const folder =
    kind === "image"
      ? "lead-generator/products/images"
      : kind === "paid"
        ? "lead-generator/paid"
        : "lead-generator/samples";
  const publicId = `${folder}/${randomUUID()}.${details.extension}`;
  const deliveryType = kind === "sample" || kind === "paid" ? "authenticated" : undefined;
  const signedParams = {
    public_id: publicId,
    timestamp,
    ...(deliveryType ? { type: deliveryType } : {}),
  };
  const signature = createSignature(signedParams, env.CLOUDINARY_API_SECRET);
  const resourceType = kind === "image" ? "image" : "raw";

  const form = new FormData();
  form.append("file", file, file.name);
  form.append("api_key", env.CLOUDINARY_API_KEY);
  form.append("timestamp", timestamp);
  form.append("public_id", publicId);
  form.append("signature", signature);
  if (deliveryType) {
    form.append("type", deliveryType);
  }

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/${resourceType}/upload`,
    { method: "POST", body: form },
  );

  if (!response.ok) {
    throw new Error("Cloudinary rejected the upload.");
  }

  const result = (await response.json()) as Partial<CloudinaryUploadResult>;
  if (
    typeof result.secure_url !== "string" ||
    typeof result.public_id !== "string"
  ) {
    throw new Error("Cloudinary returned an invalid upload result.");
  }

  const uploadedType =
    result.type === "private" || result.type === "authenticated"
      ? result.type
      : "upload";
  const uploadedResourceType =
    result.resource_type === "image" || result.resource_type === "video"
      ? result.resource_type
      : "raw";
  if (
    (kind === "sample" || kind === "paid") &&
    (uploadedType !== "authenticated" ||
      uploadedResourceType !== "raw" ||
      !isAuthenticatedRawUrl(result.secure_url, env.CLOUDINARY_CLOUD_NAME))
  ) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    const cleanup = await cloudinary.uploader.destroy(result.public_id, {
      resource_type: uploadedResourceType,
      type: uploadedType,
      invalidate: true,
    });
    if (cleanup.result !== "ok" && cleanup.result !== "not found") {
      throw new Error("An insecure Cloudinary upload could not be removed.");
    }
    throw new Error("Cloudinary did not store the file securely.");
  }

  return {
    secure_url: result.secure_url,
    public_id: result.public_id,
    resource_type: typeof result.resource_type === "string"
      ? result.resource_type
      : resourceType,
    type: uploadedType,
  };
}

function isAuthenticatedRawUrl(value: string, cloudName: string): boolean {
  try {
    const url = new URL(value);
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
