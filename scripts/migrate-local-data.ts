import { loadEnvConfig } from "@next/env";
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import { AdminModel } from "../src/models/admin";
import { ContactModel, EnquiryModel } from "../src/models/enquiry";
import { AdminSessionModel } from "../src/models/admin-session";
import { DownloadRequestModel } from "../src/models/download-request";
import { NewsletterModel } from "../src/models/newsletter";
import { ProductModel } from "../src/models/product";
import { RateLimitModel } from "../src/models/rate-limit";
import { ServiceModel } from "../src/models/service";
import { SiteContentModel } from "../src/models/site-content";
import { createRecordId } from "../src/lib/record-id";
import type {
  AdminRecord,
  DownloadRequestRecord,
  EnquiryStatus,
  EnquiryRecord,
  ProductRecord,
  ServiceRecord,
  SiteContentRecord,
} from "../src/types/records";
import type {
  DownloadRequestSubmission,
  EnquirySubmission,
} from "../src/types/submissions";
import type { FilterQuery, Model } from "mongoose";

type LegacyStore = {
  version: 1;
  enquiries: EnquiryRecord[];
  products: ProductRecord[];
  downloadRequests: DownloadRequestRecord[];
  admins: AdminRecord[];
  services: ServiceRecord[];
  siteContent: SiteContentRecord | null;
};

class ImportStageError extends Error {
  constructor(
    readonly stage: string,
    readonly code: number | string,
  ) {
    super(`Could not import legacy ${stage}.`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseLegacyStore(value: unknown): LegacyStore {
  if (!isRecord(value) || value.version !== 1) {
    throw new Error("The legacy local data file has an unsupported format.");
  }

  for (const key of [
    "enquiries",
    "products",
    "downloadRequests",
    "admins",
    "services",
  ]) {
    if (!Array.isArray(value[key])) {
      throw new Error(`The legacy local data collection "${key}" is invalid.`);
    }
  }
  if (value.siteContent !== null && !isRecord(value.siteContent)) {
    throw new Error("The legacy local site content record is invalid.");
  }

  return value as unknown as LegacyStore;
}

async function insertIfMissing<T>(
  model: Model<T>,
  filter: FilterQuery<T>,
  record: T,
): Promise<number> {
  if (await model.exists(filter)) {
    return 0;
  }
  await model.create(record);
  return 1;
}

async function insertManyIfMissing<T>(
  model: Model<T>,
  records: T[],
  filterFor: (record: T) => FilterQuery<T>,
): Promise<number> {
  let inserted = 0;
  for (const record of records) {
    inserted += await insertIfMissing(model, filterFor(record), record);
  }
  return inserted;
}

async function importStage<T>(
  name: string,
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (typeof error.code === "number" || typeof error.code === "string")
        ? error.code
        : "unknown";
    throw new ImportStageError(name, code);
  }
}

function migrateContactStatus(status: unknown): EnquiryStatus {
  const statuses: Record<string, EnquiryStatus> = {
    new: "new",
    contacted: "in_progress",
    "in-progress": "in_progress",
    in_progress: "in_progress",
    completed: "converted",
    converted: "converted",
    rejected: "closed",
    closed: "closed",
  };
  if (typeof status !== "string" || !statuses[status]) {
    throw new Error("A legacy contact has an unsupported status.");
  }
  return statuses[status];
}

async function migrateLegacyContactRecords(): Promise<number> {
  const collection = mongoose.connection.collection(
    ContactModel.collection.collectionName,
  );
  const missingIds = await collection
    .find(
      { $or: [{ id: { $exists: false } }, { id: null }] },
      { projection: { _id: 1, status: 1 } },
    )
    .toArray();
  let assigned = 0;
  for (const item of missingIds) {
    const result = await collection.updateOne(
      {
        _id: item._id,
        $or: [{ id: { $exists: false } }, { id: null }],
      },
      {
        $set: {
          id: createRecordId(),
          status: migrateContactStatus(item.status),
        },
      },
    );
    assigned += result.modifiedCount;
  }
  return assigned;
}

async function createMongoIndexes() {
  await Promise.all(
    [
      AdminModel,
      AdminSessionModel,
      ContactModel,
      DownloadRequestModel,
      EnquiryModel,
      NewsletterModel,
      ProductModel,
      RateLimitModel,
      ServiceModel,
      SiteContentModel,
    ].map((model) => model.createIndexes()),
  );
}

async function main() {
  loadEnvConfig(process.cwd());
  try {
    const uri =
      process.env.MONGODB_URI?.trim() || process.env.MONGODB_URL?.trim();
    if (!uri) {
      throw new Error("MONGODB_URI must be configured before migrating data.");
    }
    await mongoose.connect(uri, {
      autoIndex: false,
      serverSelectionTimeoutMS: 10000,
    });
    const legacyContactIdsAssigned = await migrateLegacyContactRecords();
    await createMongoIndexes();

    let legacy: LegacyStore;
    try {
      legacy = parseLegacyStore(
        JSON.parse(await readFile(".local-data/store.json", "utf8")) as unknown,
      );
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        console.info("No legacy local data file found; nothing to migrate.");
        return;
      }
      throw error;
    }

    const enquiries: EnquirySubmission[] = legacy.enquiries.map((item) => ({
      id: item._id,
      name: item.name,
      email: item.email,
      phone: item.phone,
      company: item.company,
      service: item.service,
      message: item.message,
      status: item.status,
      createdAt: item.createdAt,
    }));
    const downloads: DownloadRequestSubmission[] =
      legacy.downloadRequests.map((item) => ({
        id: item._id,
        name: item.name,
        email: item.email,
        phone: item.phone,
        company: item.company,
        productId: item.productId,
        createdAt: item.createdAt,
      }));
    const siteContent = legacy.siteContent;
    const imported = {
        legacyContactIdsAssigned,
        admins: await importStage("admins", () =>
          insertManyIfMissing(
            AdminModel,
            legacy.admins,
            (item) => ({ email: item.email }),
          ),
      ),
        enquiries: await importStage("enquiries", () =>
          insertManyIfMissing(
            EnquiryModel,
            enquiries,
            (item) => ({ id: item.id }),
          ),
      ),
        downloads: await importStage("downloads", () =>
          insertManyIfMissing(
            DownloadRequestModel,
            downloads,
            (item) => ({ id: item.id }),
          ),
      ),
        products: await importStage("products", () =>
          insertManyIfMissing(
            ProductModel,
            legacy.products,
            (item) => ({ name: item.name }),
          ),
      ),
        services: await importStage("services", () =>
          insertManyIfMissing(
            ServiceModel,
            legacy.services,
            (item) => ({ slug: item.slug }),
          ),
      ),
        siteContent: siteContent
          ? await importStage("site content", () =>
              insertIfMissing(
                SiteContentModel,
                { _id: siteContent._id },
                siteContent,
              ),
            )
        : 0,
    };

    console.info("Local data migration completed.", imported);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  if (error instanceof ImportStageError) {
    console.error("Local data migration failed.", {
      stage: error.stage,
      code: error.code,
    });
  } else {
    console.error(
      "Local data migration failed.",
      error instanceof Error ? error.name : "Unknown error",
    );
  }
  process.exitCode = 1;
});
