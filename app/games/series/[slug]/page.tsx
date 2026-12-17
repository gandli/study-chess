import Link from "next/link";
import { eventsByKind, queryGames } from "@/lib/db";

export default async function SeriesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const words = slug.replace(/-/g, " ").toLowerCase();
  const token = words.split(" ")[0];
  const events = eventsByKind("elite", 2000).filter((e) => e.name.toLowerCase().includes(token));
  const ev = events.find((e) => slug.replace(/-/g, "").includes(e.name.toLowerCase().replace(/[^a-z]/g, ""))) || events[0];
  const data = ev ? queryGames({ event: ev.name, per: 100 }) : queryGames({ q: token, per: 100 });
  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <p className="text-sm text-muted"><Link href="/games" className="marker">Master games</Link> / series</p>
      <h1 className="mt-3 text-5xl font-semibold sm:text-6xl">{ev ? ev.name : words}</h1>
      <p className="mt-2 text-muted">{ev ? `${ev.games} games · ${ev.from_yr}${ev.to_yr !== ev.from_yr ? `–${ev.to_yr}` : ""}` : `${data.total} games`}</p>
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {data.games.map((g) => (
          <li key={g.id}>
            <Link href={`/game/${g.id}`} className="grid grid-cols-[3.5rem_1fr_1fr_auto] items-baseline gap-3 px-2 py-3 hover:bg-tint">
              <span className="text-sm text-muted tabular-nums">{g.yr}</span>
              <span className="font-semibold">{g.white}</span>
              <span>{g.black}</span>
              <span className="font-display text-xl font-semibold">{g.result}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
