import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const description = "Convert files, edit PDFs, read invoices and automate everyday tasks with online tools and AI.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "OmniDesk: all your digital tools in one workspace", template: "%s · OmniDesk" },
  description,
  openGraph: {
    type: "website",
    siteName: "OmniDesk",
    title: "OmniDesk: all your digital tools in one workspace",
    description,
    images: [{ url: "/og.png", width: 1500, height: 1000, alt: "OmniDesk: describe the job, review the plan, get it done" }],
  },
  twitter: { card: "summary_large_image", title: "OmniDesk: all your digital tools in one workspace", description, images: ["/og.png"] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body>
        <AppShell>{children}</AppShell>
        <Toaster theme="light" position="bottom-right" richColors />
      </body>
    </html>
  );
}
