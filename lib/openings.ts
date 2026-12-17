import { Chess } from "chess.js";

export type OpeningInfo = { slug: string; name: string; zh?: string; moves: string[]; blurb: { en: string; zh: string } };

export const OPENING_LINES: OpeningInfo[] = [
  { slug: "sicilian-defense", name: "Sicilian Defense", zh: "西西里防御", moves: ["e4", "c5"], blurb: { en: "Black answers 1.e4 with 1...c5, fighting for d4 with a wing pawn.", zh: "黑方以 1...c5 回应 1.e4，用边兵争夺 d4 格。" } },
  { slug: "ruy-lopez", name: "Ruy Lopez", zh: "西班牙开局", moves: ["e4", "e5", "Nf3", "Nc6", "Bb5"], blurb: { en: "White puts the bishop on b5 and presses the knight that guards e5.", zh: "白方把象放到 b5，向保护 e5 的马施压。" } },
  { slug: "english-opening", name: "English Opening", zh: "英格兰开局", moves: ["c4"], blurb: { en: "White starts with 1.c4, controlling d5 from the flank.", zh: "白方以 1.c4 起步，从侧翼控制 d5。" } },
  { slug: "queens-gambit-declined", name: "Queen's Gambit Declined", zh: "拒后翼弃兵", moves: ["d4", "d5", "c4", "e6"], blurb: { en: "White offers the c4 pawn; Black declines and keeps the centre solid.", zh: "白方献出 c4 兵，黑方拒绝并保持中心稳固。" } },
  { slug: "kings-indian-defense", name: "King's Indian Defense", zh: "王印度防御", moves: ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7", "e4", "d6"], blurb: { en: "Black lets White build a big centre, then attacks it with pieces and pawns.", zh: "黑方让白方建立大中心，再用子力和兵冲击它。" } },
  { slug: "french-defense", name: "French Defense", zh: "法兰西防御", moves: ["e4", "e6"], blurb: { en: "Black builds a solid wall and prepares 2...d5 against the centre.", zh: "黑方筑起坚固的兵墙，准备用 2...d5 冲击中心。" } },
  { slug: "nimzo-indian-defense", name: "Nimzo-Indian Defense", zh: "尼姆佐-印度防御", moves: ["d4", "Nf6", "c4", "e6", "Nc3", "Bb4"], blurb: { en: "Black pins the knight on c3 and fights for the central squares.", zh: "黑方牵制 c3 的马，争夺中心格子。" } },
  { slug: "caro-kann-defense", name: "Caro-Kann Defense", zh: "卡罗-卡恩防御", moves: ["e4", "c6"], blurb: { en: "Black prepares 2...d5 with a pawn move, keeping the c8 bishop's path open.", zh: "黑方用兵准备 2...d5，同时为 c8 象留出通路。" } },
  { slug: "italian-game", name: "Italian Game", zh: "意大利开局", moves: ["e4", "e5", "Nf3", "Nc6", "Bc4"], blurb: { en: "White aims the bishop at f7 and develops fast.", zh: "白方把象对准 f7，快速出子。" } },
  { slug: "slav-defense", name: "Slav Defense", zh: "斯拉夫防御", moves: ["d4", "d5", "c4", "c6"], blurb: { en: "Black defends d5 with the c-pawn, keeping lines open for the bishop.", zh: "黑方用 c 兵防守 d5，保持象的线路畅通。" } },
  { slug: "queens-indian-defense", name: "Queen's Indian Defense", zh: "后印度防御", moves: ["d4", "Nf6", "c4", "e6", "Nf3", "b6"], blurb: { en: "Black fianchettoes the bishop to control the long diagonal.", zh: "黑方把象侧翼出动，控制长斜线。" } },
  { slug: "catalan-opening", name: "Catalan Opening", zh: "加泰罗尼亚开局", moves: ["d4", "Nf6", "c4", "e6", "g3", "d5", "Bg2"], blurb: { en: "White combines the queen's pawn opening with a bishop on the long diagonal.", zh: "白方把后兵开局与长斜线上的象结合起来。" } },
  { slug: "kings-indian-attack", name: "King's Indian Attack", zh: "王印度进攻", moves: ["Nf3", "d5", "g3", "Nf6", "Bg2"], blurb: { en: "White builds a flexible kingside setup before deciding on a plan.", zh: "白方先搭好灵活的王翼结构，再决定计划。" } },
  { slug: "modern-defense", name: "Modern Defense", zh: "现代防御", moves: ["e4", "g6"], blurb: { en: "Black lets White take the centre and attacks it later from the flanks.", zh: "黑方让白方占据中心，之后从侧翼反击。" } },
  { slug: "petrovs-defense", name: "Petrov's Defense", zh: "彼得罗夫防御", moves: ["e4", "e5", "Nf3", "Nf6"], blurb: { en: "Black counterattacks e4 immediately instead of defending e5.", zh: "黑方不守 e5，而是立即反击 e4。" } },
  { slug: "zukertort-opening", name: "Zukertort Opening", zh: "楚克托特开局", moves: ["Nf3"], blurb: { en: "A flexible knight-first opening that keeps all central plans open.", zh: "以马起步的灵活开局，保留所有中心计划。" } },
];

export function slugify(name: string) {
  return name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function fenAfter(moves: string[]): { fen: string; last: [string, string] | null } {
  const c = new Chess();
  let last: [string, string] | null = null;
  for (const m of moves) {
    try {
      const mv = c.move(m);
      if (mv) last = [mv.from, mv.to];
    } catch { break; }
  }
  return { fen: c.fen(), last };
}

const EXTRA_ZH: Record<string, string> = {
  "Indian Defense": "印度防御",
  "Queen's Pawn Game": "后兵开局",
  "Semi-Slav Defense": "半斯拉夫防御",
  "Grünfeld Defense": "格林菲尔德防御",
  "Queen's Gambit Accepted": "接受后翼弃兵",
  "Bogo-Indian Defense": "波戈-印度防御",
  "London System": "伦敦体系",
  "Benoni Defense": "贝诺尼防御",
  "Trompowsky Attack": "特罗姆波夫斯基进攻",
  "Pirc Defense": "皮尔茨防御",
  "Alekhine Defense": "阿廖欣防御",
  "Scandinavian Defense": "斯堪的纳维亚防御",
  "Vienna Game": "维也纳开局",
  "Scotch Game": "苏格兰开局",
  "Four Knights Game": "四马开局",
  "King's Gambit": "王翼弃兵",
  "Queen's Gambit": "后翼弃兵",
  "Bird Opening": "伯德开局",
  "Réti Opening": "雷蒂开局",
  "Nimzowitsch Defense": "尼姆佐维奇防御",
};
const VARIATION_ZH: Record<string, string> = {
  "Najdorf Variation": "纳吉多夫变例",
  "Classical Variation": "古典变例",
  "Chigorin Defense": "齐戈林防御",
  "Chigorin Variation": "齐戈林变例",
  "French Attack": "法兰西进攻",
  "Advance Variation": "推进变例",
  "Exchange Variation": "兑换变例",
  "Dragon Variation": "龙式变例",
  "Scheveningen Variation": "舍维宁根变例",
  "Orthodox Defense": "正统防御",
  "Ragozin Defense": "拉戈津防御",
  "Marshall Attack": "马歇尔进攻",
  "Berlin Defense": "柏林防御",
  "Closed Variation": "封闭变例",
};

export function openingZh(name: string): string {
  const parts = name.split(":");
  const base = parts.shift()!.trim();
  const hit = OPENING_LINES.find((o) => o.name.toLowerCase() === base.toLowerCase());
  const bz = hit?.zh ?? EXTRA_ZH[base] ?? base;
  if (!parts.length) return bz;
  const rest = parts.join(":").trim();
  const rz = VARIATION_ZH[rest] ?? rest;
  return `${bz}：${rz}`;
}
