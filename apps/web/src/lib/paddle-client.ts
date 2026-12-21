"use client";

import {
  getPaddlePriceId,
  PADDLE_BILLING,
  type BillingInterval,
  type PaidMonitorPlanTier,
} from "@checkoutlint/shared";

interface PaddleGlobal {
  Initialize: (opts: {
    token: string;
    eventCallback?: (event: { name?: string; data?: Record<string, unknown> }) => void;
  }) => void;
  Checkout: {
    open: (opts: {
      items: Array<{ priceId: string; quantity: number }>;
      customer?: { email: string };
      customData?: Record<string, string>;
      settings?: {
        displayMode?: "overlay" | "inline";
        theme?: "dark" | "light";
        locale?: string;
        successUrl?: string;
      };
    }) => void;
  };
}

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

let paddleLoadPromise: Promise<PaddleGlobal> | null = null;
let paddleInitialized = false;

/**
 * Lazy-loads Paddle.js v2 strictly on explicit user upgrade clicks so public scanner routes
 * remain 100% cookieless and free of third-party scripts.
 */
export function loadPaddleJs(): Promise<PaddleGlobal> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Paddle Checkout can only open in the browser."));
  }
  if (window.Paddle) {
    return Promise.resolve(window.Paddle);
  }
  if (paddleLoadPromise) {
    return paddleLoadPromise;
  }

  paddleLoadPromise = new Promise<PaddleGlobal>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://cdn.paddle.com/paddle/v2/paddle.js"]'
    );
    if (existing && window.Paddle) {
      resolve(window.Paddle);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    script.async = true;
    script.onload = () => {
      if (window.Paddle) {
        resolve(window.Paddle);
      } else {
        paddleLoadPromise = null;
        reject(new Error("Paddle.js loaded but window.Paddle was unavailable."));
      }
    };
    script.onerror = () => {
      paddleLoadPromise = null;
      reject(new Error("Unable to load Paddle Checkout script."));
    };
    document.head.appendChild(script);
  });

  return paddleLoadPromise;
}

export async function openPaddlePlanCheckout(options: {
  plan: PaidMonitorPlanTier;
  interval: BillingInterval;
  userId?: string;
  email?: string;
  onCompleted?: () => void;
}): Promise<void> {
  const paddle = await loadPaddleJs();
  const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN || PADDLE_BILLING.clientToken;

  if (!paddleInitialized) {
    paddle.Initialize({
      token,
      eventCallback: (ev) => {
        if (ev?.name === "checkout.completed") {
          options.onCompleted?.();
        }
      },
    });
    paddleInitialized = true;
  }

  const priceId = getPaddlePriceId(options.plan, options.interval);
  const customData: Record<string, string> = {
    plan_tier: options.plan,
    billing_interval: options.interval,
  };
  if (options.userId) customData.userId = options.userId;
  if (options.email) customData.email = options.email;

  paddle.Checkout.open({
    items: [{ priceId, quantity: 1 }],
    ...(options.email ? { customer: { email: options.email } } : {}),
    customData,
    settings: {
      displayMode: "overlay",
      theme: "dark",
      locale: "en",
      successUrl: `${window.location.origin}/app?upgraded=1`,
    },
  });
}
