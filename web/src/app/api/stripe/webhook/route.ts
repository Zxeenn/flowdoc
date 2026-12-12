import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/api";

export const runtime = "nodejs";

// TEST MODE ONLY. Unvalidated for production billing.
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  const whSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!key || !whSecret) return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });

  const sig = req.headers.get("stripe-signature");
  const payload = await req.text(); // raw body is required for signature verification
  let event: Stripe.Event;
  try {
    event = new Stripe(key).webhooks.constructEvent(payload, sig ?? "", whSecret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    const userId = s.metadata?.user_id ?? "";
    const credits = Number(s.metadata?.credits);
    if (s.payment_status === "paid" && isUuid(userId) && Number.isInteger(credits) && credits > 0 && credits <= 1000) {
      const { error } = await createAdminClient().rpc("apply_credit_purchase", {
        p_event_id: event.id, p_user: userId, p_amount: credits,
        p_customer: typeof s.customer === "string" ? s.customer : null,
      });
      if (error) {
        console.error("apply_credit_purchase failed", error.message);
        return NextResponse.json({ error: "db" }, { status: 500 }); // Stripe will retry
      }
    }
  }
  return NextResponse.json({ received: true });
}
