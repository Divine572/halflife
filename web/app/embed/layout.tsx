import { Wordmark } from "@/components/brand";

export const metadata = { robots: { index: false } };

export default function EmbedLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col gap-3 p-3">
      <div className="flex items-center justify-between px-1">
        <a href="/" target="_blank" rel="noopener noreferrer" aria-label="Open halflife">
          <Wordmark size={22} />
        </a>
        <a href="/" target="_blank" rel="noopener noreferrer" className="text-xs text-ink-2 hover:text-ink">
          Open full dashboard ↗
        </a>
      </div>
      {children}
    </div>
  );
}
