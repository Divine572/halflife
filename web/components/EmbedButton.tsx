"use client";

import { useState } from "react";

/** "Embed" control on every chart: copies an iframe snippet pointing at the chromeless /embed page. */
export function EmbedButton({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const src = typeof window === "undefined" ? path : `${window.location.origin}${path}`;
  const code = `<iframe src="${src}" width="100%" height="460" style="border:0;border-radius:16px" loading="lazy" title="halflife chart"></iframe>`;
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
          <path d="M8 6l-6 6 6 6M16 6l6 6-6 6" />
        </svg>
        Embed
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-[min(420px,80vw)] rounded-xl border border-line-strong bg-[#0b0c0e] p-3 shadow-2xl">
          <div className="mb-2 text-xs text-ink-2">Paste this into any page. The chart stays up to date.</div>
          <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-surface-2 p-2.5 font-mono text-[11px] leading-relaxed text-ink">{code}</pre>
          <div className="mt-2 flex justify-between">
            <a href={path} target="_blank" rel="noopener noreferrer" className="text-xs text-ink-2 hover:text-ink">Preview ↗</a>
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(code);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="rounded-md bg-ink px-3 py-1 text-xs font-medium text-page"
            >
              {copied ? "Copied" : "Copy code"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
