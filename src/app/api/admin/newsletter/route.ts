import { apiError, apiSuccess } from "@/lib/api-response";
import { authorizeAdmin } from "@/lib/admin-auth";
import { readSubmissionRecords } from "@/lib/data-store";
import { escapeSearchRegex, parseAdminListQuery } from "@/lib/admin-query";

export async function GET(request: Request) {
  const unauthorized = await authorizeAdmin(request);
  if (unauthorized) {
    return unauthorized;
  }

  const query = parseAdminListQuery(request);
  if (query instanceof Response) {
    return query;
  }

  try {
    const search = query.search
      ? new RegExp(escapeSearchRegex(query.search), "i")
      : null;
    const records = (await readSubmissionRecords("newsletter"))
      .filter((item) => !search || search.test(item.email))
      .sort(
        (left, right) =>
          right.createdAt.getTime() - left.createdAt.getTime(),
      );
    const offset = (query.page - 1) * query.limit;
    return apiSuccess({
      items: records
        .slice(offset, offset + query.limit)
        .map((item) => ({
          id: item.id,
          email: item.email,
          createdAt: item.createdAt.toISOString(),
        })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total: records.length,
        totalPages: Math.max(1, Math.ceil(records.length / query.limit)),
      },
    });
  } catch (error) {
    console.error("GET /api/admin/newsletter failed", error);
    return apiError("Unable to load newsletter subscribers right now.", 503);
  }
}
