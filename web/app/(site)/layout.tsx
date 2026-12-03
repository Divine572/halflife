import { Attribution } from "@/components/ChartFrame";
import { NavBar } from "@/components/NavBar";
import { getMeta } from "@/lib/data";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const meta = getMeta();
  return (
    <>
      <NavBar dataAsOf={meta?.generated_at ?? null} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-10 sm:px-8">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-ink-2 sm:px-8">
          <span>halflife · survival analysis for new Solana tokens</span>
          <span className="flex items-center gap-4">
            <a href="https://github.com/Divine572/halflife" className="hover:text-ink" target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            <Attribution />
          </span>
        </div>
      </footer>
    </>
  );
}
