import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api-response";
import { validateSameOrigin } from "@/lib/admin-auth";
import { getDemoPurchaseSessionHash } from "@/lib/demo-purchase-session";
import { completeDemoPurchase } from "@/lib/demo-purchases";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import { parseJson } from "@/lib/parse-json";

const completionSchema = z
  .object({ simulationResult: z.enum(["success", "failure"]) })
  .strict();

type RouteContext = {
  params: Promise<{ transactionId: string }>;
};

export async function POST(request: Request, { params }: RouteContext) {
  const invalidOrigin = validateSameOrigin(request);
  if (invalidOrigin) {
    return invalidOrigin;
  }

  const limited = await enforceRateLimit(
    request,
    "demo-payment-complete",
    20,
    60 * 60 * 1000,
  );
  if (limited) {
    return limited;
  }

  const sessionHash = getDemoPurchaseSessionHash(request);
  if (!sessionHash) {
    return apiError("Start a demo payment before completing it.", 401);
  }

  const { transactionId } = await params;
  if (!/^demo_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(transactionId)) {
    return apiError("The demo transaction ID is invalid.", 400);
  }

  const parsed = await parseJson(request, completionSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const result = await completeDemoPurchase(
      transactionId,
      sessionHash,
      parsed.data.simulationResult,
    );
    if (result.kind === "not-found") {
      return apiError("The demo transaction could not be found.", 404);
    }
    if (result.kind === "conflict") {
      return apiError("This demo transaction has already been completed.", 409);
    }

    return apiSuccess({
      transactionId: result.purchase.transactionId,
      productId: result.purchase.productId,
      mode: "DEMO",
      status: result.purchase.status,
      amountPaise: result.purchase.amountPaise,
      currency: result.purchase.currency,
    });
  } catch {
    console.error("POST /api/demo-payments/[transactionId]/complete failed");
    return apiError("Unable to complete the demo payment right now.", 503);
  }
}
