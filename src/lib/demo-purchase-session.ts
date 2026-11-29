import "server-only";

import { createHash, randomBytes } from "node:crypto";

const sessionDurationSeconds = 8 * 60 * 60;

export function demoPurchaseCookieName(): string {
  return process.env.NODE_ENV === "production"
    ? "__Host-ecore_demo_purchase"
    : "ecore_demo_purchase";
}

export function getDemoPurchaseSessionToken(
  request: Request,
): string | undefined {
  const cookieName = demoPurchaseCookieName();
  const token = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);

  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

export function createDemoPurchaseSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashDemoPurchaseSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function getDemoPurchaseSessionHash(
  request: Request,
): string | undefined {
  const token = getDemoPurchaseSessionToken(request);
  return token ? hashDemoPurchaseSessionToken(token) : undefined;
}

export function demoPurchaseSessionCookie(token: string): string {
  const flags = [
    `${demoPurchaseCookieName()}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${sessionDurationSeconds}`,
  ];
  if (process.env.NODE_ENV === "production") {
    flags.push("Secure");
  }
  return flags.join("; ");
}
