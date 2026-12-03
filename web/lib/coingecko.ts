import "server-only";

// Server-side CoinGecko Pro client for the live token lookup. The key never reaches the browser.
const BASE = "https://pro-api.coingecko.com/api/v3/onchain/networks/solana";

export class CgError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function cg<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CgError(500, "Lookup is not configured (COINGECKO_API_KEY missing).");
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { "x-cg-pro-api-key": key, accept: "application/json" }, cache: "no-store" });
    if (res.ok) return (await res.json()) as T;
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
      continue;
    }
    throw new CgError(res.status, res.status === 404 ? "Token not found on Solana." : `CoinGecko returned ${res.status}.`);
  }
  throw new CgError(503, "CoinGecko is busy. Try again in a moment.");
}

export type PoolObj = {
  attributes: { address: string; pool_created_at: string; name: string; reserve_in_usd: string | null };
  relationships: { dex: { data: { id: string } }; base_token: { data: { id: string } } };
};
