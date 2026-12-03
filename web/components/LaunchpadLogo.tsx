import { colorFor } from "@/lib/format";

// Logos sourced from CoinGecko's exchange and coin listings (see README). Launchpads without an
// unambiguous official listing get a lettered tile in their chart colour rather than a guessed logo.
const LOGOS: Record<string, string> = {
  "pump.fun": "/logos/pump-fun.jpg",
  PumpSwap: "/logos/pumpswap.jpg",
  Raydium: "/logos/raydium.jpg",
  LaunchLab: "/logos/raydium.jpg",
  Meteora: "/logos/meteora.jpg",
  "Meteora DBC": "/logos/meteora.jpg",
  Orca: "/logos/orca.png",
  FluxBeam: "/logos/fluxbeam.jpg",
};

export function LaunchpadLogo({ label, size = 20 }: { label: string; size?: number }) {
  const src = LOGOS[label];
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
      {label.replace(/[^A-Za-z]/g, "").slice(0, 1).toUpperCase()}
    </span>
  );
}
