#!/usr/bin/env node
// Downloads the public master-game corpus + opening names used to build data/games.db.
// Sources: PGN Mentor events & player collections (https://www.pgnmentor.com/files.html),
//          Lichess chess-openings TSV (https://github.com/lichess-org/chess-openings, CC0).
// Usage: node scripts/fetch-data.mjs [cacheDir=/tmp/pm]
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";

const CACHE = process.argv[2] || "/tmp/pm";
const PM = "https://www.pgnmentor.com";
mkdirSync(path.join(CACHE, "events"), { recursive: true });
mkdirSync(path.join(CACHE, "players"), { recursive: true });
mkdirSync(path.join(CACHE, "playerpgns"), { recursive: true });
mkdirSync(path.join(CACHE, "openingpgns"), { recursive: true });
mkdirSync(path.join(CACHE, "eco"), { recursive: true });

async function get(url, dest) {
  if (existsSync(dest) && readFileSync(dest).length > 0) return;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
}

const html = await (await fetch(`${PM}/files.html`)).text();
const events = [...new Set([...html.matchAll(/href="events\/([^"]+\.pgn)"/g)].map((m) => m[1]))];
const players = [...new Set([...html.matchAll(/href="players\/([^"]+)\.zip"/g)].map((m) => m[1]))];
console.log(`events=${events.length} players=${players.length}`);

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const it = items[i++]; await fn(it); } }));
}
await pool(events, 10, (e) => get(`${PM}/events/${e}`, path.join(CACHE, "events", e)));
await pool(players, 10, async (p) => {
  const zip = path.join(CACHE, "players", `${p}.zip`);
  await get(`${PM}/players/${p}.zip`, zip);
  const out = path.join(CACHE, "playerpgns", `${p}.pgn`);
  if (!existsSync(out)) execFileSync("unzip", ["-o", "-q", zip, "-d", path.join(CACHE, "playerpgns")]);
});
const openingZips = readFileSync(new URL("./opening-zips.txt", import.meta.url), "utf8").split("\n").map((l) => l.replace(/^openings\//, "").replace(/\.zip$/, "").trim()).filter(Boolean);
await pool(openingZips, 6, async (name) => {
  const zip = path.join(CACHE, "openings", `${name}.zip`);
  await get(`${PM}/openings/${name}.zip`, zip);
  const out = path.join(CACHE, "openingpgns", `${name}.pgn`);
  if (!existsSync(out)) execFileSync("unzip", ["-o", "-q", zip, "-d", path.join(CACHE, "openingpgns")]);
});
for (const f of ["a", "b", "c", "d", "e"]) {
  await get(`https://raw.githubusercontent.com/lichess-org/chess-openings/master/${f}.tsv`, path.join(CACHE, "eco", `${f}.tsv`));
}
console.log("done");
