"use client";
import { PIECES, PIECES_NO_SHADOW, PIECES_CLASSIC } from "@/lib/pieces";
import { useMemo } from "react";

export type BoardVariant = "hatched" | "colored";
export type BoardProps = {
  fen: string;
  orientation?: "white" | "black";
  variant?: BoardVariant;
  pieceSet?: "classic" | "modern";
  highlights?: string[]; // squares with yellow mark
  rings?: string[]; // squares with accent ring
  ringTone?: "accent" | "success";
  targets?: string[]; // legal move dots
  selected?: string | null;
  lastMove?: [string, string] | null;
  onSquareClick?: (sq: string) => void;
  className?: string;
  coords?: boolean;
  coordsOutside?: boolean;
  ariaLabel?: string;
  insets?: Record<string, string>;
  arrow?: { from: string; to: string } | null;
  arrowColor?: string;
  arrowStyle?: "straight" | "elbow";
  arrowHead?: "study" | "attack";
  badges?: string[];
};

const FILES = "abcdefgh";
export function fenToPieces(fen: string): { square: string; color: "w" | "b"; type: string }[] {
  const rows = fen.split(" ")[0].split("/");
  const out: { square: string; color: "w" | "b"; type: string }[] = [];
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else {
        out.push({ square: FILES[f] + (8 - r), color: ch === ch.toUpperCase() ? "w" : "b", type: ch.toLowerCase() });
        f++;
      }
    }
  });
  return out;
}

export default function Board({
  fen, orientation = "white", variant = "hatched",
  pieceSet = "classic", highlights = [], rings = [], ringTone = "accent", targets = [], selected, onSquareClick, className = "", coords = false, coordsOutside = false, ariaLabel, insets, arrow, arrowColor = "#1a3fd0", arrowStyle = "straight", arrowHead = "study", badges,
}: BoardProps) {
  const pieces = useMemo(() => fenToPieces(fen), [fen]);
  const map = useMemo(() => new Map(pieces.map((p) => [p.square, p])), [pieces]);
  const hl = useMemo(() => new Set(highlights), [highlights]);
  const rg = useMemo(() => new Set(rings), [rings]);
  const tg = useMemo(() => new Set(targets), [targets]);

  const cells = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const f = orientation === "white" ? col : 7 - col;
      const r = orientation === "white" ? row : 7 - row;
      const sq = FILES[f] + (8 - r);
      const dark = (f + r) % 2 === 1; // a8 light, a1 dark
      const p = map.get(sq);
      const isTarget = tg.has(sq);
      cells.push(
        <span
          key={sq}
          data-square={sq}
          onClick={onSquareClick ? () => onSquareClick(sq) : undefined}
          className={`relative ${onSquareClick ? "cursor-pointer" : ""} ${dark ? (variant === "colored" ? "bg-square-dark" : "hatched") : variant === "colored" ? "bg-square-light" : ""} ${hl.has(sq) ? "bg-mark! bg-none!" : ""} ${rg.has(sq) ? (ringTone === "success" ? "ring-4 ring-[#14582f] ring-inset" : "ring-4 ring-accent ring-inset") : ""} ${selected === sq ? "ring-4 ring-accent ring-inset" : ""}`}
        >
          {insets?.[sq] && (
            <span className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset 0 0 0 100px ${insets[sq]}` }} />
          )}
          {p && (
            <span
              className="pointer-events-none absolute inset-0 [&>svg]:size-full"
              dangerouslySetInnerHTML={{ __html: (variant === "colored" ? PIECES : pieceSet === "classic" ? PIECES_CLASSIC : PIECES_NO_SHADOW)[`${p.color}${p.type.toUpperCase()}`] || "" }}
            />
          )}
          {isTarget && (
            <span className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className={`${p ? "size-[86%] rounded-full border-[5px] border-accent/50" : "size-[28%] rounded-full bg-accent/45"}`} />
            </span>
          )}
          {coords && col === 0 && (
            <span className="pointer-events-none absolute top-0.5 left-0.5 text-[10px] font-semibold text-muted">{8 - r}</span>
          )}
          {coords && row === 7 && (
            <span className="pointer-events-none absolute right-0.5 bottom-0.5 text-[10px] font-semibold text-muted">{FILES[f]}</span>
          )}
        </span>
      );
    }
  }
  const grid = (
    <div
      role={coordsOutside ? undefined : "img"}
      aria-label={coordsOutside ? undefined : ariaLabel ?? "Chess board"}
      className={`relative grid aspect-square w-full grid-cols-8 grid-rows-8 ${coordsOutside ? "" : "border-2 border-ink"} ${coordsOutside ? "" : className}`}
    >
      {cells}
      {arrow && (() => {
        const xy = (sq: string) => {
          let f = FILES.indexOf(sq[0]);
          let r = 8 - Number(sq[1]);
          if (orientation === "black") { f = 7 - f; r = 7 - r; }
          return [f * 256 + 128, r * 256 + 128];
        };
        const [rx1, ry1] = xy(arrow.from);
        const [rx2, ry2] = xy(arrow.to);
        const dx = arrowHead === "attack" ? 3 : 0;
        const x1 = rx1 + dx, y1 = ry1, x2 = rx2 + dx, y2 = ry2;
        const sameFile = arrowStyle === "straight" || Math.round(x1) === Math.round(x2);
        const sameRank = arrowStyle === "straight" || Math.round(y1) === Math.round(y2);
        // Diagonal moves are drawn as an elbow: along the file first, then across the rank.
        const corner = sameFile || sameRank ? [x2, y2] : [x1, y2];
        const [cx, cy] = corner;
        const len = Math.hypot(x2 - cx, y2 - cy) || 1;
        const trim = arrowHead === "attack" ? 8 : 32;
        const ex = x2 + ((cx - x2) / len) * trim;
        const ey = y2 + ((cy - y2) / len) * trim;
        const head = arrowHead === "attack"
          ? { id: "study-attackhead", w: 2.2, h: 3, rx: 1.1, ry: 1.5, pts: "0.4 0, 2.2 1.5, 0.4 3" }
          : { id: "study-arrowhead", w: 2, h: 2.5, rx: 1.25, ry: 1.25, pts: "0.3 0, 2 1.25, 0.3 2.5" };
        const tailLen = Math.hypot(cx - x1, cy - y1) || 1;
        const tail = arrowHead === "attack" ? 29 : 0;
        const sx = x1 + ((cx - x1) / tailLen) * tail;
        const sy = y1 + ((cy - y1) / tailLen) * tail;
        const d = sameFile || sameRank ? `M${sx},${sy} L${ex},${ey}` : `M${sx},${sy} L${cx},${cy} L${ex},${ey}`;
        return (
          <svg viewBox="0 0 2048 2048" className="pointer-events-none absolute inset-0 z-20">
            <defs>
              <marker id={head.id} markerWidth={head.w} markerHeight={head.h} refX={head.rx} refY={head.ry} orient="auto">
                <polygon points={head.pts} fill={arrowColor} />
              </marker>
            </defs>
            <path d={d} fill="none" opacity="0.65" stroke={arrowColor} strokeWidth="51.2" strokeLinecap="round" strokeLinejoin="round" markerEnd={`url(#${head.id})`} />
          </svg>
        );
      })()}
      {badges?.map((sq) => {
        let f = FILES.indexOf(sq[0]);
        let r = 8 - Number(sq[1]);
        if (orientation === "black") { f = 7 - f; r = 7 - r; }
        return (
          <span key={sq} className="pointer-events-none absolute z-10 w-[5%]" style={{ left: `${f * 12.5 + 9.5}%`, top: `${r * 12.5 - 2}%` }}>
            <svg viewBox="0 0 24 24" width="100%" height="100%" className="block shrink-0" aria-hidden="true"><circle cx="12" cy="12" r="11.5" fill="#85592f" stroke="#fff" strokeWidth="1"></circle><path d="M12 8.2C10.6 7 8.6 6.7 6.2 6.9v9.2c2.4-.2 4.4.1 5.8 1.3 1.4-1.2 3.4-1.5 5.8-1.3V6.9c-2.4-.2-4.4.1-5.8 1.3zM12 8.2v9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"></path></svg>
          </span>
        );
      })}
    </div>
  );
  if (!coordsOutside) return grid;
  const files = orientation === "white" ? FILES.split("") : FILES.split("").reverse();
  const ranks = orientation === "white" ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  return (
    <div role="img" aria-label={ariaLabel ?? "Chess board"} className={`grid w-full grid-cols-[1rem_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_1rem] ${className}`}>
      <div className="grid grid-rows-8 place-items-center pr-0.5 text-[10px] leading-none font-semibold text-ink">
        {ranks.map((n) => <span key={n}>{n}</span>)}
      </div>
      {grid}
      <div />
      <div className="grid grid-cols-8 place-items-center pt-0.5 text-[10px] leading-none font-semibold text-ink">
        {files.map((f) => <span key={f}>{f}</span>)}
      </div>
    </div>
  );
}
