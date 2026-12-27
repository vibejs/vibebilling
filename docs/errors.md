# Error codes

These codes belong to `@usevibejs/billing`. The `VIBE` series belongs to the vibe.js monorepo and is not used here.

| Code                           | Meaning                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------- |
| `BILLING_INVALID_CONFIG`       | Thrown when a secret, another option, or a name is missing or is not usable. |
| `BILLING_INVALID_CHECKOUT`     | Thrown when the price is missing, or a return URL has no allowed origin.     |
| `BILLING_CHECKOUT_FAILED`      | Thrown when Stripe rejects the session or returns no id and url.             |
| `BILLING_SIGNATURE_INVALID`    | HTTP 400 when the webhook signature, timestamp, or payload is not valid.     |
| `BILLING_EVENT_UNHANDLED`      | Thrown when a Stripe event has no listener. The webhook route answers 500.   |
| `BILLING_EVENT_RUNNING`        | HTTP 409 when an event arrives again while a listener still works on it.     |
| `BILLING_ENTITLEMENT_REQUIRED` | HTTP 403 when the application provider denies the entitlement.               |
