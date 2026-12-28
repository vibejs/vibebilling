# Vibe Billing

**Stripe Checkout sessions, signed webhooks, and entitlement guards for vibe.js.**

> **Experimental.** For now this library only gets security fixes, fixes for data loss, and support for new vibe.js versions.

The package name is `@usevibejs/billing`.

## Install

> **Not on npm yet.** The first version comes with vibe.js 0.2, and the commands below work from then on.

```bash
pnpm add @usevibejs/billing @usevibejs/server @usevibejs/contract
```

## Quick start

`BillingModule.forRoot` creates Checkout sessions and verifies Stripe webhooks. Listeners are typed by event name. `RequireEntitlement` reads the application's `ENTITLEMENTS` provider. It does not grant access by itself and it is not an auth guard.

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

## Webhook events

Add listeners in the constructor of a provider. Each one has a name:

```ts
inject(BILLING).on("invoice.paid", "grant-credits", async (event) => {
  await credits.grant(event.data.object.customer);
});
```

- Stripe sends an event again for up to three days, until the route answers with a success. A listener that finished an event does not run for it again, also when another listener of the event failed. The library remembers a listener by its name, so do not rename it.
- An event without a listener is an error: the route answers 500 and the log names the event. Let the endpoint in Stripe send only the events that the app handles.
- When an event arrives again while a listener still works on it, the route answers 409, and Stripe sends the event later.

By default the process remembers the last 1000 finished runs in memory. After a restart, or on a second server, a listener would run again. Give `BillingModule.forRoot()` an `eventStore` that keeps them in a table:

```sql
CREATE TABLE billing_events (
  key TEXT PRIMARY KEY,
  started_at BIGINT NOT NULL,
  finished BOOLEAN NOT NULL DEFAULT FALSE
);
```

```ts
const eventStore: EventStore = {
  async start(key) {
    const now = Date.now();
    // After ten minutes the server that started the listener counts as stopped.
    const started = await query(
      `INSERT INTO billing_events (key, started_at) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET started_at = excluded.started_at
       WHERE NOT billing_events.finished AND billing_events.started_at < $3
       RETURNING key`,
      [key, now, now - 10 * 60_000],
    );
    if (started.length > 0) return "started";
    const rows = await query("SELECT finished FROM billing_events WHERE key = $1", [key]);
    return rows[0]?.finished ? "finished" : "running";
  },
  async finish(key) {
    await query("UPDATE billing_events SET finished = TRUE WHERE key = $1", [key]);
  },
  async release(key) {
    await query("DELETE FROM billing_events WHERE key = $1", [key]);
  },
};
```

`query` runs a statement of PostgreSQL or SQLite and returns the rows. Rows older than 30 days can be deleted.

A server can stop after the work of a listener and before `finish`. The listener then runs again, so a listener that gives something away needs a check of its own, such as a unique key on the invoice id.

## Error codes

See [docs/errors.md](docs/errors.md).

## Local development

```bash
pnpm install
pnpm check
```

`pnpm check` formats, lints, typechecks, and runs tests at 100% per-file coverage.

## Releases

Releases use changesets. A maintainer runs the Release workflow from main. Only the first version is published by hand, because npm accepts a trusted publisher only for a package that exists.

## License

MIT. See [LICENSE](LICENSE) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
