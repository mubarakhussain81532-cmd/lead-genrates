import { model, models, Schema, type Model } from "mongoose";

export type DemoPurchaseStatus = "pending" | "succeeded" | "failed";

export type DemoPurchaseRecord = {
  transactionId: string;
  offerId: string;
  productId: string;
  amountPaise: number;
  currency: "INR";
  mode: "DEMO";
  status: DemoPurchaseStatus;
  sessionHash: string;
  createdAt: Date;
  updatedAt: Date;
};

const demoPurchaseSchema = new Schema<DemoPurchaseRecord>(
  {
    transactionId: { type: String, required: true, unique: true, immutable: true },
    offerId: { type: String, required: true, immutable: true },
    productId: { type: String, required: true, immutable: true },
    amountPaise: { type: Number, required: true, immutable: true },
    currency: { type: String, required: true, enum: ["INR"], immutable: true },
    mode: { type: String, required: true, enum: ["DEMO"], immutable: true },
    status: {
      type: String,
      required: true,
      enum: ["pending", "succeeded", "failed"],
      default: "pending",
    },
    sessionHash: { type: String, required: true, immutable: true },
    createdAt: { type: Date, required: true, default: Date.now, immutable: true },
    updatedAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false },
);

demoPurchaseSchema.index(
  { sessionHash: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } },
);
demoPurchaseSchema.index({ sessionHash: 1, createdAt: -1 });
demoPurchaseSchema.index({ offerId: 1, status: 1, createdAt: -1 });

export const DemoPurchaseModel =
  (models.DemoPurchase as Model<DemoPurchaseRecord> | undefined) ??
  model<DemoPurchaseRecord>(
    "DemoPurchase",
    demoPurchaseSchema,
    "demoPurchases",
  );
