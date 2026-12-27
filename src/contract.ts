import { defineContract, post } from "@usevibejs/contract";
import * as v from "valibot";
import { BILLING_EVENT_RUNNING, BILLING_SIGNATURE_INVALID } from "./errors.ts";

/** `POST /billing/webhook` reads the raw body. The route has no JSON schema so the signature bytes stay intact. */
export const billingWebhook = defineContract("/billing/webhook", {
  receive: post("/", {
    // Stripe has no session. The signature of the body says who sent it.
    access: "public",
    invalidates: [],
    response: v.object({ received: v.literal(true) }),
    errors: { [BILLING_SIGNATURE_INVALID]: 400, [BILLING_EVENT_RUNNING]: 409 },
  }),
});
