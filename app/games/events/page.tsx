import Link from "next/link";
import { eventsByKind } from "@/lib/db";

function slugify(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

export default function EventsIndex() {
  const all = ["world", "candidates", "elite"].flatMap((k) => eventsByKind(k, 400));
  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <h1 className="text-6xl font-semibold sm:text-7xl">Events</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">Every tournament in the collection, by year.</p>
      <ul className="mt-8 gap-x-10 border-t border-line pt-4 sm:columns-2 lg:columns-3">
        {all.map((e) => (
          <li key={e.name} className="break-inside-avoid border-b border-line">
            <Link className="flex min-h-11 items-center justify-between gap-3 px-2 hover:bg-tint" href={`/games/events/${slugify(e.name)}`}>
              <span>{e.name}</span>
              <span className="text-sm text-muted tabular-nums">{e.from_yr}{e.to_yr !== e.from_yr ? `–${e.to_yr}` : ""}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
