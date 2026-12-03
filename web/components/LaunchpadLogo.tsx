import { colorFor } from "@/lib/format";
import { initialFor, logoFor } from "@/lib/logos";

export function LaunchpadLogo({ label, size = 20 }: { label: string; size?: number }) {
  const src = logoFor(label);
  const style = { width: size, height: size };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" style={style} className="shrink-0 rounded-md border border-line object-cover" />;
  }
  return (
    <span
      aria-hidden
      style={{ ...style, background: colorFor(label), fontSize: Math.round(size * 0.5) }}
      className="flex shrink-0 items-center justify-center rounded-md font-semibold text-white/95"
    >
      {initialFor(label)}
    </span>
  );
}
