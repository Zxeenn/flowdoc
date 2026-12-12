import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FlowDoc: structured forms to clean PDFs",
  description: "Fill a template (manually or with AI help) and generate a professional PDF in seconds.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
