import { HttpError } from "@usevibejs/server";
import { BILLING_EVENT_RUNNING, BILLING_SIGNATURE_INVALID, BillingError } from "./errors.ts";

const STATUS: Readonly<Record<string, number>> = {
  [BILLING_SIGNATURE_INVALID]: 400,
  [BILLING_EVENT_RUNNING]: 409,
};

/** Maps the errors that the route declares to HTTP errors and lets every other error through. */
export function webhookError(error: unknown): never {
  const status = error instanceof BillingError ? STATUS[error.code] : undefined;
  if (error instanceof BillingError && status !== undefined) {
    throw new HttpError(status, error.code, error.message, { cause: error });
  }
  throw error;
}
