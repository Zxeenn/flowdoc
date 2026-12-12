import { NextResponse } from "next/server";
import Stripe from "stripe";
import { jsonError, requireUser } from "@/lib/api";

// TEST MODE ONLY. Unvalidated for production billing.
export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return jsonError("Billing is not configured (Stripe is optional).", 503);
  if (!key.startsWith("sk_test_")) return jsonError("Only Stripe test-mode keys are supported in this MVP.", 400);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const stripe = new Stripe(key);
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: 500, product_data: { name: "FlowDoc: 10 PDF credits (TEST MODE)" } } }],
      client_reference_id: auth.user.id,
      customer_email: auth.user.email,
      metadata: { user_id: auth.user.id, credits: "10" },
      success_url: `${appUrl}/settings?checkout=success`,
      cancel_url: `${appUrl}/settings?checkout=cancelled`,
    });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("Stripe checkout failed", e instanceof Error ? e.message : e);
    return jsonError("Could not start checkout.", 502);
  }
}
