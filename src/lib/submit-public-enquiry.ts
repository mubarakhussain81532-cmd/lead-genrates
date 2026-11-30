import "server-only";

import { apiError, apiSuccess } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import { getSmtpEnv } from "@/lib/env";
import {
  sendCustomerEnquiryConfirmation,
  sendEnquiryNotification,
} from "@/lib/enquiry-email";
import { parseJson } from "@/lib/parse-json";
import { createSubmissionRecord } from "@/lib/data-store";
import { createRecordId } from "@/lib/record-id";
import type { EnquirySubmission } from "@/types/submissions";
import { enquirySchema } from "@/utils/enquiry-schema";
import type { SubmissionCollectionName } from "@/types/submissions";

function logEmailFailure(emailType: string, error: unknown) {
  const errorCode =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
      ? error.code
      : "UNKNOWN";
  console.error(
    `${emailType} delivery failed after the enquiry was saved (code: ${errorCode}).`,
  );
}

export async function submitPublicEnquiry(
  request: Request,
  collection: Extract<SubmissionCollectionName, "contact" | "enquiries">,
) {
  try {
    const limited = await enforceRateLimit(
      request,
      `${collection}-create`,
      5,
      15 * 60 * 1000,
    );
    if (limited) {
      return limited;
    }

    const parsed = await parseJson(request, enquirySchema);
    if (!parsed.ok) {
      return parsed.response;
    }

    const enquiry: EnquirySubmission = {
      id: createRecordId(),
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      phone: parsed.data.phone,
      company: parsed.data.company,
      service: parsed.data.service,
      message: parsed.data.message,
      status: "new",
      createdAt: new Date(),
    };
    await createSubmissionRecord(collection, enquiry);

    let emailNotificationSent = false;
    let smtp: ReturnType<typeof getSmtpEnv> | null = null;
    try {
      smtp = getSmtpEnv();
    } catch (error) {
      logEmailFailure("SMTP configuration", error);
    }

    if (smtp) {
      try {
        await sendEnquiryNotification(enquiry, smtp);
        emailNotificationSent = true;
      } catch (error) {
        logEmailFailure("Admin notification", error);
      }

      try {
        await sendCustomerEnquiryConfirmation(enquiry, smtp);
      } catch (error) {
        logEmailFailure("Customer confirmation", error);
      }
    }

    return apiSuccess(
      {
        message: emailNotificationSent
          ? "Thank you. Your enquiry has been received."
          : "Your enquiry was received, but email notification is delayed. Our team will follow up.",
        enquiryId: enquiry.id,
        emailNotificationSent,
      },
      201,
    );
  } catch (error) {
    console.error(`POST /api/${collection} failed`, error);
    return apiError("Unable to submit your enquiry right now.", 503);
  }
}
