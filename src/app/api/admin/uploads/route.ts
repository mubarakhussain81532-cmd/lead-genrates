import { apiError, apiSuccess } from "@/lib/api-response";
import { authorizeAdmin } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import { uploadToCloudinary } from "@/lib/cloudinary";
import type { UploadKind } from "@/lib/upload-files";
import { randomUUID } from "node:crypto";

export async function POST(request: Request) {
  const unauthorized = await authorizeAdmin(request, ["superadmin", "admin"]);
  if (unauthorized) {
    return unauthorized;
  }
  const limited = await enforceRateLimit(
    request,
    "admin-file-upload",
    30,
    60 * 60 * 1000,
  );
  if (limited) {
    return limited;
  }

  const kindValue = new URL(request.url).searchParams.get("kind");
  if (kindValue !== "image" && kindValue !== "sample" && kindValue !== "paid") {
    return apiError("Upload kind must be image, sample, or paid.", 400);
  }
  const kind: UploadKind = kindValue;
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return apiError("Choose a file to upload.", 400);
  }

  try {
    const upload = await uploadToCloudinary(kind, file);
    if (kind === "sample" || kind === "paid") {
      return apiSuccess(
        {
          key: upload.secure_url,
          url: upload.secure_url,
          kind,
          file: {
            id: randomUUID(),
            name: file.name,
            url: upload.secure_url,
            contentType: file.type,
            size: file.size,
            uploadedAt: new Date().toISOString(),
            approvedSample: false,
          },
        },
        201,
      );
    }
    return apiSuccess(
      { key: upload.secure_url, url: upload.secure_url, kind },
      201,
    );
  } catch (error) {
    const message =
      error instanceof Error &&
      ["The uploaded file type is not allowed.", "The uploaded file exceeds the size limit."].includes(error.message)
        ? error.message
        : "Unable to upload this file right now.";
    if (message !== "Unable to upload this file right now.") {
      return apiError(message, 400);
    }
    console.error("POST /api/admin/uploads failed");
    return apiError(message, 503);
  }
}
