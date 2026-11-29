import { apiError } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import { findProductById } from "@/lib/data-store";
import { createProductSampleResponse } from "@/lib/product-files";
import { isRecordId } from "@/lib/record-id";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const limited = await enforceRateLimit(
    request,
    "product-sample-download",
    20,
    60 * 60 * 1000,
  );
  if (limited) {
    return limited;
  }

  const { id } = await params;
  if (!isRecordId(id)) {
    return apiError("Invalid product ID.", 400);
  }

  try {
    const product = await findProductById(id);
    if (!product || !product.isActive) {
      return apiError("Product not found.", 404);
    }

    const sample = await createProductSampleResponse(product);
    return sample ?? apiError("No safe sample is available for this product.", 404);
  } catch {
    console.error("GET /api/products/[id]/sample failed");
    return apiError("Unable to prepare this sample right now.", 503);
  }
}
