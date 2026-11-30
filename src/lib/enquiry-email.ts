import "server-only";

import nodemailer from "nodemailer";
import { getSiteUrl } from "@/lib/site-url";

type SmtpConfig = ReturnType<typeof import("@/lib/env").getSmtpEnv>;

type EnquiryEmail = {
  id: string;
  name: string;
  email: string;
  phone: string;
  company?: string;
  service: string;
  message: string;
  createdAt: Date;
};

type EmailDetail = {
  label: string;
  value: string;
  href?: string;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return character;
    }
  });
}

function displayValue(value: string | undefined): string {
  const normalized = value?.trim();
  return normalized || "Not provided";
}

function formatSubmissionDate(date: Date): string {
  return `${new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date)} UTC`;
}

function renderDetailsTable(details: EmailDetail[]): string {
  const rows = details
    .map(({ label, value, href }) => {
      const safeValue = escapeHtml(displayValue(value));
      const content = href
        ? `<a href="${escapeHtml(href)}" style="color:#087f75;text-decoration:underline;">${safeValue}</a>`
        : safeValue;

      return `<tr>
        <td style="width:38%;padding:12px 14px;border-bottom:1px solid #e8efed;color:#64748b;font-size:13px;font-weight:600;vertical-align:top;">${escapeHtml(label)}</td>
        <td style="padding:12px 14px;border-bottom:1px solid #e8efed;color:#0f172a;font-size:14px;line-height:1.55;word-break:break-word;vertical-align:top;">${content}</td>
      </tr>`;
    })
    .join("");

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e8efed;border-radius:12px;border-collapse:separate;border-spacing:0;background:#ffffff;">${rows}</table>`;
}

function renderEmailFrame({
  preheader,
  title,
  introduction,
  content,
}: {
  preheader: string;
  title: string;
  introduction: string;
  content: string;
}): string {
  const websiteUrl = getSiteUrl().toString();

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1f6f4;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f6f4;">
      <tr>
        <td align="center" style="padding:24px 12px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:18px;overflow:hidden;">
            <tr>
              <td style="padding:22px 28px;background-color:#0a1d2b;">
                <p style="margin:0;font-size:20px;font-weight:700;letter-spacing:-0.4px;color:#ffffff;">eCore <span style="color:#81dfc7;">Business</span></p>
                <p style="margin:5px 0 0;font-size:10px;font-weight:600;letter-spacing:1.6px;text-transform:uppercase;color:#cbd5e1;">Data for better decisions</p>
              </td>
            </tr>
            <tr>
              <td style="padding:30px 28px 12px;">
                <h1 style="margin:0;color:#0a1d2b;font-size:26px;line-height:1.25;font-weight:700;">${escapeHtml(title)}</h1>
                <p style="margin:12px 0 0;color:#475569;font-size:15px;line-height:1.65;">${escapeHtml(introduction)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px 28px;">${content}</td>
            </tr>
            <tr>
              <td style="padding:20px 28px;background-color:#f8fafc;border-top:1px solid #e8efed;text-align:center;">
                <p style="margin:0;color:#475569;font-size:13px;font-weight:700;">eCore Business</p>
                <p style="margin:5px 0 0;color:#64748b;font-size:12px;line-height:1.6;">Data for better decisions</p>
                <p style="margin:10px 0 0;font-size:12px;"><a href="${escapeHtml(websiteUrl)}" style="color:#087f75;text-decoration:underline;">Visit our website</a></p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function enquiryDetails(enquiry: EnquiryEmail): EmailDetail[] {
  return [
    { label: "Customer Name", value: enquiry.name },
    {
      label: "Email Address",
      value: enquiry.email,
      href: `mailto:${enquiry.email}`,
    },
    { label: "Phone Number", value: enquiry.phone },
    { label: "Company Name", value: displayValue(enquiry.company) },
    { label: "Service / Product", value: enquiry.service },
    { label: "Subject", value: "Not provided" },
    { label: "Enquiry ID", value: enquiry.id },
    {
      label: "Submission Date and Time",
      value: formatSubmissionDate(enquiry.createdAt),
    },
  ];
}

function renderEnquiryMessage(enquiry: EnquiryEmail): string {
  const safeMessage = escapeHtml(enquiry.message).replace(/\r\n?|\n/g, "<br>");

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;background-color:#f7faf9;border-left:4px solid #087f75;border-radius:8px;">
    <tr>
      <td style="padding:16px 18px;">
        <p style="margin:0 0 8px;color:#0a1d2b;font-size:13px;font-weight:700;">Message / Enquiry Details</p>
        <p style="margin:0;color:#334155;font-size:14px;line-height:1.7;word-break:break-word;">${safeMessage}</p>
      </td>
    </tr>
  </table>`;
}

function createTransporter(smtp: SmtpConfig) {
  return nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    requireTLS: smtp.requireTLS,
    auth: {
      user: smtp.user,
      pass: smtp.password,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}

export async function sendEnquiryNotification(
  enquiry: EnquiryEmail,
  smtp: SmtpConfig,
): Promise<void> {
  const safeName = displayValue(enquiry.name)
    .replace(/[\r\n\x00-\x1f\x7f]/g, " ")
    .trim();
  const details = renderDetailsTable(enquiryDetails(enquiry));
  const html = renderEmailFrame({
    preheader: `New enquiry from ${enquiry.name}`,
    title: "New Enquiry Received",
    introduction: "A new enquiry has been submitted through the website.",
    content: `${details}${renderEnquiryMessage(enquiry)}`,
  });

  await createTransporter(smtp).sendMail({
    from: { name: "eCore Business", address: smtp.from },
    to: smtp.notificationTo,
    replyTo: enquiry.email,
    subject: `New Enquiry Received – ${safeName}`,
    html,
    text: [
      "New Enquiry Received",
      "",
      `Customer Name: ${enquiry.name}`,
      `Email Address: ${enquiry.email}`,
      `Phone Number: ${enquiry.phone}`,
      `Company Name: ${displayValue(enquiry.company)}`,
      `Service / Product: ${enquiry.service}`,
      "Subject: Not provided",
      `Enquiry ID: ${enquiry.id}`,
      `Submission Date and Time: ${formatSubmissionDate(enquiry.createdAt)}`,
      "",
      "Message / Enquiry Details:",
      enquiry.message,
    ].join("\n"),
  });
}

export async function sendCustomerEnquiryConfirmation(
  enquiry: EnquiryEmail,
  smtp: SmtpConfig,
): Promise<void> {
  const details = renderDetailsTable(enquiryDetails(enquiry));
  const html = renderEmailFrame({
    preheader: "Your enquiry has been received by our team.",
    title: "Thank You for Your Enquiry",
    introduction: `Dear ${displayValue(enquiry.name)}, thank you for contacting us. We are pleased to confirm that your enquiry has been successfully submitted and received by our team.`,
    content: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;background-color:#eff7f4;border:1px solid #cde5dd;border-radius:12px;">
      <tr>
        <td style="padding:16px 18px;">
          <p style="margin:0;color:#0a1d2b;font-size:14px;font-weight:700;">Our team will review your request and contact you within 24 hours.</p>
        </td>
      </tr>
    </table>
    <h2 style="margin:0 0 12px;color:#0a1d2b;font-size:17px;line-height:1.4;">Your Enquiry Details</h2>
    ${details}
    ${renderEnquiryMessage(enquiry)}
    <p style="margin:20px 0 0;color:#475569;font-size:14px;line-height:1.7;">If you have any additional questions, reply to this email or contact us through our website.</p>
    <p style="margin:18px 0 0;color:#334155;font-size:14px;line-height:1.7;">Best regards,<br><strong>eCore Business Customer Support Team</strong></p>`,
  });

  await createTransporter(smtp).sendMail({
    from: { name: "eCore Business", address: smtp.from },
    to: enquiry.email,
    replyTo: smtp.from,
    subject: "Thank You for Your Enquiry – We Have Received Your Request!",
    html,
    text: [
      `Dear ${displayValue(enquiry.name)},`,
      "",
      "Thank you for contacting us!",
      "",
      "We are pleased to inform you that your enquiry has been successfully submitted and received by our team.",
      "",
      "Our team will review your request and contact you within 24 hours.",
      "",
      "Your Enquiry Details:",
      `Name: ${enquiry.name}`,
      `Email: ${enquiry.email}`,
      `Phone: ${enquiry.phone}`,
      `Company: ${displayValue(enquiry.company)}`,
      `Service / Product: ${enquiry.service}`,
      "Subject: Not provided",
      `Enquiry ID: ${enquiry.id}`,
      `Submission Date and Time: ${formatSubmissionDate(enquiry.createdAt)}`,
      "",
      "Message / Enquiry Details:",
      enquiry.message,
      "",
      "If you have any additional questions, reply to this email or contact us through our website.",
      "",
      "Best regards,",
      "eCore Business Customer Support Team",
    ].join("\n"),
  });
}
