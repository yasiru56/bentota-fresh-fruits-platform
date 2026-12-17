import type { Metadata } from "next";
import { Inter, Manrope, Outfit } from "next/font/google";
import { Toaster } from "@/components/ui/toaster";
import { site } from "@/config/site";
import { env } from "@/lib/env";
import "./globals.css";

// Max 3 font families (plan v3 §19.2), self-hosted by next/font.
// Headings: Outfit 700 (page titles) / 600 (section headings).
const heading = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});

// Body text: Inter 400 (500 for small emphasis).
const body = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

// Product names: Manrope 600. Buttons: Manrope 700.
const ui = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
  openGraph: {
    siteName: site.name,
    type: "website",
    locale: "en_LK",
    images: [{ url: "/brand/hero.webp", alt: `Fresh imported fruit at ${site.name}` }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${heading.variable} ${body.variable} ${ui.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
