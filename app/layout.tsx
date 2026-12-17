import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next, Sofia_Sans_Extra_Condensed } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SkipLink from "@/components/SkipLink";
import SiteFooter from "@/components/SiteFooter";
import { LanguageProvider } from "@/lib/i18n";

const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-atkinson",
  display: "swap",
});

const sofia = Sofia_Sans_Extra_Condensed({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-sofia",
  display: "swap",
});

export const metadata: Metadata = {
  title: "study.chess",
  description: "Learn the plans in master games, and practise them against a coach.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${atkinson.variable} ${sofia.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh overflow-x-clip font-sans">
        <LanguageProvider>
          <SkipLink />
          <SiteHeader />
          {children}
          <SiteFooter />
        </LanguageProvider>
      </body>
    </html>
  );
}
