"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/methodology", label: "Methodology" },
];

export function Logo() {
  // A half-filled ring: the half-life mark.
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
      <defs>
        <linearGradient id="hl-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#19d3a2" />
          <stop offset="1" stopColor="#3aa8ff" />
        </linearGradient>
      </defs>
      <circle cx="13" cy="13" r="11" fill="none" stroke="url(#hl-g)" strokeWidth="2.5" />
      <path d="M13 2 A11 11 0 0 0 13 24 Z" fill="url(#hl-g)" />
    </svg>
  );
}

export function NavBar({ dataAsOf }: { dataAsOf: string | null }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-page/70 backdrop-blur-xl">
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo />
          <span className="text-[17px] font-semibold tracking-tight">Halflife</span>
        </Link>
        <div className="flex items-center gap-1 text-sm">
          {LINKS.map((l) => {
            const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-lg px-3 py-1.5 transition-colors ${active ? "bg-white/[0.07] text-ink" : "text-ink-2 hover:text-ink"}`}
              >
                {l.label}
              </Link>
            );
          })}
        </div>
        <div className="ml-auto hidden items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-ink-2 sm:flex">
          <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-brand" />
          <span>Solana mainnet</span>
          {dataAsOf && (
            <>
              <span className="text-ink-3">·</span>
              <span className="num">
                data as of{" "}
                {new Date(dataAsOf).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}{" "}
                UTC
              </span>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
