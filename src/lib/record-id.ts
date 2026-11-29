import { randomBytes } from "node:crypto";

export function createRecordId(): string {
  return randomBytes(12).toString("hex");
}

export function isRecordId(value: string): boolean {
  return /^[a-f\d]{24}$/i.test(value);
}
