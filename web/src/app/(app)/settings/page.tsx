import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/ProfileForm";
import { BuyCreditsButton } from "@/components/BuyCreditsButton";

export default async function Settings({ searchParams }: { searchParams: { checkout?: string } }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: profile }, { data: credits }] = await Promise.all([
    supabase.from("profiles").select("display_name, company_name, accent_color, footer_text").eq("id", user!.id).maybeSingle(),
    supabase.from("credits").select("balance").eq("user_id", user!.id).maybeSingle(),
  ]);
  const billing = Boolean(process.env.STRIPE_SECRET_KEY);
  return (
    <div className="max-w-2xl space-y-8">
      <h1 className="text-2xl font-bold">Settings</h1>
      <section className="card" aria-labelledby="profile"><h2 id="profile" className="mb-3 font-semibold">Profile &amp; PDF branding</h2>
        <ProfileForm initial={{ display_name: profile?.display_name ?? "", company_name: profile?.company_name ?? "", accent_color: profile?.accent_color ?? "#1d4ed8", footer_text: profile?.footer_text ?? "" }} />
      </section>
      <section className="card" aria-labelledby="billing"><h2 id="billing" className="mb-3 font-semibold">Billing <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800">Stripe TEST MODE · unvalidated</span></h2>
        {searchParams.checkout === "success" && <p role="status" className="mb-3 rounded-md bg-green-50 p-3 text-sm text-green-800">Checkout complete. Credits appear once the webhook is processed (refresh in a moment).</p>}
        {billing ? (<><p className="text-sm text-slate-700">PDF credits remaining: <strong>{credits?.balance ?? 0}</strong></p><p className="mb-3 text-xs text-slate-500">Each generated PDF uses one credit. Test cards only (e.g. 4242 4242 4242 4242).</p><BuyCreditsButton /></>) : (<p className="text-sm text-slate-600">Billing is disabled (no Stripe keys configured), so PDF generation is unlimited in this environment.</p>)}
      </section>
    </div>
  );
}
