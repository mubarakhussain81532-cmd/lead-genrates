import "server-only";

import type {
  AdminRecord,
  ProductRecord,
  ServiceRecord,
  SiteContentRecord,
} from "@/types/records";
import type {
  EnquirySubmission,
  SubmissionCollectionName,
  SubmissionCollections,
} from "@/types/submissions";
import type { EnquiryStatus } from "@/types/records";
import { connectToDatabase } from "@/lib/mongodb";
import { AdminModel } from "@/models/admin";
import { AdminSessionModel } from "@/models/admin-session";
import { ContactModel, EnquiryModel } from "@/models/enquiry";
import { DownloadRequestModel } from "@/models/download-request";
import { NewsletterModel } from "@/models/newsletter";
import { ProductModel } from "@/models/product";
import { ServiceModel } from "@/models/service";
import { SiteContentModel } from "@/models/site-content";
import { DuplicateRecordError } from "@/lib/duplicate-record";

function assertDuplicate(error: unknown, message: string): never {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    throw new DuplicateRecordError(message);
  }
  throw error;
}

export async function readProductRecords(): Promise<ProductRecord[]> {
  await connectToDatabase();
  return ProductModel.find().sort({ createdAt: -1 }).lean().exec();
}

export async function findProductById(
  id: string,
): Promise<ProductRecord | null> {
  await connectToDatabase();
  return ProductModel.findById(id).lean().exec();
}

export async function createProductRecord(
  record: ProductRecord,
): Promise<ProductRecord> {
  await connectToDatabase();
  try {
    return await ProductModel.create(record).then((item) => item.toObject());
  } catch (error) {
    return assertDuplicate(error, "Duplicate product name.");
  }
}

export async function updateProductRecord(
  id: string,
  updates: Partial<Omit<ProductRecord, "_id" | "createdAt">>,
): Promise<ProductRecord | null> {
  await connectToDatabase();
  try {
    return await ProductModel.findByIdAndUpdate(id, { $set: updates }, {
      new: true,
      runValidators: true,
    })
      .lean()
      .exec();
  } catch (error) {
    return assertDuplicate(error, "Duplicate product name.");
  }
}

export async function deactivateProductRecord(
  id: string,
): Promise<ProductRecord | null> {
  return updateProductRecord(id, { isActive: false });
}

export async function readServiceRecords(): Promise<ServiceRecord[]> {
  await connectToDatabase();
  return ServiceModel.find().sort({ createdAt: -1 }).lean().exec();
}

export async function createServiceRecord(
  record: ServiceRecord,
): Promise<ServiceRecord> {
  await connectToDatabase();
  try {
    return await ServiceModel.create(record).then((item) => item.toObject());
  } catch (error) {
    return assertDuplicate(error, "Duplicate service slug.");
  }
}

export async function updateServiceRecord(
  id: string,
  updates: Partial<Omit<ServiceRecord, "_id" | "createdAt">>,
): Promise<ServiceRecord | null> {
  await connectToDatabase();
  try {
    return await ServiceModel.findByIdAndUpdate(
      id,
      { $set: { ...updates, updatedAt: new Date() } },
      { new: true, runValidators: true },
    )
      .lean()
      .exec();
  } catch (error) {
    return assertDuplicate(error, "Duplicate service slug.");
  }
}

export async function deactivateServiceRecord(
  id: string,
): Promise<ServiceRecord | null> {
  return updateServiceRecord(id, { isActive: false });
}

export async function readSiteContentRecord(): Promise<SiteContentRecord | null> {
  await connectToDatabase();
  return SiteContentModel.findById("public").lean().exec();
}

export async function writeSiteContentRecord(
  record: SiteContentRecord,
): Promise<SiteContentRecord> {
  await connectToDatabase();
  return SiteContentModel.findByIdAndUpdate(
    "public",
    { $set: record },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  )
    .lean()
    .orFail()
    .exec();
}

export function readSubmissionRecords(
  collection: "enquiries",
): Promise<SubmissionCollections["enquiries"][]>;
export function readSubmissionRecords(
  collection: "contact",
): Promise<SubmissionCollections["contact"][]>;
export function readSubmissionRecords(
  collection: "download-requests",
): Promise<SubmissionCollections["download-requests"][]>;
export function readSubmissionRecords(
  collection: "newsletter",
): Promise<SubmissionCollections["newsletter"][]>;
export async function readSubmissionRecords(
  collection: SubmissionCollectionName,
): Promise<
  | SubmissionCollections["enquiries"][]
  | SubmissionCollections["contact"][]
  | SubmissionCollections["download-requests"][]
  | SubmissionCollections["newsletter"][]
> {
  await connectToDatabase();
  switch (collection) {
    case "enquiries":
      return EnquiryModel.find().sort({ createdAt: -1 }).lean().exec();
    case "contact":
      return ContactModel.find().sort({ createdAt: -1 }).lean().exec();
    case "download-requests":
      return DownloadRequestModel.find().sort({ createdAt: -1 }).lean().exec();
    case "newsletter":
      return NewsletterModel.find().sort({ createdAt: -1 }).lean().exec();
  }
}

export function createSubmissionRecord(
  collection: "enquiries" | "contact",
  record: EnquirySubmission,
): Promise<void>;
export function createSubmissionRecord(
  collection: "download-requests",
  record: SubmissionCollections["download-requests"],
): Promise<void>;
export function createSubmissionRecord(
  collection: "newsletter",
  record: SubmissionCollections["newsletter"],
): Promise<void>;
export async function createSubmissionRecord(
  collection: SubmissionCollectionName,
  record:
    | SubmissionCollections["enquiries"]
    | SubmissionCollections["contact"]
    | SubmissionCollections["download-requests"]
    | SubmissionCollections["newsletter"],
): Promise<void> {
  await connectToDatabase();
  switch (collection) {
    case "enquiries":
      await EnquiryModel.create(record);
      return;
    case "contact":
      await ContactModel.create(record);
      return;
    case "download-requests":
      await DownloadRequestModel.create(record);
      return;
    case "newsletter":
      await NewsletterModel.create(record);
      return;
  }
}

export async function updateEnquiryStatusRecord(
  collection: "contact" | "enquiries",
  id: string,
  status: EnquiryStatus,
): Promise<EnquirySubmission | null> {
  await connectToDatabase();
  const model = collection === "contact" ? ContactModel : EnquiryModel;
  return model
    .findOneAndUpdate({ id }, { $set: { status } }, { new: true })
    .lean()
    .exec();
}

export async function deleteEnquiryRecord(
  collection: "contact" | "enquiries",
  id: string,
): Promise<EnquirySubmission | null> {
  await connectToDatabase();
  const model = collection === "contact" ? ContactModel : EnquiryModel;
  return model.findOneAndDelete({ id }).lean().exec();
}

export async function subscribeNewsletter(
  record: SubmissionCollections["newsletter"],
): Promise<void> {
  await connectToDatabase();
  try {
    await NewsletterModel.updateOne(
      { email: record.email },
      { $setOnInsert: record },
      { upsert: true },
    ).exec();
  } catch (error) {
    if (
      typeof error !== "object" ||
      error === null ||
      !("code" in error) ||
      error.code !== 11000
    ) {
      throw error;
    }
  }
}

export async function findAdminByEmail(
  email: string,
): Promise<AdminRecord | null> {
  await connectToDatabase();
  return AdminModel.findOne({ email }).select("+passwordHash").lean().exec();
}

export async function createAdminRecord(record: AdminRecord): Promise<void> {
  await connectToDatabase();
  try {
    await AdminModel.create(record);
  } catch (error) {
    return assertDuplicate(
      error,
      "An administrator already uses that email address.",
    );
  }
}

export async function createAdminSessionRecord(
  record: {
    _id: string;
    adminId: string;
    tokenHash: string;
    expiresAt: Date;
    createdAt: Date;
  },
): Promise<AdminRecord | null> {
  await connectToDatabase();
  const admin = await AdminModel.findOne({
    _id: record.adminId,
    isActive: true,
  })
    .lean()
    .exec();
  if (!admin) {
    return null;
  }
  await AdminSessionModel.create(record);
  return admin;
}

export async function findAdminBySessionTokenHash(
  tokenHash: string,
  now: Date,
): Promise<{ admin: AdminRecord; sessionId: string } | null> {
  await connectToDatabase();
  const session = await AdminSessionModel.findOne({
    tokenHash,
    expiresAt: { $gt: now },
  })
    .lean()
    .exec();
  if (!session) {
    return null;
  }
  const admin = await AdminModel.findOne({
    _id: session.adminId,
    isActive: true,
  })
    .lean()
    .exec();
  return admin ? { admin, sessionId: session._id } : null;
}

export async function revokeAdminSessionByTokenHash(
  tokenHash: string,
): Promise<void> {
  await connectToDatabase();
  await AdminSessionModel.deleteOne({ tokenHash }).exec();
}

export async function removeAdminSessionById(id: string): Promise<void> {
  await connectToDatabase();
  await AdminSessionModel.deleteOne({ _id: id }).exec();
}
