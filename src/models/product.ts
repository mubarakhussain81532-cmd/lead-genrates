import { model, models, Schema, type Model } from "mongoose";
import type { ProductFileRecord, ProductRecord } from "@/types/records";

const productFileSchema = new Schema<ProductFileRecord>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    url: { type: String, required: true },
    contentType: { type: String },
    size: { type: Number },
    uploadedAt: { type: Date },
    approvedSample: { type: Boolean, required: true, default: false },
  },
  { _id: false },
);

const productSchema = new Schema<ProductRecord>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: { type: String, required: true },
    image: { type: String, required: true },
    sampleFile: { type: String, default: null },
    files: { type: [productFileSchema], default: [] },
    sampleFiles: { type: [productFileSchema], default: [] },
    overview: { type: String, default: "" },
    totalRecords: { type: Number, min: 0, default: null },
    dataCoverage: { type: String, default: "" },
    availableFields: { type: [String], default: [] },
    benefits: { type: [String], default: [] },
    useCases: { type: [String], default: [] },
    pricePaise: { type: Number, min: 1, default: null },
    originalPricePaise: { type: Number, min: 1, default: null },
    isActive: { type: Boolean, required: true, default: true },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false },
);

productSchema.index({ name: 1 }, { unique: true });
productSchema.index({ isActive: 1, createdAt: -1 });

export const ProductModel =
  (models.Product as Model<ProductRecord> | undefined) ??
  model<ProductRecord>("Product", productSchema, "products");
