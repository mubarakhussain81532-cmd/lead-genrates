import { z } from "zod";

const sampleKeySchema = z
  .string()
  .min(1)
  .max(2048)
  .refine((value) => {
    if (/^https?:\/\//i.test(value)) {
      try {
        return new URL(value).protocol === "https:";
      } catch {
        return false;
      }
    }
    return /^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/.test(value)
      && value.split("/").every((part) => part !== "." && part !== "..");
  }, "Sample file must be a valid URL or private object key.");

const productImageSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine(
  (value) =>
    (value.startsWith("/") && !value.startsWith("//")) ||
    (/^https:\/\/res\.cloudinary\.com\//i.test(value)) ||
    /^products\/images\/[a-f0-9-]+\.(?:jpg|png|webp)$/i.test(value),
  { message: "Image must be a local path or uploaded product image key." },
  );

const productFileSchema = z
  .object({
    id: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
    name: z.string().trim().min(1).max(255),
    url: z
      .string()
      .max(2048)
      .refine((value) => {
        if (!/^https:\/\//i.test(value)) {
          return (
            /^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/.test(value) &&
            value.split("/").every((part) => part !== "." && part !== "..")
          );
        }
        try {
          const url = new URL(value);
          const segments = url.pathname.split("/").filter(Boolean);
          return (
            url.protocol === "https:" &&
            url.hostname === "res.cloudinary.com" &&
            segments[1] === "raw" &&
            segments[2] === "authenticated"
          );
        } catch {
          return false;
        }
      }, "Product files must use authenticated Cloudinary storage."),
    contentType: z.string().trim().min(1).max(128).optional(),
    size: z.number().int().positive().max(20 * 1024 * 1024).optional(),
    uploadedAt: z.coerce.date().optional(),
    approvedSample: z.boolean().default(false),
  })
  .strict();

const productFilesSchema = z
  .array(productFileSchema)
  .max(20)
  .superRefine((files, context) => {
    const ids = new Set<string>();
    for (const [index, file] of files.entries()) {
      if (ids.has(file.id)) {
        context.addIssue({
          code: "custom",
          path: [index, "id"],
          message: "Product file IDs must be unique.",
        });
      }
      ids.add(file.id);
    }
  });

const productPriceSchema = z
  .number()
  .int()
  .positive()
  .max(10_000_000_000);

const productFieldsSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().min(10).max(2000),
    category: z.string().trim().min(2).max(80),
    image: productImageSchema,
    sampleFile: sampleKeySchema.nullable().optional(),
    files: productFilesSchema.optional(),
    sampleFiles: productFilesSchema.optional(),
    overview: z.string().trim().max(4000).optional().default(""),
    totalRecords: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
    dataCoverage: z.string().trim().max(1000).optional().default(""),
    availableFields: z.array(z.string().trim().min(1).max(200)).max(100).optional().default([]),
    benefits: z.array(z.string().trim().min(1).max(500)).max(100).optional().default([]),
    useCases: z.array(z.string().trim().min(1).max(500)).max(100).optional().default([]),
    pricePaise: productPriceSchema.nullable().optional(),
    originalPricePaise: productPriceSchema.nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .strict();

function validateProductPrices(
  product: {
    pricePaise?: number | null;
    originalPricePaise?: number | null;
  },
  context: z.RefinementCtx,
) {
  if (
    product.pricePaise !== undefined &&
    product.pricePaise !== null &&
    product.originalPricePaise !== undefined &&
    product.originalPricePaise !== null &&
    product.originalPricePaise < product.pricePaise
  ) {
    context.addIssue({
      code: "custom",
      path: ["originalPricePaise"],
      message: "Original price must be greater than or equal to product price.",
    });
  }
}

export const productInputSchema =
  productFieldsSchema.superRefine(validateProductPrices);

export const productUpdateSchema = productFieldsSchema
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one product field is required.",
  })
  .superRefine(validateProductPrices);

export const downloadRequestSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    phone: z
      .string()
      .trim()
      .min(7)
      .max(25)
      .regex(/^\+?[0-9][0-9\s().-]*$/, "Enter a valid phone number."),
    company: z.string().trim().max(120).optional().default(""),
    productId: z.string().regex(/^[a-f\d]{24}$/i, "Select a valid product."),
    website: z.string().max(0).optional(),
  })
  .strict();

export type ProductInput = z.output<typeof productInputSchema>;
export type ProductUpdateInput = z.output<typeof productUpdateSchema>;
export type DownloadRequestInput = Omit<
  z.output<typeof downloadRequestSchema>,
  "website"
>;
