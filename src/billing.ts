import { createCheckoutSession, type CheckoutInput } from "./checkout.ts";
import type { BillingEventMap, StripeEvent } from "./event.ts";
import { verifyStripeSignature } from "./signature.ts";

type Listener = (event: StripeEvent) => void | Promise<void>;

// shortcut: memory only, so a restart or a second instance runs a retried event's listeners again;
// add a pluggable store when an app runs more than one instance.
const REMEMBERED_EVENTS = 1000;

export interface BillingOptions {
  readonly secretKey: string;
  readonly webhookSecret: string;
  /** The origins that a success or cancel URL may have. `createCheckoutSession` needs them. */
  readonly origins?: readonly string[];
  readonly fetch?: typeof fetch;
  readonly toleranceSec?: number;
}

/** Checkout sessions and typed Stripe event listeners. */
export class Billing {
  private readonly secretKey: string;
  private readonly webhookSecret: string;
  private readonly origins: readonly string[] | undefined;
  private readonly fetchImpl: typeof fetch | undefined;
  private readonly toleranceSec: number | undefined;
  private readonly listeners = new Map<string, Set<Listener>>();
  /** For each recent event id, the listeners that finished it. */
  private readonly finished = new Map<string, Set<Listener>>();

  constructor(options: BillingOptions) {
    this.secretKey = options.secretKey;
    this.webhookSecret = options.webhookSecret;
    this.origins = options.origins;
    this.fetchImpl = options.fetch;
    this.toleranceSec = options.toleranceSec;
  }

  on<K extends keyof BillingEventMap>(
    type: K,
    listener: (event: StripeEvent<K, BillingEventMap[K]>) => void | Promise<void>,
  ): () => void;
  on(type: string, listener: (event: StripeEvent) => void | Promise<void>): () => void;
  on(type: string, listener: Listener): () => void {
    const set = this.listeners.get(type) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(type, set);
    return () => {
      set.delete(listener);
    };
  }

  createCheckoutSession(input: CheckoutInput): Promise<{ id: string; url: string }> {
    return createCheckoutSession({
      secretKey: this.secretKey,
      origins: this.origins,
      input,
      fetch: this.fetchImpl,
    });
  }

  verify(payload: string, header: string | null, now?: number): StripeEvent {
    return verifyStripeSignature({
      payload,
      header,
      secret: this.webhookSecret,
      toleranceSec: this.toleranceSec,
      now,
    });
  }

  /**
   * Runs the listeners for `event` in order. Stripe redelivers an event after a failure or a
   * timeout, so a listener that already finished this event id is skipped.
   */
  async publish(event: StripeEvent): Promise<void> {
    const listeners = this.listeners.get(event.type);
    if (listeners === undefined) return;
    let finished = this.finished.get(event.id);
    if (finished === undefined) {
      finished = new Set<Listener>();
      this.finished.set(event.id, finished);
      if (this.finished.size > REMEMBERED_EVENTS) {
        this.finished.delete(this.finished.keys().next().value as string);
      }
    }
    for (const listener of listeners) {
      if (finished.has(listener)) continue;
      await listener(event);
      finished.add(listener);
    }
  }
}
