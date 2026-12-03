import { getReport } from "@/lib/data";

export async function GET(_req: Request, ctx: RouteContext<"/api/reports/[week]">) {
  const { week } = await ctx.params;
  const r = getReport(week);
  if (!r) return new Response("Not found", { status: 404 });
  return new Response(r.markdown + "\n", {
    headers: { "content-type": "text/markdown; charset=utf-8", "content-disposition": `inline; filename="halflife-${r.week}.md"` },
  });
}
