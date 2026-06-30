import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { getPaymentProvider } from "@/lib/providers/payment";
import type { MarketId } from "@/types";

export const runtime = "nodejs";

// POST /api/billing/webhook
// Stripe sends X-Stripe-Signature; Razorpay sends X-Razorpay-Signature.
// Determine provider from which header is present, then process.
export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  const stripeSignature = req.headers.get("stripe-signature");
  const razorpaySignature = req.headers.get("x-razorpay-signature");

  if (!stripeSignature && !razorpaySignature) {
    return NextResponse.json({ error: "Missing signature header" }, { status: 400 });
  }

  const marketId: MarketId = razorpaySignature ? "IN" : "US";
  const signature = (stripeSignature ?? razorpaySignature)!;
  const provider = getPaymentProvider(marketId);

  let result;
  try {
    result = await provider.handleWebhook(rawBody, signature);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook processing failed";
    console.error("[billing/webhook]", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }

  // Upsert subscription record (service role bypasses RLS)
  const supabase = createSupabaseServerClient();

  await supabase.from("subscriptions").upsert(
    {
      user_id: result.userId || null,
      plan: result.planId,
      status: result.status,
      renewal_date: result.renewalDate,
      payment_gateway: provider.name,
      payment_gateway_ref: result.paymentRef,
      market_id: marketId,
    },
    { onConflict: "payment_gateway_ref" }
  );

  // Mirror plan onto the users row for fast reads in quota check
  if (result.userId) {
    await supabase
      .from("users")
      .update({ plan: result.status === "active" ? result.planId : "free" })
      .eq("id", result.userId);
  }

  return NextResponse.json({ received: true });
}
