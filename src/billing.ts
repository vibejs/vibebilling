import { createCheckoutSession, type CheckoutInput } from "./checkout.ts";
import {
  BILLING_EVENT_RUNNING,
  BILLING_EVENT_UNHANDLED,
  BILLING_INVALID_CONFIG,
  BillingError,
} from "./errors.ts";
import { memoryEventStore, type EventStore } from "./event-store.ts";
import type { BillingEventMap, StripeEvent } from "./event.ts";
import { verifyStripeSignature } from "./signature.ts";

type Listener = (event: StripeEvent) => void | Promise<void>;

export interface BillingOptions {
  readonly secretKey: string;
  readonly webhookSecret: string;
  /** The origins that a success or cancel URL may have. `createCheckoutSession` needs them. */
  readonly origins?: readonly string[];
  readonly fetch?: typeof fetch;
  readonly toleranceSec?: number;
  /** Default: the memory of this process. Share a store between servers and restarts. */
  readonly eventStore?: EventStore;
}

/** Checkout sessions and typed Stripe event listeners. */
export class Billing {
  private readonly secretKey: string;
  private readonly webhookSecret: string;
  private readonly origins: readonly string[] | undefined;
  private readonly fetchImpl: typeof fetch | undefined;
  private readonly toleranceSec: number | undefined;
  private readonly eventStore: EventStore;
  private readonly listeners = new Map<string, Map<string, Listener>>();

  constructor(options: BillingOptions) {
    this.secretKey = options.secretKey;
    this.webhookSecret = options.webhookSecret;
    this.origins = options.origins;
    this.fetchImpl = options.fetch;
    this.toleranceSec = options.toleranceSec;
    this.eventStore = options.eventStore ?? memoryEventStore();
  }

  /**
   * Adds a listener. The event store remembers it by `name`, so the name must differ from the other
   * listeners of `type` and must stay the same when the code changes.
   */
  on<K extends keyof BillingEventMap>(
    type: K,
    name: string,
    listener: (event: StripeEvent<K, BillingEventMap[K]>) => void | Promise<void>,
  ): () => void;
  on(
    type: string,
    name: string,
    listener: (event: StripeEvent) => void | Promise<void>,
  ): () => void;
  on(type: string, name: string, listener: Listener): () => void {
    const listeners = this.listeners.get(type) ?? new Map<string, Listener>();
    if (name.trim() === "" || listeners.has(name)) {
      throw new BillingError(
        BILLING_INVALID_CONFIG,
        `Each listener of "${type}" needs a name of its own. "${name}" is empty or in use.`,
      );
    }
    listeners.set(name, listener);
    this.listeners.set(type, listeners);
    return () => {
      listeners.delete(name);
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
   * Runs the listeners for `event` in order. Stripe sends an event again after a failure or a
   * timeout, so a listener that already finished this event is skipped. An event without a listener
   * is an error, because Stripe never sends an event again after a success.
   */
  async publish(event: StripeEvent): Promise<void> {
    const listeners = this.listeners.get(event.type);
    if (listeners === undefined || listeners.size === 0) {
      throw new BillingError(
        BILLING_EVENT_UNHANDLED,
        `No listener handles the Stripe event "${event.type}". Add one with billing.on(), or remove the event from the endpoint in Stripe.`,
      );
    }
    for (const [name, listener] of listeners) {
      const key = `${event.id}:${name}`;
      const state = await this.eventStore.start(key);
      if (state === "finished") continue;
      if (state === "running") {
        throw new BillingError(
          BILLING_EVENT_RUNNING,
          `The listener "${name}" still works on the event ${event.id}.`,
        );
      }
      try {
        await listener(event);
      } catch (error) {
        await this.eventStore.release(key);
        throw error;
      }
      await this.eventStore.finish(key);
    }
  }
}
