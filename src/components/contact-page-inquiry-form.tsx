"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { z } from "zod";

export const enquiryServices = [
  "B2B Marketing Database",
  "Lead Generation",
  "Data Conversion",
  "Data Enhancement",
  "Back Office Support",
  "Sales Process Support",
  "Inbound & Outbound Campaigns",
  "Other",
] as const;

// Frontend validation schema
const enquirySchema = z.object({
  name: z.string().min(3, "Name must contain at least 3 characters"),
  company: z.string().optional(),
  email: z.string().email("Please enter a valid email"),
  phone: z.string().min(10, "Enter a valid phone number"),
  service: z.enum(enquiryServices, {
    error: "Please select a service",
  }),
  message: z.string().min(10, "Message must contain at least 10 characters"),
});

type EnquiryFormData = z.infer<typeof enquirySchema>;

/* ---------- UI helpers (presentation only) ---------- */

const inputBase =
  "peer block w-full rounded-xl border bg-white py-3 pl-11 pr-4 text-[15px] text-slate-900 " +
  "placeholder:text-slate-400 shadow-sm transition " +
  "focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-600/15 focus:border-teal-600";

const borderOk = "border-slate-300 hover:border-slate-400";
const borderErr =
  "border-rose-400 focus:border-rose-500 focus-visible:ring-rose-500/15";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      {children}
    </svg>
  );
}

function Field({
  id,
  label,
  required,
  error,
  icon,
  alignTop,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  icon: ReactNode;
  alignTop?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 flex items-center gap-1 text-sm font-semibold text-slate-800"
      >
        {label}
        {required && (
          <span className="text-teal-700" aria-hidden="true">
            *
          </span>
        )}
        {!required && (
          <span className="text-xs font-normal text-slate-500">(optional)</span>
        )}
      </label>

      <div className="relative">
        <span
          className={`pointer-events-none absolute left-3.5 text-slate-400 transition peer-focus:text-teal-700 ${
            alignTop ? "top-3.5" : "top-1/2 -translate-y-1/2"
          }`}
        >
          {icon}
        </span>
        {children}
      </div>

      {error && (
        <p
          id={`${id}-error`}
          className="mt-1.5 flex items-start gap-1.5 text-sm text-rose-600"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="mt-0.5 h-4 w-4 shrink-0"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm-.75-11.5a.75.75 0 011.5 0v4a.75.75 0 01-1.5 0v-4zm.75 7a1 1 0 100-2 1 1 0 000 2z"
              clipRule="evenodd"
            />
          </svg>
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------- Component ---------- */

export default function ContactPageInquiryForm() {
  const [serverMessage, setServerMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryFormData>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      name: "",
      company: "",
      email: "",
      phone: "",
      service: undefined,
      message: "",
    },
  });

  const onSubmit = async (data: EnquiryFormData) => {
    try {
      setServerMessage("");
      setIsSuccess(false);

      const response = await axios.post("/api/contact", data);

      setServerMessage(response.data.message);
      setIsSuccess(true);

      reset();
    } catch (error) {
      if (axios.isAxiosError(error)) {
        setServerMessage(
          error.response?.data?.error ||
            error.response?.data?.message ||
            "Something went wrong. Please try again."
        );
      } else {
        setServerMessage("An unexpected error occurred.");
      }

      setIsSuccess(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
        {/* Header band */}
        <div className="relative isolate overflow-hidden bg-slate-900 px-6 py-7 sm:px-10 sm:py-9">
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-20 -z-10 h-56 w-56 rounded-full bg-teal-500/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-24 left-10 -z-10 h-48 w-48 rounded-full bg-amber-400/15 blur-3xl"
          />
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Tell us what you need
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
            Share a few details about your project and our team will get back to you with next steps.
          </p>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-5 px-6 py-7 sm:px-10 sm:py-9"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            {/* Full Name */}
            <Field
              id="name"
              label="Full name"
              required
              error={errors.name?.message}
              icon={
                <Icon>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 20c0-3.3 3.6-6 8-6s8 2.7 8 6" />
                </Icon>
              }
            >
              <input
                id="name"
                {...register("name")}
                type="text"
                autoComplete="name"
                placeholder="Enter your full name"
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "name-error" : undefined}
                className={`${inputBase} ${errors.name ? borderErr : borderOk}`}
              />
            </Field>

            {/* Company */}
            <Field
              id="company"
              label="Company name"
              error={errors.company?.message}
              icon={
                <Icon>
                  <rect x="4" y="3" width="16" height="18" rx="2" />
                  <path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4" />
                </Icon>
              }
            >
              <input
                id="company"
                {...register("company")}
                type="text"
                autoComplete="organization"
                placeholder="Enter company name"
                className={`${inputBase} ${errors.company ? borderErr : borderOk}`}
              />
            </Field>

            {/* Email */}
            <Field
              id="email"
              label="Email"
              required
              error={errors.email?.message}
              icon={
                <Icon>
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </Icon>
              }
            >
              <input
                id="email"
                {...register("email")}
                type="email"
                autoComplete="email"
                placeholder="Enter your email"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "email-error" : undefined}
                className={`${inputBase} ${errors.email ? borderErr : borderOk}`}
              />
            </Field>

            {/* Phone */}
            <Field
              id="phone"
              label="Phone"
              required
              error={errors.phone?.message}
              icon={
                <Icon>
                  <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
                </Icon>
              }
            >
              <input
                id="phone"
                {...register("phone")}
                type="tel"
                autoComplete="tel"
                placeholder="Enter your phone number"
                aria-invalid={!!errors.phone}
                aria-describedby={errors.phone ? "phone-error" : undefined}
                className={`${inputBase} ${errors.phone ? borderErr : borderOk}`}
              />
            </Field>
          </div>

          {/* Service */}
          <Field
            id="service"
            label="Interested service"
            required
            error={errors.service?.message}
            icon={
              <Icon>
                <path d="M4 7h16M4 12h16M4 17h10" />
              </Icon>
            }
          >
            <select
              id="service"
              {...register("service")}
              defaultValue=""
              aria-invalid={!!errors.service}
              aria-describedby={errors.service ? "service-error" : undefined}
              className={`${inputBase} appearance-none pr-11 ${
                errors.service ? borderErr : borderOk
              }`}
            >
              <option value="" disabled>
                Select a service
              </option>

              {enquiryServices.map((service) => (
                <option key={service} value={service}>
                  {service}
                </option>
              ))}
            </select>
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
            >
              <path
                fillRule="evenodd"
                d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                clipRule="evenodd"
              />
            </svg>
          </Field>

          {/* Message */}
          <Field
            id="message"
            label="Message"
            required
            alignTop
            error={errors.message?.message}
            icon={
              <Icon>
                <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
              </Icon>
            }
          >
            <textarea
              id="message"
              {...register("message")}
              rows={5}
              placeholder="Tell us about your requirements"
              aria-invalid={!!errors.message}
              aria-describedby={errors.message ? "message-error" : undefined}
              className={`${inputBase} resize-y ${
                errors.message ? borderErr : borderOk
              }`}
            />
          </Field>

          {/* Server Response */}
          {serverMessage && (
            <div
              role="status"
              aria-live="polite"
              className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
                isSuccess
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="mt-0.5 h-5 w-5 shrink-0"
              >
                {isSuccess ? (
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.7-9.3a1 1 0 00-1.4-1.4L9 10.6 7.7 9.3a1 1 0 10-1.4 1.4l2 2a1 1 0 001.4 0l4-4z"
                    clipRule="evenodd"
                  />
                ) : (
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm-.75-11.5a.75.75 0 011.5 0v4a.75.75 0 01-1.5 0v-4zm.75 7a1 1 0 100-2 1 1 0 000 2z"
                    clipRule="evenodd"
                  />
                )}
              </svg>
              <span>{serverMessage}</span>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-teal-900/20 transition hover:bg-teal-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-600/30 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-5 w-5 motion-safe:animate-spin"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="9"
                    stroke="currentColor"
                    strokeOpacity="0.3"
                    strokeWidth="3"
                  />
                  <path
                    d="M21 12a9 9 0 0 0-9-9"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
                Sending...
              </>
            ) : (
              <>
                Send Enquiry
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="h-5 w-5 transition group-hover:translate-x-0.5"
                >
                  <path d="M3.4 3.2a.75.75 0 01.8-.1l13 6.5a.75.75 0 010 1.34l-13 6.5a.75.75 0 01-1.04-.9L4.9 10 3.16 4.46a.75.75 0 01.24-1.26zM6.3 10.75l-1.3 4.1L15 10 5 5.15l1.3 4.1H11a.75.75 0 010 1.5H6.3z" />
                </svg>
              </>
            )}
          </button>

          <p className="text-center text-xs text-slate-500">
            Fields marked * are required. We only use your details to respond to this enquiry.
          </p>
        </form>
      </div>
    </div>
  );
}