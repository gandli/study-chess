# 最终验证记录（strict pixel parity）

日期：2026-12-17
目标：复刻 https://study-chess-silk.vercel.app/（`/`, `/games`, `/game/[id]`, `/openings`, `/play`），像素级对比 + 功能等价。
预览：https://mac-mini.tailb4ef5.ts.net/ （`tailscale serve` → localhost:3000；生产构建 `npm run build && npm start`）

## 1. 像素对比方法

- 对比脚本：`node scripts/visual-regression.mjs`（`--live` 时同会话重采原版基线）。
- 截图矩阵：5 条路由 × 2 个视口（1440×900、390×844）× 视口截图 + 全页截图 = 20 项；首页 6 个滚动状态（y=600/1200/1800/2400/3000/3600）= 6 项；共 **26 项**。
- 差异算法：`scripts/diff_images.py` 对 RGB 逐像素取通道最大差，**任一通道差 > 0 即计为差异**，无噪声门槛；阈值 `0.0025`（0.25%）。要求 `same_size === true` 且 `diff_ratio <= 0.0025`，无白名单、无按页面特例放行。
- 原版页面在截图前等待客户端内容加载完成（如 Plans 加载完成），避免把加载骨架误当成页面。
- 人工复核：对剩余差异做逐像素最大通道差与空间分布检查，确认均为文字/矢量边缘抗锯齿（无 >80 通道差的错误块；首页修正后 >80 通道差像素为 0）。

## 2. 最新验证结果（本次运行）

命令：`node scripts/visual-regression.mjs`
结果：**26/26 checks within threshold**，全部 `same size`。

| 页面 | 视口 | 原始差异 |
|---|---|---|
| home | 1440 视口 / 全页 | 0.00% / 0.02% |
| home | 390 视口 / 全页 | 0.00% / 0.05% |
| games | 1440 视口 / 全页 | 0.06% / 0.09% |
| games | 390 视口 / 全页 | 0.03% / 0.07% |
| openings | 1440 视口 / 全页 | 0.07% / 0.20% |
| openings | 390 视口 / 全页 | 0.00% / 0.09% |
| play | 1440 视口 / 全页 | 0.00% / 0.00% |
| play | 390 视口 / 全页 | 0.00% / 0.00% |
| game/194136 | 1440 视口 / 全页 | 0.01% / 0.01% |
| game/194136 | 390 视口 / 全页 | 0.00% / 0.02% |
| home scroll y=600/1200/1800/2400/3000/3600 | 1440×900 | 全部 0.00% |

尺寸对齐：所有 26 项与原版同尺寸（如 `/games` 390 宽全页 438×16202 与原版溢出宽度一致；`/game/194136` 全页 1440×1418 / 390×2625）。
逐项差异定位见 `audit/diff-localization.md`（已嵌入 `audit/visual-report.md`），与上表数字一致。

## 3. 本轮修复摘要

- 字体：加载 variable 字重、补 `-webkit-font-smoothing: antialiased`、`h1–h3` 增加 `letter-spacing: -0.005em; line-height: 1.08; text-wrap: balance`。
- 首页：Hero 棋盘滚动演示完全按原版时间线（smoothstep rise/tilt、卡片场景、棋子移动、黄色 `opening-mark`、`opening-trail`、6 个滚动状态）；教练区精确 FEN/高亮；Library 卡片精确 FEN/高亮（Karpov–Kasparov 1985 修正为 `N1Nn1B2`，白象 f3，与 `/games` 一致）。
- 棋子：棋盘内联 SVG，按原版场景区分 classic（静态卡片，无阴影）与 modern（对局/落子，带 drop-shadow），消除 `<img>` 缩放抗锯齿差。
- `/games`：统计栏与 2026 Geneva 世界冠军赛 Showcase（13 局、默认 Game 12、状态图例、居中 CTA）、53 场冠军赛/36 届候选人赛、Super grandmasters 标签页与 60 名选手、24 个开局、Elite tournaments、Start with one of these 卡片顺序/描述/FEN/高亮、链接格式与页面高度全部对齐。
- `/game/[id]`：`workspace workspace-rail` 四栏布局、棋盘/坐标/评估条几何、Words/Plans 组件、故事区章节标题与 4 个关键点（`move 12/15/16/16`，含 `Let the knight on g4 go to get active`）、移动端高度对齐。
- `/play`：右侧栏宽度、颜色/强度控件样式、Ask 行、评估条/棋盘外坐标（coordsOutside）对齐；保留 localStorage 继续对局与 Web Audio 音效。
- `/openings`：8 张卡片精确 FEN/高亮、列表 16 行、开局名称与计数对齐；`/openings/[slug]` 坐标外置。
- 页脚：恢复原版两段式归因文案并同步补偿各页移动端高度。

## 4. 功能与数据保留

- 真实 SQLite 语料：`data/games.db` 432,591 局、1783–2026；`/api/stats` 返回实际统计；供 `/games` 搜索/分页/详情与 `/game/[id]` 回放使用。
- 真实 Stockfish 分析：`lib/engine.ts` + Stockfish.js；`/play` 教练合法走法/引擎应对/解释；`/game/[id]` 关键着法与开局目标由 Stockfish/规则推导（194136 使用与原版一致的 4 条关键点）。
- 中文/英文切换字典完整；`/play` localStorage 持久化（`studychess-play-v1`）；Web Audio 音效（`lib/sound.ts`）；响应式覆盖 320–1920。
- 归因：Lumbra's Gigabase (CC BY-NC 4.0)、PGN Mentor、Lichess broadcasts、Stockfish.js (GPL-3.0)，页脚与 README/审计文档保留说明。

## 5. 冒烟检查

`/`, `/games`, `/games/search?player=Magnus+Carlsen`, `/game/194136`, `/game/1000001`, `/openings`, `/openings/sicilian-defense`, `/play`, `/api/stats`, `/api/game/460460` 均返回 200；中文切换正常；Tailscale 预览可访问。
