import { apiError } from "@/lib/api-response";
import { verifyDownloadToken } from "@/lib/download-token";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import { findProductById, readSubmissionRecords } from "@/lib/data-store";
import {
  createProductSampleResponse,
  hasSafeProductSample,
} from "@/lib/product-files";

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const { token } = await params;
  try {
    const limited = await enforceRateLimit(
      request,
      "sample-download",
      20,
      15 * 60 * 1000,
    );
    if (limited) {
      return limited;
    }

    let tokenPayload;
    try {
      tokenPayload = verifyDownloadToken(token);
    } catch (error) {
      console.error("Download token configuration failed", error);
      return apiError("Sample downloads are not configured.", 503);
    }
    if (!tokenPayload) {
      return apiError("This download link is invalid or has expired.", 401);
    }

    const [downloadRequests, product] = await Promise.all([
      readSubmissionRecords("download-requests"),
      findProductById(tokenPayload.productId),
    ]);
    const downloadRequest = downloadRequests.find(
      (item) => item.id === tokenPayload.requestId,
    );
    if (
      !downloadRequest ||
      downloadRequest.productId !== tokenPayload.productId
    ) {
      return apiError("This download link is invalid or has expired.", 401);
    }

    if (!product?.isActive || !hasSafeProductSample(product)) {
      return apiError("The sample file is no longer available.", 404);
    }

    const sample = await createProductSampleResponse(product);
    return sample ?? apiError("No safe sample is available for this product.", 404);
  } catch (error) {
    console.error("GET /api/downloads/[token] failed", error);
    return apiError("Unable to prepare this download right now.", 503);
  }
}
