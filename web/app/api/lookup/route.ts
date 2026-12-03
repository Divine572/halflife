import { NextResponse, type NextRequest } from "next/server";
import coxJson from "@/data/cox.json";
import metaJson from "@/data/meta.json";
import survivalJson from "@/data/survival_1000.json";
import { cg, CgError, type PoolObj } from "@/lib/coingecko";
import { authorityFlag, birthdayFeatures, dayBounds, designRow, predict, type Candle, type CoxModel } from "@/lib/cox";
import type { Meta, SurvivalResult } from "@/lib/data";

const model = coxJson as unknown as CoxModel;
const meta = metaJson as unknown as Meta & { launchpad_map: Record<string, { label: string; kind: string }> };
const survival = survivalJson as unknown as SurvivalResult;

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const MAX_POOLS = 5;

type Info = {
  data: {
    attributes: {
      name: string;
      symbol: string;
      image_url: string | null;
      mint_authority: string | null;
      freeze_authority: string | null;
      launchpad_details?: { completed?: boolean; graduation_percentage?: number } | null;
    };
  };
};
type Ohlcv = { data: { attributes: { ohlcv_list: Candle[] } } };

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address")?.trim() ?? "";
  if (!ADDRESS.test(address)) {
    return NextResponse.json({ error: "That doesn't look like a Solana token address." }, { status: 400 });
  }
  try {
    return NextResponse.json(await lookup(address), { headers: { "cache-control": "public, s-maxage=300" } });
  } catch (e) {
    const status = e instanceof CgError ? e.status : 500;
    const message = e instanceof CgError ? e.message : "Something went wrong while looking up this token.";
    return NextResponse.json({ error: message }, { status });
  }
}

async function lookup(address: string) {
  const now = Math.floor(Date.now() / 1000);
  const [info, poolsResp] = await Promise.all([
    cg<Info>(`/tokens/${address}/info`),
    cg<{ data: PoolObj[] }>(`/tokens/${address}/pools`, { include: "dex" }),
  ]);
  // The API returns a token's top pools by liquidity; keep that order for volume, sort by age for birth.
  const byLiquidity = poolsResp.data.map((p) => ({
      address: p.attributes.address,
      created: Math.floor(Date.parse(p.attributes.pool_created_at) / 1000),
      dex: p.relationships.dex.data.id,
    }));
  const pools = [...byLiquidity].sort((a, b) => a.created - b.created);
  if (!pools.length) throw new CgError(404, "No Solana pools found for this token.");

  const birthPool = pools[0];
  const birthTs = birthPool.created;
  const [, dayEnd] = dayBounds(birthTs);
  const lpInfo = meta.launchpad_map?.[birthPool.dex];
  const launchpad = lpInfo?.label ?? "Other";

  // Launch-day 15m candles for pools created on the birth day.
  const dayPools = pools.filter((p) => p.created < dayEnd).slice(0, MAX_POOLS);
  const until = Math.min(dayEnd - 1, now);
  const m15 = await Promise.all(
    dayPools.map((p) =>
      cg<Ohlcv>(`/pools/${p.address}/ohlcv/minute`, {
        aggregate: 15, limit: 100, before_timestamp: until, currency: "usd", token: address, include_empty_intervals: "true",
      }).then((r) => [p.address, r.data.attributes.ohlcv_list] as const),
    ),
  );
  const bf = birthdayFeatures(birthTs, Object.fromEntries(m15), birthPool.address);
  const a = info.data.attributes;
  // Authority status is "at launch" only when the launch day is still in progress.
  const launchDayOpen = now < dayEnd;
  const raw = {
    ...bf,
    mint_live: launchDayOpen ? authorityFlag(a.mint_authority) : null,
    freeze_live: launchDayOpen ? authorityFlag(a.freeze_authority) : null,
  };

  // Recent daily volume (most liquid pools, capped) for current status.
  const threshold = meta.definitions.death_volume_usd;
  const D = meta.definitions.death_days;
  const daily = await Promise.all(
    byLiquidity.slice(0, MAX_POOLS).map((p) =>
      cg<Ohlcv>(`/pools/${p.address}/ohlcv/day`, { limit: 10, currency: "usd", token: address, include_empty_intervals: "true" })
        .then((r) => r.data.attributes.ohlcv_list)
        .catch(() => [] as Candle[]),
    ),
  );
  const todayStart = Math.floor(now / 86400) * 86400;
  const byDay = new Map<number, number>();
  for (const rows of daily) for (const [ts, , , , , v] of rows) if (ts < todayStart) byDay.set(ts, (byDay.get(ts) ?? 0) + (v || 0));
  const recent = [...Array(7)].map((_, i) => todayStart - (7 - i) * 86400).filter((ts) => ts >= Math.floor(birthTs / 86400) * 86400 + 86400)
    .map((ts) => ({ day: new Date(ts * 1000).toISOString().slice(0, 10), volume_usd: byDay.get(ts) ?? 0 }));
  const lastD = recent.slice(-D);
  const meetsDeath = lastD.length === D && lastD.every((d) => d.volume_usd < threshold);

  // Estimate.
  let estimate;
  if (model.available) {
    const p = predict(model, designRow(raw), launchpad);
    estimate = {
      kind: "cox" as const,
      survival: p.survival,
      drivers: p.drivers,
      c_index: model.holdout?.c_index ?? null,
      n: model.n,
      note: launchDayOpen ? "Launch day is still in progress, so this uses the data so far and will change." : null,
    };
  } else {
    const g = survival.by_launchpad?.find((x) => x.label === launchpad && !x.insufficient) ?? (survival.overall && !survival.overall.insufficient ? survival.overall : null);
    estimate = g
      ? { kind: "launchpad_km" as const, survival: g.s_at ?? {}, group: g.label, n: g.n, drivers: [], note: "The personalised model isn't trained yet, so this is the observed curve for the token's launchpad." }
      : { kind: "none" as const, survival: {}, drivers: [], note: model.reason };
  }

  return {
    token: {
      address,
      name: a.name,
      symbol: a.symbol,
      image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
      launchpad,
      launchpad_kind: lpInfo?.kind ?? "unknown",
      dex_id: birthPool.dex,
      birth: new Date(birthTs * 1000).toISOString(),
      age_days: (now - birthTs) / 86400,
      pools: pools.length,
      graduated: a.launchpad_details?.completed ?? null,
    },
    launch: { ...raw, launch_day_open: launchDayOpen },
    status: { recent, meets_death_definition: meetsDeath, threshold_usd: threshold, death_days: D },
    estimate,
  };
}
