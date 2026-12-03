import type { ReactNode } from "react";
import { EmbedButton } from "./EmbedButton";

/** Every chart goes in a ChartFrame, so every chart carries a takeaway and CoinGecko attribution. */
export function ChartFrame({
  eyebrow,
  takeaway,
  children,
  note,
  action,
  embed,
  className = "",
}: {
  eyebrow: string;
  takeaway: string | null;
  children: ReactNode;
  note?: ReactNode;
  action?: ReactNode;
  embed?: string;
  className?: string;
}) {
  return (
    <figure className={`card flex flex-col p-5 sm:p-6 ${className}`}>
      <figcaption className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">{eyebrow}</div>
          <p className="mt-1.5 text-[17px] leading-snug text-ink">{takeaway ?? "Not enough data yet to draw a conclusion."}</p>
        </div>
        <div className="shrink-0">{action ?? (embed ? <EmbedButton path={embed} /> : null)}</div>
      </figcaption>
      <div className="flex-1">{children}</div>
      <ChartFooter note={note} />
    </figure>
  );
}

export function ChartFooter({ note }: { note?: ReactNode }) {
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5 text-xs text-ink-3">
      <span>{note}</span>
      <Attribution />
    </div>
  );
}

export function Attribution() {
  return (
    <a
      href="https://www.coingecko.com/en/api"
      target="_blank"
      rel="noopener noreferrer"
      className="text-ink-2 underline-offset-2 transition-colors hover:text-ink hover:underline"
    >
      Data from CoinGecko
    </a>
  );
}

export function LockedState({ title, children, progress }: { title: string; children: ReactNode; progress?: { label: string; value: number } }) {
  return (
    <div className="relative flex h-full min-h-64 flex-col items-center justify-center overflow-hidden rounded-xl bg-surface-2/40 px-6 py-12 text-center">
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.25]" preserveAspectRatio="none" viewBox="0 0 100 40" aria-hidden>
        <path d="M0 4 H12 V14 H22 V20 H36 V25 H52 V28 H70 V30 H100" fill="none" stroke="#3a4048" strokeWidth="0.4" strokeDasharray="1.2 1.2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative">
        <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface text-ink-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
        </div>
        <div className="text-sm font-medium text-ink">{title}</div>
        <div className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-2">{children}</div>
        {progress && (
          <div className="mx-auto mt-4 w-56">
            <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full bg-gradient-to-r from-brand to-brand-2" style={{ width: `${Math.min(100, progress.value * 100)}%` }} />
            </div>
            <div className="num mt-1.5 text-[11px] text-ink-3">{progress.label}</div>
          </div>
        )}
      </div>
    </div>
  );
}
