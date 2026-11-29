
"use client";

import { useState } from "react";
import axios from "axios";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, LoaderCircle } from "lucide-react";
import type { z } from "zod";

import { apiClient } from "@/lib/axios";

import {
  enquirySchema,
  enquiryServices,
  type EnquiryInput,
} from "@/utils/enquiry-schema";

type FormFeedback = {
  kind: "success" | "error";
  message: string;
};
type EnquiryFormValues = z.input<typeof enquirySchema>;

const inputClassName =
  "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#55ad9b] focus:ring-4 focus:ring-[#087f75]/10";

export default function ContactInquiryForm() {
  const [feedback, setFeedback] =
    useState<FormFeedback | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryFormValues, undefined, EnquiryInput>({
    resolver: zodResolver(enquirySchema),

    defaultValues: {
      name: "",
      company: "",
      email: "",
      phone: "",
      service: undefined,
      message: "",
      website: "",
    },
  });

  async function submitEnquiry(data: EnquiryInput) {
    setFeedback(null);

    try {
      const response = await apiClient.post(
        "/contact",
        data
      );

      setFeedback({
        kind: "success",
        message:
          response.data.message ||
          "Your enquiry has been submitted successfully!",
      });

      reset();

    } catch (error) {
      if (axios.isAxiosError(error)) {
        const fieldErrors =
          error.response?.data?.fieldErrors;

        if (fieldErrors) {
          Object.entries(fieldErrors).forEach(
            ([field, messages]) => {
              const message = Array.isArray(messages)
                ? messages[0]
                : undefined;

              if (
                message &&
                [
                  "name",
                  "company",
                  "email",
                  "phone",
                  "service",
                  "message",
                  "website",
                ].includes(field)
              ) {
                setError(
                  field as keyof EnquiryFormValues,
                  {
                    type: "server",
                    message,
                  }
                );
              }
            }
          );
        }

        setFeedback({
          kind: "error",
          message:
            error.response?.data?.error ||
            (error.request
              ? "Server is not responding. Please try again."
              : "Unable to submit your enquiry."),
        });
      } else {
        setFeedback({
          kind: "error",
          message: "Something went wrong. Please try again.",
        });
      }
    }
  }

  return (
    <form
      onSubmit={handleSubmit(submitEnquiry)}
      onChange={() => setFeedback(null)}
      noValidate
      className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_20px_60px_-45px_rgba(10,29,43,0.5)] sm:p-8"
    >
      {/* Heading */}
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.17em] text-[#087f75]">
          Send an enquiry
        </p>

        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
          Tell us what you need.
        </h2>
      </div>

      {/* Honeypot */}
      <div
        className="absolute -left-[10000px] size-px overflow-hidden"
        aria-hidden="true"
      >
        <label htmlFor="enquiry-website">
          Website
        </label>

        <input
          id="enquiry-website"
          tabIndex={-1}
          autoComplete="off"
          {...register("website")}
        />
      </div>

      {/* Form fields */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">

        {/* Full name */}
        <div>
          <label
            htmlFor="enquiry-name"
            className="text-xs font-semibold text-slate-700"
          >
            Full name *
          </label>

          <input
            id="enquiry-name"
            autoComplete="name"
            placeholder="Your name"
            className={inputClassName}
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />

          {errors.name && (
            <p className="mt-1 text-xs text-rose-700" role="alert">
              {errors.name.message}
            </p>
          )}
        </div>

        {/* Company */}
        <div>
          <label
            htmlFor="enquiry-company"
            className="text-xs font-semibold text-slate-700"
          >
            Company name
          </label>

          <input
            id="enquiry-company"
            autoComplete="organization"
            placeholder="Company name"
            className={inputClassName}
            {...register("company")}
          />

          {errors.company && (
            <p className="mt-1 text-xs text-rose-700" role="alert">
              {errors.company.message}
            </p>
          )}
        </div>

        {/* Email */}
        <div>
          <label
            htmlFor="enquiry-email"
            className="text-xs font-semibold text-slate-700"
          >
            Email *
          </label>

          <input
            id="enquiry-email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            className={inputClassName}
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />

          {errors.email && (
            <p className="mt-1 text-xs text-rose-700" role="alert">
              {errors.email.message}
            </p>
          )}
        </div>

        {/* Phone */}
        <div>
          <label
            htmlFor="enquiry-phone"
            className="text-xs font-semibold text-slate-700"
          >
            Phone *
          </label>

          <input
            id="enquiry-phone"
            type="tel"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            className={inputClassName}
            aria-invalid={Boolean(errors.phone)}
            {...register("phone")}
          />

          {errors.phone && (
            <p className="mt-1 text-xs text-rose-700" role="alert">
              {errors.phone.message}
            </p>
          )}
        </div>

        {/* Service */}
        <div className="sm:col-span-2">
          <label
            htmlFor="enquiry-service"
            className="text-xs font-semibold text-slate-700"
          >
            Interested service *
          </label>

          <select
            id="enquiry-service"
            defaultValue=""
            className={inputClassName}
            aria-invalid={Boolean(errors.service)}
            {...register("service")}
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

          {errors.service && (
            <p className="mt-1 text-xs text-rose-700" role="alert">
              {errors.service.message}
            </p>
          )}
        </div>

        {/* Message */}
        <div className="sm:col-span-2">
          <label
            htmlFor="enquiry-message"
            className="text-xs font-semibold text-slate-700"
          >
            Message *
          </label>

          <textarea
            id="enquiry-message"
            rows={4}
            placeholder="Tell us about your audience, locations, and goals."
            className={`${inputClassName} resize-y`}
            aria-invalid={Boolean(errors.message)}
            {...register("message")}
          />

          {errors.message && (
            <p className="mt-1 text-xs text-rose-700" role="alert">
              {errors.message.message}
            </p>
          )}
        </div>
      </div>

      {/* Feedback */}
      {feedback && (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          aria-live={
            feedback.kind === "error"
              ? "assertive"
              : "polite"
          }
          className={`mt-4 rounded-xl px-4 py-3 text-sm ${
            feedback.kind === "error"
              ? "bg-rose-50 text-rose-800"
              : "bg-emerald-50 text-emerald-800"
          }`}
        >
          {feedback.message}
        </p>
      )}

      {/* Submit button */}
      <button
        type="submit"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#087f75] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#05645d] disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
      >
        {isSubmitting ? (
          <>
            Sending enquiry
            <LoaderCircle
              size={16}
              className="animate-spin"
            />
          </>
        ) : (
          <>
            Send enquiry
            <ArrowRight size={15} />
          </>
        )}
      </button>
    </form>
  );
}
