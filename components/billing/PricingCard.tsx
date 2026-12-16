"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PAID_PLAN_IDS, PLAN_DEFINITIONS, formatPrice, getPlanPrice, type PaidPlanId as PlanId } from "@/lib/billing/plans";
import type { MarketId } from "@/types";

interface Props {
  marketId: MarketId;
  currentPlan: string;
}

export function PricingCards({ marketId, currentPlan }: Props) {
  const [loading, setPlanLoading] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isIN = marketId === "IN";

  const handleCheckout = async (planId: PlanId) => {
    setPlanLoading(planId);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_id: planId, market: marketId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Checkout failed.");
        return;
      }

      if (json.provider === "stripe" && json.checkout_url) {
        window.location.href = json.checkout_url;
      } else if (json.provider === "razorpay" && json.razorpay_order) {
        await loadRazorpay();
        const order = json.razorpay_order as { key_id: string; amount: number; currency: string; order_id: string; plan_id: string };
        const rzp = new (window as unknown as { Razorpay: new (opts: object) => { open: () => void } }).Razorpay({
          key: order.key_id,
          amount: order.amount,
          currency: order.currency,
          order_id: order.order_id,
          name: "Interior Design",
          description: `${PLAN_DEFINITIONS[planId].name} plan — 1 month`,
          theme: { color: "#4F46E5" },
          // The plan is activated by the signed order.paid webhook, not by this client callback.
          handler: () => {
            window.location.href = `/billing/success?plan=${order.plan_id}`;
          },
        });
        rzp.open();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPlanLoading(null);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        {PAID_PLAN_IDS.map((id) => ({ ...PLAN_DEFINITIONS[id], id })).map((plan) => {
          const price = `${formatPrice(getPlanPrice(plan.id, marketId))}/mo`;
          const isCurrent = currentPlan === plan.id;
          const isPopular = plan.id === "pro";

          return (
            <Card
              key={plan.id}
              className={`relative ${isPopular ? "border-indigo-500 shadow-md" : ""}`}
            >
              {isPopular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge variant="default" className="text-xs px-3">Most popular</Badge>
                </div>
              )}
              <CardHeader>
                <CardTitle className="text-base">{plan.name}</CardTitle>
                <CardDescription>
                  <span className="text-2xl font-bold text-slate-900">{price}</span>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-slate-600">
                      <span className="text-indigo-500 mt-0.5">✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
                {isCurrent ? (
                  <Button variant="secondary" className="w-full" disabled>
                    Current plan
                  </Button>
                ) : (
                  <Button
                    variant={isPopular ? "default" : "outline"}
                    className="w-full"
                    disabled={!!loading}
                    onClick={() => handleCheckout(plan.id)}
                  >
                    {loading === plan.id
                      ? "Redirecting…"
                      : `Upgrade to ${plan.name}`}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
      {isIN && (
        <p className="text-xs text-center text-slate-400">
          Payments processed securely via Razorpay · UPI, cards, netbanking accepted
        </p>
      )}
      {!isIN && (
        <p className="text-xs text-center text-slate-400">
          Payments processed securely via Stripe · Cards accepted
        </p>
      )}
    </div>
  );
}

function loadRazorpay(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as Window & { Razorpay?: unknown }).Razorpay) { resolve(); return; }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Razorpay Checkout."));
    document.body.appendChild(script);
  });
}
