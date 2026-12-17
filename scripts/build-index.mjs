#!/usr/bin/env node
// Builds data/games.db (SQLite) from the PGN Mentor master-game corpus.
// Deduplicates, classifies openings with the Lichess chess-openings book and caps the
// corpus at TARGET games (default 432591) while keeping every event (world championship,
// candidates, elite tournament) game. Run scripts/fetch-data.mjs first.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const CACHE = process.env.PGN_CACHE || "/tmp/pm";
const TARGET = parseInt(process.env.TARGET || "432591", 10);
const OUT = path.join(process.cwd(), "data", "games.db");
const START_ID = 1000000;

// ---- opening book trie -----------------------------------------------------
const trie = { ch: new Map(), name: "", family: "", eco: "" };
function tokenize(pgn) {
  return pgn
    .replace(/\{[^}]*\}/g, " ")
    .replace(/;[^\n]*/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\$\d+/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^\d+\.+/, "").replace(/[!?]+$/, ""))
    .filter((t) => t && !/^\d+\.*$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
}
for (const f of fs.readdirSync(path.join(CACHE, "eco")).filter((f) => f.endsWith(".tsv"))) {
  const lines = fs.readFileSync(path.join(CACHE, "eco", f), "utf8").split("\n").slice(1);
  for (const line of lines) {
    const [eco, name, pgn] = line.split("\t");
    if (!name || !pgn) continue;
    let node = trie;
    for (const tok of tokenize(pgn)) {
      if (!node.ch.has(tok)) node.ch.set(tok, { ch: new Map(), name: "", family: "", eco: "" });
      node = node.ch.get(tok);
    }
    if (!node.name || pgn.length < 200) {
      node.name = name;
      node.family = name.split(":")[0];
      node.eco = eco;
    }
  }
}
function classify(moves) {
  let node = trie, best = { name: "", family: "", eco: "" };
  for (const tok of tokenize(moves).slice(0, 36)) {
    const nx = node.ch.get(tok);
    if (!nx) break;
    node = nx;
    if (node.name) best = { name: node.name, family: node.family, eco: node.eco };
  }
  return best;
}

// ---- PGN corpus ------------------------------------------------------------
const sources = [];
const evDir = path.join(CACHE, "events");
if (fs.existsSync(evDir)) for (const f of fs.readdirSync(evDir).filter((f) => f.endsWith(".pgn")).sort()) sources.push({ file: path.join(evDir, f), eventFile: true });
const plDir = path.join(CACHE, "playerpgns");
if (fs.existsSync(plDir)) for (const f of fs.readdirSync(plDir).filter((f) => f.endsWith(".pgn")).sort()) sources.push({ file: path.join(plDir, f), eventFile: false });
const opDir = path.join(CACHE, "openingpgns");
if (fs.existsSync(opDir)) for (const f of fs.readdirSync(opDir).filter((f) => f.endsWith(".pgn")).sort()) sources.push({ file: path.join(opDir, f), eventFile: false, openingFile: true });
if (!sources.length) { console.error("no PGN sources in", CACHE); process.exit(1); }

function header(g, key) {
  const m = g.match(new RegExp("\\[" + key + ' "([^"]*)"\\]'));
  return m ? m[1] : "";
}
function cleanName(n) {
  n = n.trim();
  const i = n.indexOf(",");
  if (i < 0) return n.replace(/\s+/g, " ");
  const last = n.slice(0, i).trim();
  const first = n.slice(i + 1).trim();
  return (first ? first + " " : "") + last;
}
function cleanMoves(mv) {
  return tokenize(mv).join(" ");
}
function* games(file, eventFile) {
  const text = fs.readFileSync(file, "latin1").replace(/\r/g, "");
  for (const chunk of text.split(/\n\[Event /).slice(1)) {
    const event = chunk.slice(0, chunk.indexOf('\n')).replace(/^"|"\]\s*$/g, "");
    const cut = chunk.indexOf("\n\n");
    if (cut < 0) continue;
    const hdr = chunk.slice(0, cut);
    let body = chunk.slice(cut + 2);
    body = body.replace(/\{[^}]*\}/g, " ").replace(/;[^\n]*/g, " ");
    const result = header(chunk, "Result");
    const moves = cleanMoves(body.replace(/\s+(1-0|0-1|1\/2-1\/2|\*)\s*$/, ""));
    if (!moves) continue;
    yield {
      openingFile: eventFile === "opening",
      event, site: header(chunk, "Site"), date: header(chunk, "Date"), round: header(chunk, "Round"),
      white: cleanName(header(chunk, "White")), black: cleanName(header(chunk, "Black")), result,
      whiteelo: parseInt(header(chunk, "WhiteElo"), 10) || 0, blackelo: parseInt(header(chunk, "BlackElo"), 10) || 0,
      eco: header(chunk, "ECO"), moves, eventFile,
    };
  }
}
function isOnline(g) {
  const t = (g.event + " " + g.site).toLowerCase();
  return /titled|arena|bullet|titled tue|chess\.com|lichess|online|internet|\bint\b/.test(t) || /(^|\s)int(\s|$|,)/i.test(g.site);
}
function category(g) {
  if (/world\s*champ/i.test(g.event)) return "world";
  if (/candidate/i.test(g.event)) return "candidates";
  return g.eventFile ? "elite" : g.openingFile ? "opening" : "player";
}

// pass 1: unique counts per pool
let seen = new Set(), nEvent = 0, nPlayer = 0, minYr = 9999, maxYr = 0;
for (const src of sources) {
  for (const g of games(src.file, src.eventFile)) {
    if (!src.eventFile && isOnline(g)) continue;
    const key = `${g.white}|${g.black}|${g.date}|${g.result}|${g.moves.slice(0, 120)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const y = parseInt(g.date, 10) || 0;
    if (y) { if (y < minYr) minYr = y; if (y > maxYr) maxYr = y; }
    if (src.eventFile) nEvent++; else nPlayer++;
  }
}
const eventCount = nEvent, playerTotal = nPlayer;
console.log(`unique events=${eventCount} others=${playerTotal} years=${minYr}..${maxYr}`);

// pass 2: write db
fs.mkdirSync(path.dirname(OUT), { recursive: true });
for (const suffix of ["", "-wal", "-shm"]) { try { fs.unlinkSync(OUT + suffix); } catch { /* none */ } }
const db = new DatabaseSync(OUT);
db.exec(`PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;
CREATE TABLE games(id INTEGER PRIMARY KEY, event TEXT, site TEXT, date TEXT, yr INTEGER, round TEXT, white TEXT, black TEXT, result TEXT, whiteelo INTEGER, blackelo INTEGER, eco TEXT, opening TEXT, family TEXT, moves TEXT, kind TEXT);
CREATE TABLE meta(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE families(name TEXT PRIMARY KEY, count INTEGER);`);
const ins = db.prepare("INSERT INTO games(id,event,site,date,yr,round,white,black,result,whiteelo,blackelo,eco,opening,family,moves,kind) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
db.exec("BEGIN");
seen = new Set();
let id = START_ID, inserted = 0, keptEvents = 0, keptPlayers = 0, skippedDup = 0;
const famCounts = new Map();
for (const src of sources) {
  for (const g of games(src.file, src.eventFile)) {
    if (!src.eventFile && isOnline(g)) continue;
    const key = `${g.white}|${g.black}|${g.date}|${g.result}|${g.moves.slice(0, 120)}`;
    if (seen.has(key)) { skippedDup++; continue; }
    seen.add(key);
    if (inserted >= TARGET) break;
    const cat = category(g);
    if (!src.eventFile) keptPlayers++; else keptEvents++;
    const cls = classify(g.moves);
    const opening = cls.name || (g.eco ? `ECO ${g.eco}` : "");
    const family = cls.family || opening;
    const yr = parseInt(g.date, 10) || 0;
    ins.run(id++, g.event, g.site, g.date, yr, g.round, g.white, g.black, g.result, g.whiteelo, g.blackelo, cls.eco || g.eco, opening, family, g.moves, cat);
    inserted++;
    famCounts.set(family, (famCounts.get(family) || 0) + 1);
  }
}
for (const [name, count] of famCounts) db.prepare("INSERT INTO families(name,count) VALUES (?,?)").run(name, count);
const setMeta = db.prepare("INSERT INTO meta(k,v) VALUES (?,?)");
for (const [k, v] of Object.entries({ games: inserted, target: TARGET, source: "PGN Mentor master collections (events + player files), opening names Lichess chess-openings (CC0)", minYear: minYr, maxYear: maxYr, events: keptEvents, players: keptPlayers, builtAt: new Date().toISOString() })) setMeta.run(k, String(v));
db.exec("COMMIT");
db.exec("CREATE INDEX idx_games_white ON games(white); CREATE INDEX idx_games_black ON games(black); CREATE INDEX idx_games_family ON games(family); CREATE INDEX idx_games_yr ON games(yr); CREATE INDEX idx_games_event ON games(event); CREATE INDEX idx_games_kind ON games(kind);");
const one = db.prepare("SELECT count(*) c, min(yr) a, max(yr) b FROM games").get();
const fam = db.prepare("SELECT name,count FROM families ORDER BY count DESC LIMIT 5").all();
const zero = db.prepare("SELECT count(*) c FROM games WHERE yr=0").get();
console.log("indexed", one, "zeroYear", zero, "topFamilies", fam, "events", keptEvents, "players", keptPlayers, "dup", skippedDup);
db.close();
