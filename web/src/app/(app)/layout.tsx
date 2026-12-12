import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const links = [["/dashboard", "Dashboard"], ["/templates", "Templates"], ["/history", "PDF history"], ["/settings", "Settings"]];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { data: { user } } = await createClient().auth.getUser();
  if (!user) redirect("/login");
  return (
    <div>
      <header className="border-b border-slate-200 bg-white">
        <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
          <Link href="/dashboard" className="mr-2 text-lg font-bold text-brand-700">FlowDoc</Link>
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="text-sm font-medium text-slate-700 hover:text-brand-700">{label}</Link>
          ))}
          <form action="/auth/signout" method="post" className="ml-auto">
            <span className="mr-3 hidden text-xs text-slate-500 sm:inline">{user.email}</span>
            <button className="btn btn-secondary">Sign out</button>
          </form>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
