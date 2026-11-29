import { model, models, Schema, type Model } from "mongoose";
import { enquiryServices, enquiryStatuses } from "@/utils/enquiry-schema";
import type { EnquirySubmission } from "@/types/submissions";

const enquirySchema = new Schema<EnquirySubmission>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    phone: { type: String, required: true, trim: true, maxlength: 25 },
    company: { type: String, required: true, trim: true, maxlength: 120, default: "" },
    service: { type: String, required: true, enum: enquiryServices, trim: true },
    message: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    status: { type: String, enum: enquiryStatuses, required: true, default: "new" },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false },
);

enquirySchema.index({ status: 1, createdAt: -1 });
enquirySchema.index({ email: 1, createdAt: -1 });

const contactSchema = enquirySchema.clone();

export const EnquiryModel =
  (models.Enquiry as Model<EnquirySubmission> | undefined) ??
  model<EnquirySubmission>("Enquiry", enquirySchema, "enquiries");

export const ContactModel =
  (models.ContactSubmission as Model<EnquirySubmission> | undefined) ??
  model<EnquirySubmission>("ContactSubmission", contactSchema, "contacts");
