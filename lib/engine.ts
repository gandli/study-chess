"use client";

export type EngineEval = { cp: number; mate: number | null; best: string | null; depth: number };

export class Stockfish {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private listeners: ((line: string) => void)[] = [];
  failed = false;

  private ensure(): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = new Promise((resolve) => {
      try {
        const w = new Worker("/engine/stockfish-19-lite-single.js");
        this.worker = w;
        w.onmessage = (e: MessageEvent) => {
          const line = typeof e.data === "string" ? e.data : e.data?.data ?? "";
          if (line === "uciok") {
            w.postMessage("setoption name Threads value 1");
            w.postMessage("isready");
          }
          if (line === "readyok") resolve();
          for (const l of [...this.listeners]) l(line);
        };
        w.onerror = () => { this.failed = true; resolve(); };
        w.postMessage("uci");
        setTimeout(resolve, 4000);
      } catch {
        this.failed = true;
        resolve();
      }
    });
    return this.ready;
  }

  async evaluate(fen: string, depth = 12): Promise<EngineEval> {
    await this.ensure();
    if (!this.worker || this.failed) return { cp: 0, mate: null, best: null, depth: 0 };
    const w = this.worker;
    return new Promise((resolve) => {
      let cp = 0, mate: number | null = null, best: string | null = null, reached = 0;
      const onLine = (line: string) => {
        if (line.startsWith("info") && line.includes(" score ")) {
          const m = line.match(/depth (\d+)/); if (m) reached = Number(m[1]);
          const cpm = line.match(/score cp (-?\d+)/); if (cpm) { cp = Number(cpm[1]); mate = null; }
          const mm = line.match(/score mate (-?\d+)/); if (mm) { mate = Number(mm[1]); }
        }
        if (line.startsWith("bestmove")) {
          best = line.split(" ")[1] ?? null;
          this.listeners = this.listeners.filter((l) => l !== onLine);
          resolve({ cp, mate, best, depth: reached });
        }
      };
      this.listeners.push(onLine);
      w.postMessage(`position fen ${fen}`);
      w.postMessage(`go depth ${depth}`);
      setTimeout(() => {
        this.listeners = this.listeners.filter((l) => l !== onLine);
        resolve({ cp, mate, best, depth: reached });
      }, 6000);
    });
  }


  async evaluateLines(fen: string, depth = 9, multipv = 3): Promise<{ cp: number; mate: number | null; best: string | null; pv: string }[]> {
    await this.ensure();
    if (!this.worker || this.failed) return [];
    const w = this.worker;
    return new Promise((resolve) => {
      const lines = new Map<number, { cp: number; mate: number | null; best: string | null; pv: string; depth: number }>();
      const onLine = (line: string) => {
        if (line.startsWith("info") && line.includes(" score ") && line.includes(" multipv ")) {
          const pm = line.match(/ multipv (\d+)/);
          const d = line.match(/depth (\d+)/);
          const cpm = line.match(/score cp (-?\d+)/);
          const mm = line.match(/score mate (-?\d+)/);
          const pvm = line.match(/ pv (.+)$/);
          if (!pm) return;
          const k = Number(pm[1]);
          const prev = lines.get(k);
          const dep = d ? Number(d[1]) : 0;
          if (prev && prev.depth > dep) return;
          const pv = pvm ? pvm[1].trim().split(/\s+/) : [];
          lines.set(k, {
            cp: cpm ? Number(cpm[1]) : 0,
            mate: mm ? Number(mm[1]) : null,
            best: pv[0] || null,
            pv: pv.slice(0, 4).join(" "),
            depth: dep,
          });
        }
        if (line.startsWith("bestmove")) {
          this.listeners = this.listeners.filter((l) => l !== onLine);
          w.postMessage("setoption name MultiPV value 1");
          resolve([...lines.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => ({ cp: v.cp, mate: v.mate, best: v.best, pv: v.pv })));
        }
      };
      this.listeners.push(onLine);
      w.postMessage(`setoption name MultiPV value ${multipv}`);
      w.postMessage(`position fen ${fen}`);
      w.postMessage(`go depth ${depth}`);
      setTimeout(() => {
        this.listeners = this.listeners.filter((l) => l !== onLine);
        w.postMessage("setoption name MultiPV value 1");
        resolve([...lines.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => ({ cp: v.cp, mate: v.mate, best: v.best, pv: v.pv })));
      }, 7000);
    });
  }

  async bestMove(fen: string, depth = 12): Promise<string | null> {
    const r = await this.evaluate(fen, depth);
    return r.best;
  }

  destroy() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }
}
