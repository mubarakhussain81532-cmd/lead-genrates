import { apiError } from "@/lib/api-response";
import { getDemoPurchaseSessionHash } from "@/lib/demo-purchase-session";
import { hasSuccessfulDemoPurchase } from "@/lib/demo-purchases";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import { findProductById } from "@/lib/data-store";
import { createProductFileResponse, findProductFile } from "@/lib/product-files";
import { isRecordId } from "@/lib/record-id";

type RouteContext = {
  params: Promise<{ id: string; fileId: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const limited = await enforceRateLimit(
    request,
    "product-file-download",
    20,
    60 * 60 * 1000,
  );
  if (limited) {
    return limited;
  }

  const { id, fileId } = await params;
  if (!isRecordId(id) || !/^[A-Za-z0-9_-]{1,80}$/.test(fileId)) {
    return apiError("Invalid product file reference.", 400);
  }

  const sessionHash = getDemoPurchaseSessionHash(request);
  if (
    !sessionHash ||
    !(await hasSuccessfulDemoPurchase(sessionHash, id))
  ) {
    return apiError("A successful demo purchase for this product is required.", 401);
  }

  try {
    const product = await findProductById(id);
    const file = product ? findProductFile(product, fileId) : null;
    if (!file) {
      return apiError("Product file not found.", 404);
    }
    return await createProductFileResponse(file);
  } catch {
    console.error("GET /api/products/[id]/files/[fileId]/download failed");
    return apiError("Unable to prepare this product download right now.", 503);
  }
}
