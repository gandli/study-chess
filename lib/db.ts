import { DatabaseSync } from "node:sqlite";
import path from "node:path";

let _db: DatabaseSync | null = null;
export function getDb() {
  if (!_db) {
    _db = new DatabaseSync(path.join(process.cwd(), "data", "games.db"), { readOnly: true });
  }
  return _db;
}

export type GameRow = {
  id: number; event: string; site: string; date: string; yr: number; round: string;
  white: string; black: string; result: string; whiteelo: number; blackelo: number;
  eco: string; opening: string; family: string; moves: string; kind: string;
};

export function cleanName(n: string) {
  const i = n.indexOf(",");
  if (i < 0) return n.trim();
  return (n.slice(i + 1).trim() + " " + n.slice(0, i).trim()).trim();
}

export type GameQuery = {
  player?: string; opponent?: string; opening?: string; side?: string; result?: string;
  from?: string; to?: string; event?: string; kind?: string; q?: string; strong?: string;
  page?: number; per?: number; sort?: string; withMoves?: boolean;
};

export function queryGames(opts: GameQuery) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  const p = (opts.player || "").trim();
  const o = (opts.opponent || "").trim();
  const q = (opts.q || "").trim();
  const namePatterns = (v: string) => {
    const parts = v.split(/\s+/).filter(Boolean);
    const out = [`%${v}%`];
    if (parts.length > 1) {
      const last = parts[parts.length - 1];
      const first = parts[0];
      out.push(`%${last},${first[0]}%`, `%${first[0]} ${last}%`, `%${last}%`);
    }
    return Array.from(new Set(out));
  };
  if (p) {
    const pats = namePatterns(p);
    const sub = pats.map(() => "white LIKE ? OR black LIKE ?").join(" OR ");
    where.push(`(${sub})`);
    for (const pat of pats) params.push(pat, pat);
  }
  if (o) {
    const pats = namePatterns(o);
    const sub = pats.map(() => "white LIKE ? OR black LIKE ?").join(" OR ");
    where.push(`(${sub})`);
    for (const pat of pats) params.push(pat, pat);
  }
  if (q) {
    where.push("(white LIKE ? OR black LIKE ? OR event LIKE ? OR opening LIKE ? OR site LIKE ?)");
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  const op = (opts.opening || "").trim();
  if (op) {
    where.push("(opening LIKE ? OR family LIKE ?)");
    params.push(`%${op}%`, `%${op}%`);
  }
  const ev = (opts.event || "").trim();
  if (ev) {
    where.push("event = ?");
    params.push(ev);
  }
  if (opts.kind === "world" || opts.kind === "candidates" || opts.kind === "elite" || opts.kind === "player") {
    where.push("kind = ?");
    params.push(opts.kind);
  }
  if (opts.side === "white") {
    where.push("white LIKE ?");
    params.push(p ? `%${p.split(/\s+/).pop()}%` : "%");
  } else if (opts.side === "black") {
    where.push("black LIKE ?");
    params.push(p ? `%${p.split(/\s+/).pop()}%` : "%");
  }
  if (opts.result === "drawn") where.push("result = '1/2-1/2'");
  if (opts.result === "white") where.push("result = '1-0'");
  else if (opts.result === "black") where.push("result = '0-1'");
  else if (opts.result === "draw") where.push("result = '1/2-1/2'");
  else if (opts.result === "win" || opts.result === "won") {
    where.push("((white LIKE ? AND result = '1-0') OR (black LIKE ? AND result = '0-1'))");
    params.push(p ? `%${p}%` : "%", p ? `%${p}%` : "%");
  } else if (opts.result === "loss" || opts.result === "lost") {
    where.push("((white LIKE ? AND result = '0-1') OR (black LIKE ? AND result = '1-0'))");
    params.push(p ? `%${p}%` : "%", p ? `%${p}%` : "%");
  }
  if (opts.strong === "1") where.push("(whiteelo >= 2600 AND blackelo >= 2600)");
  const from = parseInt(opts.from || "", 10);
  if (from) {
    where.push("yr >= ?");
    params.push(from);
  }
  const to = parseInt(opts.to || "", 10);
  if (to) {
    where.push("yr <= ?");
    params.push(to);
  }
  const clause = where.length ? "WHERE " + where.join(" AND ") : "";
  const db = getDb();
  const total = (db.prepare(`SELECT count(*) AS n FROM games ${clause}`).get(...params) as { n: number }).n;
  const per = Math.min(Math.max(opts.per || 20, 1), 100);
  const page = Math.max(opts.page || 1, 1);
  const cols = `id,event,site,date,yr,round,white,black,result,whiteelo,blackelo,eco,opening,family,kind${opts.withMoves ? ",moves" : ""}`;
  const order = opts.sort === "oldest"
    ? "yr ASC, id ASC"
    : opts.sort === "shortest"
      ? "length(moves) ASC, yr DESC, id ASC"
      : opts.sort === "newest"
        ? "yr DESC, id ASC"
        : "(whiteelo + blackelo) DESC, yr DESC, id ASC";
  const rows = db
    .prepare(`SELECT ${cols} FROM games ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...params, per, (page - 1) * per) as unknown as Omit<GameRow, "moves">[];
  return {
    total, page, per,
    games: rows.map((g) => ({ ...g, white: cleanName(g.white), black: cleanName(g.black) })),
  };
}

export function playerSummary(player: string, opts: GameQuery = {}) {
  const db = getDb();
  const p = player.trim();
  const pats = (() => {
    const parts = p.split(/\s+/).filter(Boolean);
    const out = [`%${p}%`];
    if (parts.length > 1) {
      const last = parts[parts.length - 1];
      const first = parts[0];
      out.push(`%${last},${first[0]}%`, `%${first[0]} ${last}%`, `%${last}%`);
    }
    return Array.from(new Set(out));
  })();
  const wp = pats.map(() => "white LIKE ?").join(" OR ");
  const bp = pats.map(() => "black LIKE ?").join(" OR ");
  const where: string[] = [`((${pats.map(() => "white LIKE ? OR black LIKE ?").join(") OR (")}))`];
  const params: string[] = [];
  for (const pat of pats) params.push(pat, pat);
  const o = (opts.opponent || "").trim();
  if (o) {
    const oparts = o.split(/\s+/).filter(Boolean);
    const opats = [`%${o}%`];
    if (oparts.length > 1) opats.push(`%${oparts[oparts.length - 1]}%`);
    where.push(`(${opats.map(() => "white LIKE ? OR black LIKE ?").join(" OR ")})`);
    for (const pat of opats) params.push(pat, pat);
  }
  const opening = (opts.opening || "").trim();
  if (opening) { where.push("(opening LIKE ? OR family LIKE ?)"); params.push(`%${opening}%`, `%${opening}%`); }
  if (opts.side === "white") where.push(`(${wp})`);
  else if (opts.side === "black") where.push(`(${bp})`);
  const from = parseInt(opts.from || "", 10); if (from) { where.push("yr >= ?"); params.push(String(from)); }
  const to = parseInt(opts.to || "", 10); if (to) { where.push("yr <= ?"); params.push(String(to)); }
  if (opts.strong === "1") where.push("(whiteelo >= 2600 AND blackelo >= 2600)");
  const selectParams = [
    ...pats, ...pats,
    ...pats, ...pats,
    ...pats, ...pats,
  ];
  const row = db.prepare(
    `SELECT count(*) AS n,
      sum(CASE WHEN ((${wp}) AND result='1-0') OR ((${bp}) AND result='0-1') THEN 1 ELSE 0 END) AS won,
      sum(CASE WHEN result='1/2-1/2' THEN 1 ELSE 0 END) AS drawn,
      sum(CASE WHEN ((${wp}) AND result='0-1') OR ((${bp}) AND result='1-0') THEN 1 ELSE 0 END) AS lost,
      max(CASE WHEN (${wp}) THEN whiteelo WHEN (${bp}) THEN blackelo ELSE 0 END) AS peak
     FROM games WHERE ${where.join(" AND ")}`
  ).get(...selectParams, ...params) as { n: number; won: number; drawn: number; lost: number; peak: number };
  return { total: row.n || 0, won: row.won || 0, drawn: row.drawn || 0, lost: row.lost || 0, peak: row.peak || 0 };
}

export function getGame(id: number): GameRow | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM games WHERE id = ?").get(id) as unknown as GameRow | undefined;
  if (!row) return null;
  return { ...row, white: cleanName(row.white), black: cleanName(row.black) };
}

export function getMeta(k: string) {
  const db = getDb();
  const row = db.prepare("SELECT v FROM meta WHERE k = ?").get(k) as { v: string } | undefined;
  return row?.v ?? null;
}

export function titleEvents() {
  const db = getDb();
  const rows = db
    .prepare("SELECT event AS name, count(*) AS games, min(yr) AS from_yr, max(yr) AS to_yr FROM games WHERE lower(event) LIKE '%world championship%' OR lower(event) LIKE '%world champ%' OR lower(event) LIKE 'wch%' GROUP BY event ORDER BY from_yr DESC")
    .all() as unknown as { name: string; games: number; from_yr: number; to_yr: number }[];
  const bad = /women|girls|youth|junior|senior|blitz|rapid|team|computer|correspondence|amateur|student|school|blind|deaf|veteran|u[0-9]|under|chess960|fischer|problem|solve|championship of|regional|club|city|open|cup|ipca|candidates/i;
  return rows.filter((r) => !bad.test(r.name));
}

export function corpusStats() {
  const db = getDb();
  const row = db.prepare("SELECT count(*) AS games, min(yr) AS minYear, max(yr) AS maxYear FROM games").get() as {
    games: number; minYear: number; maxYear: number;
  };
  const kinds = db.prepare("SELECT kind, count(*) AS n FROM games GROUP BY kind").all() as unknown as { kind: string; n: number }[];
  const map = Object.fromEntries(kinds.map((k) => [k.kind, k.n]));
  const events = db.prepare("SELECT count(DISTINCT event) AS n FROM games WHERE kind IN ('world','candidates','elite')").get() as { n: number };
  return {
    games: row.games, minYear: row.minYear, maxYear: row.maxYear,
    titleMatches: { n: titleEvents().length },
    candidates: db.prepare("SELECT count(DISTINCT event) AS n FROM games WHERE kind = 'candidates'").get() as { n: number },
    eliteEvents: events,
    worldGames: map.world || 0, candidateGames: map.candidates || 0, eliteGames: map.elite || 0,
  };
}

export function searchFamilies(q: string, limit = 30) {
  const db = getDb();
  const query = q.trim().toLowerCase();
  if (query) {
    const rows = db
      .prepare("SELECT name, count FROM families WHERE lower(name) LIKE ? ORDER BY count DESC LIMIT ?")
      .all(`%${query}%`, limit) as unknown as { name: string; count: number }[];
    return rows;
  }
  const rows = db.prepare("SELECT name, count FROM families ORDER BY count DESC LIMIT ?").all(limit) as unknown as { name: string; count: number }[];
  return rows;
}

export function familyCount(name: string) {
  const db = getDb();
  const row = db.prepare("SELECT count FROM families WHERE name = ?").get(name) as { count: number } | undefined;
  return row?.count ?? 0;
}

export function openingVariations(family: string, limit = 12) {
  const db = getDb();
  const rows = db
    .prepare("SELECT opening AS name, count(*) AS count FROM games WHERE family = ? AND opening != '' GROUP BY opening ORDER BY count DESC LIMIT ?")
    .all(family, limit) as unknown as { name: string; count: number }[];
  return rows;
}

export function topPlayers(limit = 20) {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT name, count(*) AS games, min(yr) AS from_yr, max(yr) AS to_yr, max(elo) AS elo FROM (" +
        "SELECT white AS name, yr, whiteelo AS elo FROM games WHERE white != '' AND whiteelo > 0" +
        " UNION ALL SELECT black AS name, yr, blackelo AS elo FROM games WHERE black != '' AND blackelo > 0" +
        ") GROUP BY name HAVING games > 40 ORDER BY elo DESC LIMIT ?",
    )
    .all(limit) as unknown as { name: string; games: number; from_yr: number; to_yr: number; elo: number }[];
  return rows.map((r) => ({ ...r, name: cleanName(r.name) }));
}

export function eventsByKind(kind: string, limit = 24) {
  const db = getDb();
  return db
    .prepare("SELECT event AS name, count(*) AS games, min(yr) AS from_yr, max(yr) AS to_yr FROM games WHERE kind = ? GROUP BY event ORDER BY from_yr DESC LIMIT ?")
    .all(kind, limit) as unknown as { name: string; games: number; from_yr: number; to_yr: number }[];
}

export function topScorer(event: string) {
  const db = getDb();
  const rows = db.prepare("SELECT white, black, result FROM games WHERE event = ?").all(event) as unknown as { white: string; black: string; result: string }[];
  const score = new Map<string, number>();
  const add = (n: string, v: number) => score.set(n, (score.get(n) || 0) + v);
  for (const g of rows) {
    if (g.result === "1-0") { add(g.white, 1); add(g.black, 0); }
    else if (g.result === "0-1") { add(g.black, 1); add(g.white, 0); }
    else { add(g.white, 0.5); add(g.black, 0.5); }
  }
  let best = ""; let bs = -1;
  for (const [n, s] of score) if (s > bs) { bs = s; best = n; }
  return cleanName(best);
}

export function showcaseGame(index: number): GameRow | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM games WHERE yr = 2026 AND (white LIKE '%Sindarov%' OR black LIKE '%Sindarov%') ORDER BY date DESC, yr DESC, id ASC LIMIT 1 OFFSET ?").get(index) as unknown as GameRow | undefined;
  return row ?? null;
}
