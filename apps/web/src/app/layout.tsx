import type { Metadata } from "next";
import { WorkspaceProvider } from "@/components/WorkspaceProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mizan AI (ميزان AI) — AI Business, Strategy & Financial Co-pilot",
  description:
    "Bilingual AI CFO, WhatsApp-first financial capture, startup unit economics, and HEC Paris EMBA Capstone Studio for Egypt, MENA & Global founders.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased bg-slate-50 text-slate-900">
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </body>
    </html>
  );
}
