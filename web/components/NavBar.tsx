"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SolanaMark, Wordmark } from "./brand";

const DOCS_URL = process.env.NEXT_PUBLIC_DOCS_URL || "https://divine572.github.io/halflife/";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/launchpads", label: "Launchpads" },
  { href: "/lookup", label: "Lookup" },
  { href: "/reports", label: "Reports" },
  { href: "/methodology", label: "Methodology" },
];

export function NavBar({ dataAsOf }: { dataAsOf: string | null }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-page/70 backdrop-blur-xl">
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-5 sm:px-8">
        <Link href="/" aria-label="halflife home">
          <Wordmark />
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
        <a href={DOCS_URL} target="_blank" rel="noopener noreferrer" className="-ml-6 rounded-lg px-3 py-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
          Docs ↗
        </a>
        <div className="ml-auto hidden items-center gap-5 text-xs text-ink-2 sm:flex">
          {dataAsOf && (
            <span className="num">
              Updated{" "}
              {new Date(dataAsOf).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC
            </span>
          )}
          <span className="h-4 w-px bg-line-strong" />
          <span className="flex items-center gap-2 text-ink">
            <SolanaMark size={15} />
            <span className="font-medium tracking-tight">Solana</span>
          </span>
        </div>
      </nav>
    </header>
  );
}
