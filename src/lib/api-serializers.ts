import "server-only";

import { createPublicProductImageUrl } from "@/lib/object-storage";
import type {
  EnquiryRecord,
  ProductRecord,
  ServiceRecord,
} from "@/types/records";
import type { EnquirySubmission } from "@/types/submissions";
import {
  getProductFiles,
  getProductSampleFiles,
  hasPrivateProductFiles,
  hasSafeProductSample,
} from "@/lib/product-files";

export function serializeEnquiry(enquiry: EnquiryRecord) {
  return {
    id: enquiry._id.toString(),
    name: enquiry.name,
    email: enquiry.email,
    phone: enquiry.phone,
    company: enquiry.company ?? "",
    service: enquiry.service,
    message: enquiry.message,
    status: enquiry.status,
    createdAt: enquiry.createdAt.toISOString(),
  };
}

export function serializeSubmissionEnquiry(enquiry: EnquirySubmission) {
  return {
    id: enquiry.id,
    name: enquiry.name,
    email: enquiry.email,
    phone: enquiry.phone,
    company: enquiry.company,
    service: enquiry.service,
    message: enquiry.message,
    status: enquiry.status,
    createdAt: enquiry.createdAt.toISOString(),
  };
}

export async function serializePublicProduct(product: ProductRecord) {
  const files = getProductFiles(product);
  const sampleFiles = getProductSampleFiles(product);
  const discountPercent =
    product.pricePaise &&
    product.originalPricePaise &&
    product.originalPricePaise > product.pricePaise
      ? Math.round(
          ((product.originalPricePaise - product.pricePaise) /
            product.originalPricePaise) *
            100,
        )
      : null;
  return {
    id: product._id.toString(),
    name: product.name,
    description: product.description,
    category: product.category,
    image: await createPublicProductImageUrl(product.image),
    files: files.map((file) => ({
      id: file.id,
      name: file.name,
      format: file.name.split(".").at(-1)?.toUpperCase() ?? "FILE",
      ...(file.contentType ? { contentType: file.contentType } : {}),
      ...(file.size !== undefined ? { size: file.size } : {}),
      ...(file.uploadedAt
        ? { uploadedAt: file.uploadedAt.toISOString() }
        : {}),
      approvedSample: file.approvedSample,
    })),
    sampleFiles: sampleFiles.map((file) => ({
      id: file.id,
      name: file.name,
      format: file.name.split(".").at(-1)?.toUpperCase() ?? "FILE",
      ...(file.contentType ? { contentType: file.contentType } : {}),
      ...(file.size !== undefined ? { size: file.size } : {}),
      ...(file.uploadedAt
        ? { uploadedAt: file.uploadedAt.toISOString() }
        : {}),
      approvedSample: file.approvedSample,
    })),
    overview: product.overview ?? "",
    totalRecords: product.totalRecords ?? null,
    dataCoverage: product.dataCoverage ?? "",
    availableFields: product.availableFields ?? [],
    benefits: product.benefits ?? [],
    useCases: product.useCases ?? [],
    pricePaise: product.pricePaise ?? null,
    originalPricePaise: product.originalPricePaise ?? null,
    discountPercent,
    sampleAvailable: hasSafeProductSample(product),
    downloadAvailable: hasPrivateProductFiles(product),
    isActive: product.isActive,
    createdAt: product.createdAt.toISOString(),
  };
}

export async function serializeAdminProduct(product: ProductRecord) {
  const files = getProductFiles(product);
  const sampleFiles = getProductSampleFiles(product);
  return {
    ...(await serializePublicProduct(product)),
    isActive: product.isActive,
    files: files.map((file) => ({
      id: file.id,
      name: file.name,
      url: file.url,
      format: file.name.split(".").at(-1)?.toUpperCase() ?? "FILE",
      ...(file.contentType ? { contentType: file.contentType } : {}),
      ...(file.size !== undefined ? { size: file.size } : {}),
      ...(file.uploadedAt
        ? { uploadedAt: file.uploadedAt.toISOString() }
        : {}),
      approvedSample: file.approvedSample,
      downloadUrl: `/api/admin/products/${encodeURIComponent(product._id)}/files/${encodeURIComponent(file.id)}`,
    })),
    sampleFiles: sampleFiles.map((file) => ({
      id: file.id,
      name: file.name,
      url: file.url,
      format: file.name.split(".").at(-1)?.toUpperCase() ?? "FILE",
      ...(file.contentType ? { contentType: file.contentType } : {}),
      ...(file.size !== undefined ? { size: file.size } : {}),
      ...(file.uploadedAt
        ? { uploadedAt: file.uploadedAt.toISOString() }
        : {}),
      approvedSample: file.approvedSample,
      downloadUrl: `/api/products/${encodeURIComponent(product._id)}/samples/${encodeURIComponent(file.id)}`,
    })),
  };
}

export function serializeService(item: ServiceRecord) {
  return {
    id: item._id.toString(),
    title: item.title,
    description: item.description,
    slug: item.slug,
    icon: item.icon,
    isActive: item.isActive,
    createdAt: item.createdAt.toISOString(),
  };
}
