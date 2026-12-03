import { NavBar } from "@/components/NavBar";
import { NotFound } from "@/components/NotFound";
import { getMeta } from "@/lib/data";

// Unmatched URLs render outside the (site) layout, so bring the nav along.
export default function RootNotFound() {
  return (
    <>
      <NavBar dataAsOf={getMeta()?.generated_at ?? null} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-10 sm:px-8">
        <NotFound />
      </main>
    </>
  );
}
