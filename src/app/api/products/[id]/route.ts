import { apiError, apiSuccess } from "@/lib/api-response";
import { authorizeAdmin } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import { parseJson } from "@/lib/parse-json";
import {
  assertSampleExists,
} from "@/lib/object-storage";
import { productUpdateSchema } from "@/utils/product-schema";
import { serializePublicProduct } from "@/lib/api-serializers";
import { isRecordId } from "@/lib/record-id";
import {
  deactivateProductRecord,
  findProductById,
  updateProductRecord,
} from "@/lib/data-store";
import { DuplicateRecordError } from "@/lib/duplicate-record";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function validateIdAndAuthorization(request: Request, id: string) {
  const unauthorized = await authorizeAdmin(
    request,
    ["superadmin", "admin"],
  );
  if (unauthorized) {
    return unauthorized;
  }
  if (!isRecordId(id)) {
    return apiError("Invalid product ID.", 400);
  }
  return null;
}

export async function GET(request: Request, { params }: RouteContext) {
  const { id } = await params;
  if (!isRecordId(id)) {
    return apiError("Invalid product ID.", 400);
  }

  try {
    const limited = await enforceRateLimit(
      request,
      "product-detail",
      120,
      60 * 1000,
    );
    if (limited) {
      return limited;
    }

    const product = await findProductById(id);
    if (!product || !product.isActive) {
      return apiError("Product not found.", 404);
    }

    return apiSuccess({ item: await serializePublicProduct(product) });
  } catch (error) {
    console.error("GET /api/products/[id] failed", error);
    return apiError("Unable to load this product right now.", 503);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const invalid = await validateIdAndAuthorization(request, id);
  if (invalid) {
    return invalid;
  }

  const parsed = await parseJson(request, productUpdateSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const existing = await findProductById(id);
    if (!existing) {
      return apiError("Product not found.", 404);
    }

    const pricePaise =
      parsed.data.pricePaise === undefined
        ? existing.pricePaise
        : parsed.data.pricePaise;
    const originalPricePaise =
      parsed.data.originalPricePaise === undefined
        ? existing.originalPricePaise
        : parsed.data.originalPricePaise;
    if (
      pricePaise !== null &&
      pricePaise !== undefined &&
      originalPricePaise !== null &&
      originalPricePaise !== undefined &&
      originalPricePaise < pricePaise
    ) {
      return apiError(
        "Original price must be greater than or equal to product price.",
        400,
      );
    }

    if (parsed.data.image?.startsWith("products/images/")) {
      await assertSampleExists(parsed.data.image);
    }
    if (parsed.data.sampleFile) {
      await assertSampleExists(parsed.data.sampleFile);
    }
    for (const file of parsed.data.files ?? []) {
      await assertSampleExists(file.url);
    }

    const product = await updateProductRecord(id, parsed.data);
    if (!product) {
      return apiError("Product not found.", 404);
    }

    return apiSuccess({ item: await serializePublicProduct(product) });
  } catch (error) {
    if (error instanceof DuplicateRecordError) {
      return apiError("A product with that name already exists.", 409);
    }

    console.error("PATCH /api/products/[id] failed", error);
    return apiError("Unable to update this product right now.", 503);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const invalid = await validateIdAndAuthorization(request, id);
  if (invalid) {
    return invalid;
  }

  try {
    const product = await deactivateProductRecord(id);
    if (!product) {
      return apiError("Product not found.", 404);
    }

    return apiSuccess({ message: "Product deactivated." });
  } catch (error) {
    console.error("DELETE /api/products/[id] failed", error);
    return apiError("Unable to deactivate this product right now.", 503);
  }
}
