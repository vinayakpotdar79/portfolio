import type { Metadata } from "next";
import { Geist_Mono, Red_Hat_Display } from "next/font/google";
import "./globals.css";

const display = Red_Hat_Display({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: "Vinayak Potdar | Full-Stack Developer",
  description:
    "Portfolio of Vinayak Potdar, a full-stack developer from Mumbai building AI-powered web products.",
  openGraph: { title: "Vinayak Potdar | Full-Stack Developer", description: "Walk through my work across a mirror sea.", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${geistMono.variable} antialiased`}
    >
      <body>{children}</body>
    </html>
  );
}
