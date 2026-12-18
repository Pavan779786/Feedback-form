import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/providers/toast-provider";
import { CursorGlow } from "@/components/providers/cursor-glow";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const sora = Sora({ subsets: ["latin"], variable: "--font-sora", display: "swap", weight: ["400", "500", "600", "700", "800"] });

function siteUrl() {
  const raw = process.env.APP_URL || process.env.URL || process.env.DEPLOY_PRIME_URL || "http://localhost:3000";
  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: {
    default: "PAVAN POLAKA — Student Feedback Management System",
    template: "%s · PAVAN POLAKA",
  },
  description:
    "Transform student feedback into meaningful growth. A premium platform to collect, manage and analyze student feedback with intelligent analytics, a visual form builder and real-time insights.",
  keywords: ["student feedback", "feedback management", "education SaaS", "Pavan Polaka", "analytics", "form builder"],
  authors: [{ name: "Pavan Polaka" }],
  openGraph: {
    title: "PAVAN POLAKA — Student Feedback Management System",
    description: "Transform student feedback into meaningful growth.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#04050d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${sora.variable}`}>
      <body className="min-h-screen bg-[#04050d] text-slate-100 antialiased">
        <ToastProvider>
          {children}
          <CursorGlow />
        </ToastProvider>
      </body>
    </html>
  );
}
