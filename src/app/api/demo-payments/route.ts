import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api-response";
import { validateSameOrigin } from "@/lib/admin-auth";
import {
  createDemoPurchaseSessionToken,
  demoPurchaseSessionCookie,
  getDemoPurchaseSessionToken,
  hashDemoPurchaseSessionToken,
} from "@/lib/demo-purchase-session";
import {
  beginDemoPurchase,
  DemoPurchaseStartError,
} from "@/lib/demo-purchases";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import { parseJson } from "@/lib/parse-json";

const startPurchaseSchema = z
  .object({ productId: z.string().regex(/^[a-f\d]{24}$/i) })
  .strict();

export async function POST(request: Request) {
  const invalidOrigin = validateSameOrigin(request);
  if (invalidOrigin) {
    return invalidOrigin;
  }

  const limited = await enforceRateLimit(
    request,
    "demo-payment-start",
    20,
    60 * 60 * 1000,
  );
  if (limited) {
    return limited;
  }

  const parsed = await parseJson(request, startPurchaseSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const existingToken = getDemoPurchaseSessionToken(request);
    const token = existingToken ?? createDemoPurchaseSessionToken();
    const sessionHash = hashDemoPurchaseSessionToken(token);
    const purchase = await beginDemoPurchase(
      sessionHash,
      parsed.data.productId,
    );
    const response = apiSuccess({
      transactionId: purchase.transactionId,
      productId: purchase.productId,
      amountPaise: purchase.amountPaise,
      currency: "INR",
      mode: "DEMO",
      status: purchase.status,
    });

    if (!existingToken) {
      response.headers.append(
        "Set-Cookie",
        demoPurchaseSessionCookie(token),
      );
    }
    return response;
  } catch (error) {
    if (error instanceof DemoPurchaseStartError) {
      if (error.kind === "not-found") {
        return apiError("This database product is not available.", 404);
      }
      if (error.kind === "price-unavailable") {
        return apiError("This product does not have a purchase price yet.", 409);
      }
      if (error.kind === "files-unavailable") {
        return apiError("This product does not have downloadable files yet.", 409);
      }
      return apiError("Finish the pending demo purchase before starting another.", 409);
    }
    console.error("POST /api/demo-payments failed");
    return apiError("Unable to start the demo payment right now.", 503);
  }
}
