import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Attribution } from "@/components/ChartFrame";
import { NavBar } from "@/components/NavBar";
import { getMeta } from "@/lib/data";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Halflife: how long do new Solana tokens live?",
  description:
    "Survival analysis for new Solana tokens: life tables, hazard rates and lifespans by launchpad, built on CoinGecko onchain data.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const meta = getMeta();
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans text-ink">
        <NavBar dataAsOf={meta?.generated_at ?? null} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-10 sm:px-8">{children}</main>
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-ink-2 sm:px-8">
            <span>Halflife · survival analysis for new Solana tokens</span>
            <span className="flex items-center gap-4">
              <a href="https://github.com/Divine572/halflife" className="hover:text-ink" target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
              <Attribution />
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
