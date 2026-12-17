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
