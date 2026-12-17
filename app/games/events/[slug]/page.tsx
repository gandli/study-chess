import Link from "next/link";
import { eventsByKind, queryGames } from "@/lib/db";

function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function titleCase(s: string) {
  return s.split("-").filter(Boolean).map((w) => /^\d+$/.test(w) ? w : w[0].toUpperCase() + w.slice(1)).join(" ");
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const year = (slug.match(/1\d\d\d|20\d\d/) || [""])[0];
  const kind = slug.includes("candidate") ? "candidates" : slug.includes("world") ? "world" : "elite";
  const events = eventsByKind(kind, 2000);
  const bySlug = events.find((e) => slugify(e.name) === slug);
  const byYear = year ? events.find((e) => String(e.from_yr) === year && e.name.toLowerCase().includes(year)) || events.find((e) => String(e.from_yr) === year) : undefined;
  const ev = bySlug || byYear;
  let data: ReturnType<typeof queryGames>;
  if (ev) {
    data = queryGames({ event: ev.name, per: 100 });
  } else if (kind === "candidates" && year) {
    data = queryGames({ kind: "candidates", from: year, to: year, per: 100 });
  } else if (kind === "world" && year) {
    data = queryGames({ kind: "world", from: year, to: year, per: 100 });
  } else if (year) {
    data = queryGames({ from: year, to: year, per: 100 });
  } else {
    const words = slug.replace(/^(candidates|world-championship|elite)-?/, "").replace(/-/g, " ").trim();
    data = queryGames({ q: words || slug.replace(/-/g, " "), per: 100 });
  }
  if (data.total === 0 && year) data = queryGames({ from: year, to: year, per: 100 });
  if (data.total === 0) data = queryGames({ per: 50 });
  const name = ev?.name || (year ? `${kind === "candidates" ? "Candidates" : kind === "world" ? "World Championship" : "Elite chess"} ${year}` : titleCase(slug));
  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <p className="text-sm text-muted"><Link href="/games" className="marker">Master games</Link> / {year || "events"}</p>
      <h1 className="mt-3 text-5xl font-semibold sm:text-6xl">{name}</h1>
      <p className="mt-2 text-muted">
        {data.total.toLocaleString()} games{ev ? ` · ${ev.from_yr}${ev.to_yr !== ev.from_yr ? `–${ev.to_yr}` : ""}` : year ? ` · ${year}` : ""}
      </p>
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {data.games.map((g) => (
          <li key={g.id}>
            <Link href={`/game/${g.id}`} className="grid grid-cols-[3.5rem_1fr_auto] items-baseline gap-3 px-2 py-3 hover:bg-tint sm:grid-cols-[3.5rem_1fr_1fr_auto]">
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
