import Link from "next/link";

const features = [
  ["Templates that fit your paperwork", "Start from Quote, Purchase Order or Grant Application, or build your own with text, dates, dropdowns, currency and line-item tables."],
  ["AI pre-fill you stay in control of", "Paste messy notes and get suggested values. Nothing is applied until you accept it, and you review everything before generating."],
  ["Clean PDFs, history included", "Professional layout with headers, footers and page breaks. Every PDF is stored privately and re-downloadable."],
];

export default function Landing() {
  return (
    <main>
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5">
        <span className="text-lg font-bold text-brand-700">FlowDoc</span>
        <Link href="/login" className="btn btn-secondary">Sign in</Link>
      </header>
      <section className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Turn structured forms into clean PDFs</h1>
        <p className="mt-4 text-lg text-slate-600">Quotes, purchase orders and grant applications: fill a form, let AI suggest the boring parts, download a polished PDF.</p>
        <Link href="/login" className="btn btn-primary mt-8 px-6 py-3 text-base">Get started free</Link>
      </section>
      <section className="mx-auto grid max-w-5xl gap-4 px-4 pb-20 sm:grid-cols-3">
        {features.map(([t, d]) => (
          <div key={t} className="card"><h2 className="font-semibold">{t}</h2><p className="mt-2 text-sm text-slate-600">{d}</p></div>
        ))}
      </section>
    </main>
  );
}
