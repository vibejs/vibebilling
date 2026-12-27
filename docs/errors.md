# Error codes

These codes belong to `@usevibejs/billing`. The `VIBE` codes belong to vibe.js. An error that stops the start of the app is the `cause` of the error that vibe.js prints.

## `BILLING_INVALID_CONFIG`

An option or a name is missing or wrong. The message says which one.

- `secretKey` and `webhookSecret` must not be empty. A missing environment variable often leaves the string empty.
- `toleranceSec` is a number of seconds, at least 0.
- Each entry of `origins` is an origin without a path, such as `https://app.example`.
- `billing.on(type, name, listener)` needs a `name` that no other listener of this event has.
- `RequireEntitlement(name)` needs a name.

## `BILLING_INVALID_CHECKOUT`

Checkout has no price, or a return URL is not allowed. No request went to Stripe.

- Pass the ID of a Stripe price as `price`.
- Add the origin of `successUrl` and `cancelUrl` to the option `origins`. Do not add an origin that comes from a request.

## `BILLING_CHECKOUT_FAILED`

Stripe did not create the Checkout session. It rejected the request, or the answer had no id and URL.

- Look up the status of the message in the request log of the Stripe dashboard.
- Check that the price exists in the same mode, test or live, as the secret key.

## `BILLING_SIGNATURE_INVALID`

The webhook route answered 400. The signature is missing or wrong or too old, or the body is no Stripe event.

- `webhookSecret` is the signing secret of this endpoint. The Stripe CLI has a secret of its own.
- Pass the body to `verify()` as Stripe sent it. Parsed and printed JSON has another signature.
- Correct the clock of the server when the message names the tolerance.

## `BILLING_EVENT_UNHANDLED`

A Stripe event has no listener. The webhook route answered 500, and Stripe sends the event again.

- Add a listener with `billing.on(type, name, listener)` in the constructor of a provider.
- Remove event types that the application does not need from the endpoint in Stripe.

## `BILLING_EVENT_RUNNING`

An event arrived again while a listener still works on it. The webhook route answered 409, and Stripe sends the event again later.

- Nothing to do when the first run finishes. The next delivery then answers 200.
- Keep a listener short. Start a job for work that takes longer than a few seconds.

## `BILLING_ENTITLEMENT_REQUIRED`

The request does not have the entitlement that `RequireEntitlement()` asks for. The route answered 403.

- Return `true` from `allows()` of the `ENTITLEMENTS` provider for a customer who may use the route.
- Declare the code in `errors` of the route, so that the client can offer an upgrade.
