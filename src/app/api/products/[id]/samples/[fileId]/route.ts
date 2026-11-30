import { apiError } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import { findProductById } from "@/lib/data-store";
import {
  createProductFileResponse,
  getProductSampleFiles,
} from "@/lib/product-files";
import { isRecordId } from "@/lib/record-id";

type RouteContext = {
  params: Promise<{ id: string; fileId: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const limited = await enforceRateLimit(
    request,
    "public-product-sample-download",
    60,
    60 * 1000,
  );
  if (limited) {
    return limited;
  }

  const { id, fileId } = await params;
  if (
    !isRecordId(id) ||
    !/^[A-Za-z0-9_-]{1,80}$/.test(fileId)
  ) {
    return apiError("Invalid sample file reference.", 400);
  }

  try {
    const product = await findProductById(id);
    if (!product || !product.isActive) {
      return apiError("Product not found.", 404);
    }

    const file = getProductSampleFiles(product).find(
      (item) => item.id === fileId,
    );
    if (!file) {
      return apiError("Sample file not found.", 404);
    }

    return await createProductFileResponse(file, "attachment");
  } catch (error) {
    console.error("GET /api/products/[id]/samples/[fileId] failed", error);
    return apiError("Unable to download this sample right now.", 503);
  }
}
