import "server-only";

import { randomUUID } from "node:crypto";
import { connectToDatabase } from "@/lib/mongodb";
import { findProductById } from "@/lib/data-store";
import { hasPrivateProductFiles } from "@/lib/product-files";
import {
  DemoPurchaseModel,
  type DemoPurchaseRecord,
  type DemoPurchaseStatus,
} from "@/models/demo-purchase";

export type PublicDemoPurchase = Pick<
  DemoPurchaseRecord,
  "transactionId" | "productId" | "amountPaise" | "currency" | "mode" | "status"
>;

export class DemoPurchaseStartError extends Error {
  constructor(
    public readonly kind:
      | "not-found"
      | "price-unavailable"
      | "files-unavailable"
      | "pending-conflict",
  ) {
    super(kind);
    this.name = "DemoPurchaseStartError";
  }
}

async function findSessionPurchase(
  sessionHash: string,
  productId: string,
  status: DemoPurchaseStatus,
) {
  return DemoPurchaseModel.findOne({
    sessionHash,
    productId,
    status,
  })
    .sort({ createdAt: -1 })
    .lean()
    .exec();
}

export async function beginDemoPurchase(
  sessionHash: string,
  productId: string,
): Promise<PublicDemoPurchase> {
  await connectToDatabase();
  await DemoPurchaseModel.init();

  const product = await findProductById(productId);
  if (!product || !product.isActive) {
    throw new DemoPurchaseStartError("not-found");
  }
  const amountPaise = product.pricePaise ?? null;
  if (!amountPaise || amountPaise < 1) {
    throw new DemoPurchaseStartError("price-unavailable");
  }
  if (!hasPrivateProductFiles(product)) {
    throw new DemoPurchaseStartError("files-unavailable");
  }

  const completed = await findSessionPurchase(
    sessionHash,
    productId,
    "succeeded",
  );
  if (completed) {
    return completed;
  }

  const pending = await findSessionPurchase(sessionHash, productId, "pending");
  if (pending) {
    return pending;
  }

  await DemoPurchaseModel.updateOne(
    { sessionHash, status: "pending" },
    { $set: { status: "failed", updatedAt: new Date() } },
  ).exec();

  try {
    return await DemoPurchaseModel.create({
      transactionId: `demo_${randomUUID()}`,
      offerId: product._id,
      productId: product._id,
      amountPaise,
      currency: "INR",
      mode: "DEMO",
      status: "pending",
      sessionHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).then((purchase) => purchase.toObject());
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      const concurrent = await findSessionPurchase(
        sessionHash,
        productId,
        "pending",
      );
      if (concurrent) {
        return concurrent;
      }
      throw new DemoPurchaseStartError("pending-conflict");
    }
    throw error;
  }
}

export async function completeDemoPurchase(
  transactionId: string,
  sessionHash: string,
  result: "success" | "failure",
): Promise<
  | { kind: "completed"; purchase: PublicDemoPurchase }
  | { kind: "not-found" }
  | { kind: "conflict" }
> {
  await connectToDatabase();
  await DemoPurchaseModel.init();
  const status: DemoPurchaseStatus =
    result === "success" ? "succeeded" : "failed";
  const purchase = await DemoPurchaseModel.findOneAndUpdate(
    {
      transactionId,
      sessionHash,
      status: "pending",
    },
    { $set: { status, updatedAt: new Date() } },
    { new: true },
  )
    .lean()
    .exec();

  if (purchase) {
    return { kind: "completed", purchase };
  }

  const existing = await DemoPurchaseModel.findOne({
    transactionId,
    sessionHash,
  })
    .lean()
    .exec();

  if (!existing) {
    return { kind: "not-found" };
  }
  if (existing.status !== status) {
    return { kind: "conflict" };
  }
  return { kind: "completed", purchase: existing };
}

export async function hasSuccessfulDemoPurchase(
  sessionHash: string,
  productId: string,
): Promise<boolean> {
  await connectToDatabase();
  await DemoPurchaseModel.init();
  return Boolean(
    await DemoPurchaseModel.exists({
      sessionHash,
      productId,
      mode: "DEMO",
      status: "succeeded",
    }),
  );
}
