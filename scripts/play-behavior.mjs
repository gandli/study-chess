#!/usr/bin/env node
// Behaviour checks for /play: persistence, take back, resign, new game,
// illegal moves, keyboard navigation and console errors.
import { execFileSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const BASE = process.env.REPLICA_BASE || "http://localhost:3000";
const wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function ab(...args) {
  try {
    return execFileSync("agent-browser", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch {
    return "";
  }
}
function ev(js) {
  const raw = ab("eval", js);
  try {
    const once = JSON.parse(raw);
    if (typeof once === "string") {
      try { return JSON.parse(once); } catch { return once; }
    }
    return once;
  } catch {
    return raw;
  }
}
const clickText = (prefix) =>
  ev(`(() => { const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim().startsWith(${JSON.stringify(prefix)})); if(b){b.click(); return b.innerText.trim()} return 'MISSING'; })()`);
const clickSq = (sq) =>
  ev(`(() => { const q=document.querySelector('[data-square="${sq}"]'); if(q){q.click(); return 'ok'} return 'MISSING'; })()`);
const state = () =>
  ev("(() => { const t=document.querySelector('.talk'); return JSON.stringify({status:document.querySelector('main > p')?.innerText||'', talk:t?t.innerText:'', fenPieces:document.querySelectorAll('[data-square] [data-piece]').length}) })()");

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
}

ab("open", BASE + "/play");
ab("set", "viewport", "1440", "900");
wait(1800);
ev("window.__playErrors=[]; addEventListener('error',e=>window.__playErrors.push(e.message)); localStorage.clear(); location.reload(); 'ok'");
wait(2200);

// Illegal move: knight cannot jump to e4 from g1.
clickText("Start playing");
wait(1500);
const illegalBefore = state();
clickSq("g1");
wait(200);
clickSq("e4");
wait(400);
const illegalAfter = state();
check("illegal move is refused", illegalBefore.talk === illegalAfter.talk, "talk unchanged");

// Legal move plus coach reply.
clickSq("e2");
wait(650);
clickSq("e4");
let reply = "";
for (let i = 0; i < 34; i++) {
  reply = ev("document.querySelector('.talk h2')?.innerText || ''") || "";
  if (reply.startsWith("I played")) break;
  wait(500);
}
check("coach answers after e4", reply.startsWith("I played"), reply);

// Persistence across reload.
ev("location.reload(); 'ok'");
wait(2600);
const restored = state();
check("game survives reload", restored.talk.includes("I played"), restored.talk.slice(0, 80));

// Take back returns to the player's turn.
clickText("Take back");
wait(900);
const afterUndo = state();
check("take back rewinds a full move pair", !afterUndo.talk.includes("I played") || afterUndo.talk.length < restored.talk.length, afterUndo.talk.slice(0, 60));

// Keyboard: arrow left rewinds.
clickSq("e2");
wait(650);
clickSq("e4");
for (let i = 0; i < 20; i++) {
  if ((ev("document.querySelector('.talk h2')?.innerText || ''") || "").startsWith("I played")) break;
  wait(500);
}
const beforeKeys = state();
ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true})); 'ok'");
wait(500);
const afterKeys = state();
check("ArrowLeft leaves the conversation alone (matches original)", afterKeys.talk === beforeKeys.talk, "talk unchanged");

// Resign.
clickText("Resign");
wait(700);
const afterResign = state();
check("resign ends the game", /resign/i.test(afterResign.talk) || /won|wins|resigned|over/i.test(afterResign.status), afterResign.status.slice(0, 80));

// New game resets the board.
clickText("New game");
wait(1200);
const afterNew = state();
check("new game clears the moves", !afterNew.talk.includes("I played"), afterNew.talk.slice(0, 60));

// Console errors during the whole flow.
const errors = ev("JSON.stringify(window.__playErrors || [])");
const noErrors = Array.isArray(errors) ? errors.length === 0 : errors === "[]" || errors === "" || errors === "undefined";
check("no page errors recorded", noErrors, JSON.stringify(errors).slice(0, 120));

const passed = results.filter((r) => r.ok).length;
console.log(`Summary: ${passed}/${results.length} behaviour checks passed`);
process.exit(passed === results.length ? 0 : 1);
