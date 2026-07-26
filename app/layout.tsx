import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

const ogImage = new URL("/og-image.png", siteUrl).toString();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Verizon Bench",
  description: "Floor tool for Verizon reps — eligibility, quotes, and comp.",
  icons: {
    icon: "/verizon-logo.png",
    apple: "/verizon-logo.png",
  },
  openGraph: {
    title: "Verizon Bench",
    description: "Eligibility, quotes, and comp for the floor.",
    siteName: "Verizon Bench",
    type: "website",
    url: siteUrl,
    images: [
      {
        url: ogImage,
        secureUrl: ogImage,
        width: 1376,
        height: 768,
        type: "image/png",
        alt: "Verizon Bench — eligibility, quotes, and comp for the floor",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Verizon Bench",
    description: "Eligibility, quotes, and comp for the floor.",
    images: [ogImage],
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0c0e",
  width: "device-width",
  initialScale: 1,
  // Let reps zoom the promo fine print. Locking scale on a reference tool is hostile.
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
