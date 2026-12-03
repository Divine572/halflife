import { Suspense } from "react";
import { Lookup } from "@/components/Lookup";

export const metadata = { title: "Token lookup · halflife" };

export default function LookupPage({ searchParams }: PageProps<"/lookup">) {
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="max-w-2xl space-y-3">
        <h1 className="text-4xl font-semibold tracking-[-0.035em]">Token survival lookup</h1>
        <p className="leading-relaxed text-ink-2">
          Paste any Solana token address. halflife reads its launch from CoinGecko onchain data (launchpad, first-hour volume,
          launch-day drawdown, mint and freeze authority) and estimates how likely tokens with that profile were to die.
        </p>
      </header>
      <Suspense fallback={<Lookup />}>
        <LookupWithParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function LookupWithParams({ searchParams }: { searchParams: PageProps<"/lookup">["searchParams"] }) {
  const a = (await searchParams).address;
  return <Lookup initialAddress={typeof a === "string" ? a : ""} />;
}
