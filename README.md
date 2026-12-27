# Vibe Billing

**Stripe Checkout sessions, signed webhooks, and entitlement guards for vibe.js.**

> **Experimental.** For now this library only gets security fixes, fixes for data loss, and support for new vibe.js versions.

The package name is `@usevibejs/billing`.

## Install

```bash
pnpm add @usevibejs/billing @usevibejs/server @usevibejs/contract
```

## Quick start

`BillingModule.forRoot` creates Checkout sessions and verifies Stripe webhooks. Listeners are typed by event name. Stripe redelivers an event when a listener throws; listeners that already finished that event id are skipped. This record lives in memory for the last 1000 events, so after a restart or on a second instance a redelivered event runs its listeners again: keep listeners idempotent. `RequireEntitlement` reads the application's `ENTITLEMENTS` provider. It does not grant access by itself and it is not an auth guard.

```ts
import { BillingModule, RequireEntitlement, ENTITLEMENTS } from "@usevibejs/billing";
import { inject } from "@usevibejs/server";

BillingModule.forRoot(() => {
  const config = inject(AppConfig);
  return {
    secretKey: config.STRIPE_SECRET_KEY,
    webhookSecret: config.STRIPE_WEBHOOK_SECRET,
    origins: [config.APP_ORIGIN],
  };
});
RequireEntitlement("pro");
```

The function runs when the server starts, so loading the modules needs no keys. `AppConfig` is the class from `defineConfig()` of vibe.js, which a global module provides. `forRoot()` also takes the options themselves.

`origins` lists where Stripe may send the customer after the payment, for example `https://app.example`. A Checkout session with another success or cancel URL is refused.

Unit tests verify a fixed HMAC vector. They do not use a live Stripe key.

## Error codes

See [docs/errors.md](docs/errors.md).

## Local development

```bash
pnpm install
pnpm check
```

`pnpm check` formats, lints, typechecks, and runs tests at 100% per-file coverage.

## Releases

Releases use changesets. A maintainer runs the Release workflow from main. Do not publish by hand.

## License

MIT. See [LICENSE](LICENSE) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
