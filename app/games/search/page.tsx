import Link from "next/link";
import { queryGames } from "@/lib/db";

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const page = Math.max(1, parseInt(get("page") || "1", 10) || 1);
  const per = 40;
  const q = get("q") || "";
  const data = queryGames({ q: q || undefined, player: get("player"), opponent: get("opponent"), opening: get("opening"), side: get("side"), result: get("result"), from: get("from"), to: get("to"), event: get("event"), strong: get("elite") === "1" ? "1" : undefined, page, per });
  const totalPages = Math.max(1, Math.ceil(data.total / per));
  const qs = (p: number) => {
    const u = new URLSearchParams();
    for (const k of ["q", "player", "opponent", "opening", "side", "result", "from", "to", "event", "elite"]) if (get(k)) u.set(k, get(k)!);
    u.set("page", String(p));
    return `/games/search?${u.toString()}`;
  };
  const title = q || get("player") || get("opening") || get("event") || "all games";
  return (
    <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">
      <p className="text-sm text-muted"><Link href="/games" className="marker">Master games</Link> / Search</p>
      <h1 className="mt-3 text-5xl font-semibold sm:text-6xl">Search: {title}</h1>
      <p className="mt-2 text-muted">{(page - 1) * per + 1} to {Math.min(page * per, data.total)} of {data.total.toLocaleString("en-US")} games</p>
      {data.games.length === 0 ? <p className="mt-8 text-muted">No games match these filters.</p> : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {data.games.map((g) => (
            <li key={g.id}>
              <Link href={`/game/${g.id}`} className="grid grid-cols-[3.5rem_1fr_auto] items-baseline gap-3 px-2 py-3 hover:bg-tint">
                <span className="text-sm text-muted tabular-nums">{g.yr}</span>
                <span><span className="font-semibold">{g.white}</span> vs {g.black} <span className="text-muted">· {g.event || g.opening}</span></span>
                <span className="font-display text-xl font-semibold">{g.result}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <nav className="mt-6 flex items-center justify-between gap-4 text-sm">
        {page > 1 ? <Link className="button" href={qs(page - 1)}>Previous</Link> : <span />}
        <span className="text-muted">Page {page} of {totalPages}</span>
        {page < totalPages ? <Link className="button" href={qs(page + 1)}>Next</Link> : <span />}
      </nav>
    </main>
  );
}
