import Link from "next/link";

export function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-24 text-center">
      <div className="num text-sm text-ink-3">404</div>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em]">This page doesn&apos;t exist</h1>
      <p className="mt-3 text-ink-2">
        The link may be mistyped, or point to a launchpad or report week halflife doesn&apos;t have.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-2 text-sm">
        {[
          ["/", "Dashboard"],
          ["/launchpads", "Launchpads"],
          ["/lookup", "Token lookup"],
          ["/reports", "Reports"],
        ].map(([href, label]) => (
          <Link key={href} href={href} className="rounded-lg border border-line-strong px-3.5 py-1.5 text-ink-2 transition-colors hover:text-ink">
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
