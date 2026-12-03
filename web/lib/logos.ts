// Launchpad / DEX logos. Sources: CoinGecko exchange and coin listings (pump.fun, PumpSwap, Raydium,
// Meteora, Orca, FluxBeam) and the launchpads' own sites (bags.fm, letsbonk.fun, stonkfun.xyz). LaunchLab and
// Meteora DBC are Raydium and Meteora products. No logo is used without a verified source.
export const LOGOS: Record<string, string> = {
  "pump.fun": "/logos/pump-fun.jpg",
  PumpSwap: "/logos/pumpswap.jpg",
  Raydium: "/logos/raydium.jpg",
  LaunchLab: "/logos/raydium.jpg",
  Meteora: "/logos/meteora.jpg",
  "Meteora DBC": "/logos/meteora.jpg",
  Orca: "/logos/orca.png",
  FluxBeam: "/logos/fluxbeam.jpg",
  Bags: "/logos/bags.png",
  "letsbonk.fun": "/logos/letsbonk.png",
  "stonk.fun": "/logos/stonkfun.png",
};

export const logoFor = (label: string): string | null => LOGOS[label] ?? null;
export const initialFor = (label: string) => label.replace(/[^A-Za-z]/g, "").slice(0, 1).toUpperCase();
