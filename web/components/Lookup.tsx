"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Attribution } from "./ChartFrame";
import { LaunchpadLogo } from "./LaunchpadLogo";
import { pct } from "@/lib/format";

type Result = {
  token: {
    address: string; name: string; symbol: string; image: string | null; launchpad: string; launchpad_kind: string;
    dex_id: string; birth: string; age_days: number; pools: number; graduated: boolean | null;
  };
  launch: {
    first_hour_volume: number; birthday_volume: number; birthday_drawdown: number | null; birthday_hours: number;
    launch_hour_utc: number; mint_live: number | null; freeze_live: number | null; launch_day_open: boolean;
  };
  status: { recent: { day: string; volume_usd: number }[]; meets_death_definition: boolean; threshold_usd: number; death_days: number };
  estimate:
    | { kind: "cox"; survival: Record<string, number | null>; drivers: { name: string; contribution: number; text: string }[]; c_index: number | null; n: number; note: string | null }
    | { kind: "launchpad_km"; survival: Record<string, number | null>; group: string; n: number; drivers: []; note: string }
    | { kind: "none"; survival: Record<string, never>; drivers: []; note: string };
};

// A model estimate is never certain: don't print 0% or 100%.
const deadPct = (s: number) => (1 - s >= 0.995 ? ">99%" : 1 - s <= 0.005 ? "<1%" : pct(1 - s));
/** "an 87%", "an 11%", "an 8%", but "a 64%" and "a >99%" (read "a more than 99%"). */
const article = (text: string) => (/^(8|11%|18%)/.test(text) ? "an" : "a");
const usd0 = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

type LookupState = { loading: boolean; error?: string; data?: Result };

async function fetchLookup(a: string): Promise<LookupState> {
  try {
    const res = await fetch(`/api/lookup?address=${encodeURIComponent(a)}`);
    const body = await res.json();
    return res.ok ? { loading: false, data: body } : { loading: false, error: body.error ?? "Lookup failed." };
  } catch {
    return { loading: false, error: "Network error. Try again." };
  }
}

export function Lookup() {
  const [address, setAddress] = useState("");
  const [state, setState] = useState<LookupState>({ loading: false });

  // Shareable links: /lookup?address=... The URL is read once after hydration (not via a Suspense
  // swap), so text typed while the page loads is never thrown away.
  useEffect(() => {
    const a = new URLSearchParams(window.location.search).get("address")?.trim();
    if (!a) return;
    /* eslint-disable react-hooks/set-state-in-effect -- one-time sync from the URL, an external source */
    setAddress(a);
    setState({ loading: true });
    /* eslint-enable react-hooks/set-state-in-effect */
    fetchLookup(a).then(setState);
  }, []);

  function submit(e: FormEvent) {
    e.preventDefault();
    const a = address.trim();
    if (!a) return;
    window.history.replaceState(null, "", `?address=${encodeURIComponent(a)}`);
    setState({ loading: true });
    fetchLookup(a).then(setState);
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="card flex flex-col gap-3 p-2 sm:flex-row">
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Paste a Solana token address"
          spellCheck={false}
          autoComplete="off"
          aria-label="Solana token address"
          className="min-w-0 flex-1 rounded-xl bg-transparent px-4 py-3 font-mono text-[15px] text-ink outline-none placeholder:font-sans placeholder:text-ink-3"
        />
        <button
          type="submit"
          disabled={state.loading || !address.trim()}
          className="rounded-xl bg-ink px-6 py-3 text-sm font-medium text-page transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {state.loading ? "Analysing…" : "Analyse token"}
        </button>
      </form>

      {state.error && <div className="rounded-xl border border-[#dc3c3d]/30 bg-[#dc3c3d]/10 px-4 py-3 text-sm text-[#f3a5a5]">{state.error}</div>}
      {state.loading && <Skeleton />}
      {state.data && <ResultView r={state.data} />}
    </div>
  );
}

function ResultView({ r }: { r: Result }) {
  const { token: t, launch: l, status: s, estimate: e } = r;
  const s14 = e.survival?.["14"];
  const s7 = e.survival?.["7"];
  const s1 = e.survival?.["1"];
  const headlineDay = s14 != null ? 14 : s7 != null ? 7 : s1 != null ? 1 : null;
  const headlineS = headlineDay ? e.survival[String(headlineDay)] : null;

  return (
    <div className="space-y-6">
      {/* token header */}
      <div className="card flex flex-wrap items-center gap-4 p-5 sm:p-6">
        {t.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={t.image} alt="" className="h-12 w-12 rounded-full border border-line bg-surface-2" />
        ) : (
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface-2 text-sm text-ink-2">{t.symbol?.slice(0, 2)}</div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="truncate text-xl font-semibold tracking-tight">{t.name}</h2>
            <span className="text-sm text-ink-2">{t.symbol}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">
            <span className="flex items-center gap-1.5">
              <LaunchpadLogo label={t.launchpad} size={16} />
              {t.launchpad}
            </span>
            <span className="num">Born {new Date(t.birth).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC</span>
            <span className="num">Age {t.age_days < 1 ? `${Math.round(t.age_days * 24)}h` : `${t.age_days.toFixed(1)} days`}</span>
            <span className="num">{t.pools} pool{t.pools === 1 ? "" : "s"}</span>
            <a href={`https://solscan.io/token/${t.address}`} target="_blank" rel="noopener noreferrer" className="num hover:text-ink">{short(t.address)} ↗</a>
          </div>
        </div>
        <StatusBadge dead={s.meets_death_definition} threshold={s.threshold_usd} days={s.death_days} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-5">
        {/* estimate */}
        <section className="card p-5 sm:p-6 lg:col-span-3">
          <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">Survival estimate</div>
          {e.kind === "none" ? (
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink-2">
              <p className="text-base text-ink">No estimate yet.</p>
              <p>
                The survival model is trained only on deaths actually observed in the cohort, and there aren&apos;t enough yet.
                Once there are, this panel shows the chance that tokens with this launch profile were dead by day 1, 7, 14
                and 30, and the three launch factors driving it.
              </p>
              <p className="text-xs text-ink-3">The launch profile and current status alongside are live.</p>
            </div>
          ) : (
            <>
              <p className="mt-2 text-2xl leading-snug tracking-tight text-ink">
                {headlineS != null ? (
                  <>
                    Tokens like this one had {article(deadPct(headlineS))} <span className="font-semibold">{deadPct(headlineS)}</span> chance of being dead by day {headlineDay}.
                  </>
                ) : (
                  "Not enough follow-up yet for a headline estimate."
                )}
              </p>
              <div className="mt-6 grid grid-cols-4 gap-3">
                {["1", "7", "14", "30"].map((d) => {
                  const v = e.survival?.[d];
                  return (
                    <div key={d} className="rounded-xl border border-line bg-surface-2/50 p-3">
                      <div className="text-[11px] text-ink-3">Dead by day {d}</div>
                      <div className={`num mt-1 text-xl font-medium ${v == null ? "text-ink-3" : "text-ink"}`}>{v == null ? "-" : deadPct(v)}</div>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                        {v != null && <div className="h-full rounded-full bg-[#eb6263]" style={{ width: `${(1 - v) * 100}%` }} />}
                      </div>
                    </div>
                  );
                })}
              </div>
              {e.kind === "cox" && e.drivers.length > 0 && (
                <div className="mt-6">
                  <div className="mb-2 text-xs text-ink-2">What drives this estimate</div>
                  <ul className="space-y-2">
                    {e.drivers.map((d) => (
                      <li key={d.name} className="flex items-start gap-3 text-sm">
                        <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${d.contribution > 0 ? "bg-[#eb6263]" : "bg-brand"}`} />
                        <span className="text-ink">{d.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="mt-6 border-t border-line pt-3 text-xs leading-relaxed text-ink-3">
                {e.kind === "cox"
                  ? `Cox model on ${e.n.toLocaleString()} tokens${e.c_index ? ` · held-out C-index ${e.c_index.toFixed(2)}` : ""}. `
                  : `Observed survival for ${e.group} (n=${e.n.toLocaleString()}). `}
                {e.note}
              </p>
            </>
          )}
        </section>

        {/* launch profile */}
        <section className="card p-5 sm:p-6 lg:col-span-2">
          <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">Launch profile {l.launch_day_open && "· launch day in progress"}</div>
          <dl className="mt-3 divide-y divide-line text-sm">
            <Row k="First-hour volume" v={usd0(l.first_hour_volume)} />
            <Row k="Rest of launch day" v={usd0(l.birthday_volume)} />
            <Row k="Launch-day drawdown" v={l.birthday_drawdown == null ? "no trades" : pct(l.birthday_drawdown)} />
            <Row k="Launched at" v={`${t.birth.slice(11, 16)} UTC · ${l.birthday_hours < 1 ? `${Math.round(l.birthday_hours * 60)}m` : `${l.birthday_hours.toFixed(1)}h`} left in day`} />
            <Row k="Mint authority" v={authority(l.mint_live)} />
            <Row k="Freeze authority" v={authority(l.freeze_live)} />
          </dl>
          <div className="mt-5 text-xs text-ink-2">Recent daily volume</div>
          <VolumeBars recent={s.recent} threshold={s.threshold_usd} />
        </section>
      </div>
      <div className="text-right text-xs text-ink-3">
        <Attribution />
      </div>
    </div>
  );
}

function authority(v: number | null) {
  if (v === null) return "unknown at launch";
  return v ? "still live" : "revoked";
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-ink-2">{k}</dt>
      <dd className="num text-right text-ink">{v}</dd>
    </div>
  );
}

function StatusBadge({ dead, threshold, days }: { dead: boolean; threshold: number; days: number }) {
  return (
    <div
      title={`Dead = daily volume below $${threshold.toLocaleString()} for ${days} days running`}
      className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs ${dead ? "border-[#dc3c3d]/40 text-[#f3a5a5]" : "border-line-strong text-ink"}`}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
        {dead ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M5 12l5 5L19 7" />}
      </svg>
      {dead ? "Dead by halflife's definition" : "Not dead (yet)"}
    </div>
  );
}

function VolumeBars({ recent, threshold }: { recent: { day: string; volume_usd: number }[]; threshold: number }) {
  if (!recent.length) return <div className="mt-2 text-xs text-ink-3">No complete days since launch yet.</div>;
  const max = Math.max(threshold * 1.5, ...recent.map((d) => d.volume_usd));
  return (
    <div className="mt-2">
      <div className="relative flex h-20 items-end gap-1.5">
        <div className="absolute inset-x-0 border-t border-dashed border-[#eb6263]/50" style={{ bottom: `${(threshold / max) * 100}%` }} />
        {recent.map((d) => (
          <div key={d.day} className="group relative flex-1">
            <div
              className={`w-full rounded-t-[3px] ${d.volume_usd < threshold ? "bg-[#4a5058]" : "bg-[#338ced]"}`}
              style={{ height: `${Math.max(2, (d.volume_usd / max) * 80)}px` }}
            />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-line-strong bg-[#0b0c0e] px-2 py-1 text-[11px] text-ink group-hover:block">
              {d.day}: {usd0(d.volume_usd)}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-ink-3">
        <span className="num">{recent[0].day.slice(5)}</span>
        <span>dashed line = ${threshold.toLocaleString()} death threshold</span>
        <span className="num">{recent[recent.length - 1].day.slice(5)}</span>
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-6">
      <div className="card h-24 animate-pulse" />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="card h-80 animate-pulse lg:col-span-3" />
        <div className="card h-80 animate-pulse lg:col-span-2" />
      </div>
    </div>
  );
}
