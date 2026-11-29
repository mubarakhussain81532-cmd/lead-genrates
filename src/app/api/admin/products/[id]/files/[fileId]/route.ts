import { apiError } from "@/lib/api-response";
import { authorizeAdmin } from "@/lib/admin-auth";
import { findProductById } from "@/lib/data-store";
import { createProductFileResponse, findProductFile } from "@/lib/product-files";
import { isRecordId } from "@/lib/record-id";

type RouteContext = {
  params: Promise<{ id: string; fileId: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const unauthorized = await authorizeAdmin(request, ["superadmin", "admin"]);
  if (unauthorized) {
    return unauthorized;
  }

  const { id, fileId } = await params;
  if (!isRecordId(id) || !/^[A-Za-z0-9_-]{1,80}$/.test(fileId)) {
    return apiError("Invalid product file reference.", 400);
  }

  try {
    const product = await findProductById(id);
    const file = product ? findProductFile(product, fileId) : null;
    if (!file) {
      return apiError("Product file not found.", 404);
    }
    return await createProductFileResponse(file, "inline");
  } catch {
    console.error("GET /api/admin/products/[id]/files/[fileId] failed");
    return apiError("Unable to open this product file right now.", 503);
  }
}
