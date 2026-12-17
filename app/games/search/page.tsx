import SearchClient from "@/components/SearchClient";
import { playerSummary, queryGames } from "@/lib/db";

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const page = Math.max(1, parseInt(get("page") || "1", 10) || 1);
  const sort = get("sort") || "strongest";
  const player = get("player");
  const opponent = get("opponent");
  const opening = get("opening");
  const side = get("side") || "any";
  const result = get("result") || "any";
  const from = get("from");
  const to = get("to");
  const event = get("event");
  const q = get("q");
  const strong = get("elite") === "1" ? "1" : undefined;
  const data = queryGames({
    player: player || undefined, opponent: opponent || undefined, opening: opening || undefined,
    side, result, from: from || undefined, to: to || undefined, event: event || undefined,
    q: q || undefined, strong, page, per: 40, sort, withMoves: true,
  });
  const summary = player ? playerSummary(player, { opponent, opening, side, result, from, to, strong }) : null;
  const games = (data.games as (typeof data.games[number] & { moves?: string })[]).map((g) => ({
    ...g,
    movesCount: g.moves ? g.moves.trim().split(/\s+/).filter(Boolean).length : 0,
  }));
  const initial: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) if (typeof v === "string") initial[k] = v;
  return <SearchClient initial={initial} games={games} total={data.total} summary={summary} sort={sort} />;
}
