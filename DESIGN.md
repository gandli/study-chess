# study.chess — 原版设计系统提取（DESIGN.md）

> 目标站点：https://study-chess-silk.vercel.app/
> 采集时间：2026-12-17（Asia/Shanghai）
> 覆盖页面：`/`、`/games`、`/games/search`、`/openings`、`/openings/line`、`/openings/[slug]`、`/play`（设置态 / 对局态）、`/game/[id]`、`/game/[id]?view=analysis&ply=N`
> 视口：1440×900（桌面基准）、390×844（移动基准）；另有首页滚动状态 y=600/1200/1800/2400/3000/3600
> 目标栈（项目现状）：Next.js 16 / React 19 / Tailwind CSS v4 / TypeScript

---

## 0. 采集方法、证据与边界

### 0.1 采集方式
- **Firecrawl CLI 已安装并用于采集**：`firecrawl-cli@1.30.0`（`npm install -g firecrawl-cli`，可执行文件 `/opt/homebrew/bin/firecrawl`）。本机未配置 API Key、浏览器登录流程未完成，但 `firecrawl scrape` 的匿名额度可直接抓取；已对 6 个路由执行 `firecrawl scrape <url> --format branding,markdown,links --full-page --json`，产物为 `.firecrawl/{home,games,openings,play,game,analysis}_firecrawl.json`（branding、Markdown、全站链接、标题元数据）。
- 补充采集：
  1. `curl -sL` 抓取首页 HTML → `.firecrawl/home.html`（202,069 bytes）。
  2. `curl -sL` 抓取唯一站点样式表 → `.firecrawl/site.css`（58,354 bytes，Next.js immutable chunk）。
  3. 用 `agent-browser`（Chromium）在 1440×900 / 390×844 打开原站各路由，执行 DOM/计算样式探针 → `.firecrawl/*_design.json`、`.firecrawl/comp_*.json`。
  4. 参考截图：`audit/screenshots/original/` 与 `docs/design-references/`；并复制为 `.firecrawl/design-reference.png`（首页 1440×900）、`.firecrawl/games-reference.png`、`.firecrawl/openings-mobile-reference.png`。
- **已实际查看截图**：`.firecrawl/design-reference.png`（1440×900 首屏）；其余页面/断点通过既有基线截图与逐项像素定位核对。

### 0.2 证据等级
- **精确提取**：颜色变量、字体、字号/行高/字重、CSS 规则、DOM class、几何坐标、页面高度、断点、keyframes——来自 `site.css` 或浏览器 `getComputedStyle` / `getBoundingClientRect`。
- **像素观察/估算**：间距取整到 4px 网格、部分无显式值的布局解释、视觉层次判断。
- **推断/实现建议**：Bottom 第 11、12 节，明确标为建议而非原站事实。

### 0.3 未覆盖/缺口
- Firecrawl 的 `branding/markdown/links` 已生成；但 `branding` 的 typography 数值为模型估算（例如 body 56px、borderRadius 0px 与原站 CSS 不一致），本文件以 `site.css` / `getComputedStyle` 的精确值为准，Firecrawl 结果作为辅助；`images` 返回 0 张位图（原站确实无 `<img>`，全部为 inline SVG，见 §9）。
- Firecrawl CLI 当前为未登录/匿名抓取状态（`firecrawl login --browser` 未完成），因此未使用需要登录态的持久 profile/actions 能力。
- 未采集登录态（站点无账号/付费页）、未采集 hover/focus 全量逐一截图（从 CSS 规则与 `@media (hover:hover)` 提取）。
- 动态内容（不同对局、引擎输出、搜索查询）只覆盖代表性路由与状态：`/game/194136`（Aronian–Anand 2013）、`/game/194136?view=analysis&ply=0`、`/games/search?player=Magnus+Carlsen`、`/play` 开局与 `e4/e5` 后、首页 6 个滚动场景。
- 原站字体为外部托管的可变字体 woff2（7 条 `@font-face` 切片）；未打包进本仓库，复刻使用 `next/font` 同名族。
- 原站 `<link rel="icon">` 未发现显式 favicon 链接；截图采集不覆盖浏览器 UI。

### 0.4 原始产物索引
| 文件 | 内容 |
|---|---|
| `.firecrawl/home.html` | 原站 `/` 服务端 HTML |
| `.firecrawl/site.css` | 原站唯一 CSS bundle（58 KB） |
| `.firecrawl/home_design.json` | 首页计算样式、字号直方图、调色板统计 |
| `.firecrawl/{games,openings,play,game,analysis}_{1440x900,390x844}_design.json` | 各路由双视口设计探针 |
| `.firecrawl/comp_*.json` | 组件级（header/nav/button/field/card/footer/square）几何与样式 |
| `.firecrawl/design-reference.png` 等 | 本地参考截图 |
| `.firecrawl/{home,games,openings,play,game,analysis}_firecrawl.json` | Firecrawl CLI v1.30.0 抓取结果：branding / markdown / links / metadata |
| `.firecrawl/design-reference.json` | 设计参考索引（采集方式、视口、截图与原始产物映射） |
| `docs/research/` | 既有研究：`DESIGN_TOKENS.md`、`PAGE_TOPOLOGY.md`、`BEHAVIORS.md`、`GAME.md`、`components/*.spec.md` |

---

## 1. 视觉概念与品牌语气

### 1.1 一句话定位
**安静的编辑部式国际象棋学习工具**：纯白纸面、深墨蓝文字、单一钴蓝强调色、黄色荧光笔标记、极窄压缩体大标题、超易读正文字体；棋盘是唯一的重视觉物件，界面本身近乎无装饰。

### 1.2 设计原则（从实际页面归纳）
1. **白底 + 高对比墨色**：`--page` 与 `--surface` 均为纯白；无暗色模式（`color-scheme: light`）。
2. **颜色只承担语义**：钴蓝用于链接/选中/关键按钮 hover；黄色专门做“重点/最后一步/标记”；红/绿/警告只用于状态与结果。
3. **字体二元制**：
   - 展示字体 **Sofia Sans Extra Condensed**（极窄、超粗、超大字号、紧行高、负字距）用于 H1/H2/H3、品牌字、`.marker` 着法字号。
   - 正文字体 **Atkinson Hyperlegible Next**（为低视力可读性设计）用于所有正文、表单、数据、标签。
4. **大标题可越界，正文严格栅格**：标题可 306px 压满宽度；正文保持 14–18px、行高 1.4–1.625、`tabular-nums`。
5. **边框与分隔代替卡片阴影**：列表/表单/按钮使用 1px `--line`；棋盘外框用墨色或柔和多层阴影；弹层使用 blur 背板。
6. **数据即证据**：对局页强调“引擎评估 / Stockfish 说 / 大师走法统计 / 胜率”；无 AI 文案，无装饰性插画。
7. **克制的动效**：棋盘棋子移动 500ms 自定义曲线；场景卡片 220ms；全局默认 150ms；`prefers-reduced-motion` 下全部关闭。
8. **无栅格图片**：原站不使用 `<img>` 照片/位图；首页 HTML 中 0 个 `<img>`，158 个 inline `<svg>`（棋子与图标）。

### 1.3 语气与文案
- 第二人称、教练口吻、短句：`"Your turn. You're White."`、`"I played e5."`、`"Press Next, or the right arrow key on your keyboard."`
- 标题多用名词短语与数字：`"Latest world championship · 2026 · Geneva, Switzerland"`。
- 不使用感叹号、不堆 emoji、不做营销夸张；允许直接说“不知道/均势/和棋”。

---

## 2. 设计 Token

### 2.1 颜色（精确来自 `:root`）
| Token | Hex | RGB | 语义 / 观察到的用途 | 对比度 |
|---|---|---|---|---|
| `--page` | `#fff` | `rgb(255,255,255)` | 页面背景、header 背景、按钮底 | — |
| `--surface` | `#fff` | `rgb(255,255,255)` | 表单/按钮/卡片表面 | — |
| `--ink` | `#10142a` | `rgb(16,20,42)` | 主文字、主按钮底、深色图标、棋盘外框 | 对 `--page` **18.17:1** |
| `--muted` | `#555a70` | `rgb(85,90,112)` | 次级文字、说明、非激活导航、页脚、弱化数字 | 对 `--page` **6.81:1** |
| `--line` | `#dfe2ec` | `rgb(223,226,236)` | 1px 边框、分隔线、关闭状态格子 | 对白 **1.29:1**（仅装饰性分隔） |
| `--accent` | `#1a3fd0` | `rgb(26,63,208)` | 链接、选中态、焦点圈、hatched 斜线、箭头、主按钮 hover | 对白 **7.88:1**；对 `--tint` **7.17:1** |
| `--on-accent` | `#fff` | `rgb(255,255,255)` | 深色按钮/选中胶囊上的反白文字 | 对 `--ink` **18.17:1** |
| `--tint` | `#f1f4fe` | `rgb(241,244,254)` | 选中标签底、hover 底、计划卡底、轻提示底 | — |
| `--danger` | `#b3261e` | `rgb(179,38,30)` | 错误/失败 | 对白 **6.54:1** |
| `--warning` | `#8a5300` | `rgb(138,83,0)` | 警告/降级 | 对白 **6.33:1** |
| `--success` | `#1b6e3c` | `rgb(27,110,60)` | 正确/成功 | 对白 **6.28:1** |
| `--draw` | `#b4b9c9` | `rgb(180,185,201)` | 和棋/中性结果 | 图形色 |
| `--square-light` | `#e8edfa` | `rgb(232,237,250)` | 棋盘浅格 | 图形色 |
| `--square-dark` | `#7189cf` | `rgb(113,137,207)` | 棋盘深格 | 对浅格 **2.90:1**（块面区分） |
| `--mark` | `#ffdf3d` | `rgb(255,223,61)` | 高亮格、marker 荧光笔底、最后一步 inset、关键步 | 对 `--ink` **13.74:1** |

> 补充：页面大量出现 `rgba(16,20,42,0.3)`（棋子阴影/落影）、`rgba(17,22,28,0.28)`（棋子 drop-shadow）、`rgba(17,22,28,0.16)` 等半透明墨色；均为 `--ink` 派生。

### 2.2 圆角 / 阴影 / 过渡（来自 CSS 自定义属性）
| Token | 值 | 用途 |
|---|---|---|
| `--radius-sm` | `0.25rem` / 4px | 小标签、小按钮内层 |
| `--radius-md` | `0.375rem` / 6px | 导航 CTA、标签页、分段控件、移动菜单键 |
| `--radius-lg` | `0.5rem` / 8px | `.field`、`.button`、`.button-primary`、复选框周边容器 |
| `--radius-xl` | `0.75rem` / 12px | 卡片/面板（计划卡、侧栏卡） |
| `--radius-2xl` | `1rem` / 16px | 大容器（如有） |
| 品牌圆 | `9999px` | 玩家行圆点、进度条、按钮可选胶囊 |
| 默认过渡 | `0.15s cubic-bezier(0.4, 0, 0.2, 1)` | Tailwind 默认 `transition-*` |
| 棋子移动 | `left/top 0.5s cubic-bezier(0.22,0.8,0.3,1)` | `.opening-piece` |
| 棋子落子 | `0.52s cubic-bezier(0.2,0.8,0.3,1)` | `.opening-drop` `piece-lands`，从 `translateY(-90%)` + opacity 0 |
| 场景切换 | `opacity/transform 0.22s ease-out`，起始 `translateY(0.75rem)` | `.opening-card` |
| 轨迹出现 | `opacity 0.25s ease-out` | `.opening-trail` |
| Marker 划出 | `background-size 0.18s ease-out` | `.marker`（0% → 100% 宽度） |
| 弹层出现 | `0.18s ease-out`，`scale(0.92)` → 1 | `.callout` |
| Moment 弹窗 | card `0.26s cubic-bezier(0.2,0.8,0.2,1)`，backdrop `0.2s ease-out` | `.moment` / `::backdrop` |

**关键阴影（观察值）**
- 棋盘容器（对局/对弈）：`0 0 0 1px rgb(17 22 28 / 0.16), 0 1px 2px rgb(17 22 28 / 0.08), 0 12px 28px -12px rgb(17 22 28 / 0.35)`（第二段在本项目探针中为多层柔和阴影，结构与原站一致）。
- 首页可旋转棋盘：`0 1.5rem 3rem -1rem #10142a59`。
- 棋子落影：`filter: drop-shadow(rgba(17,22,28,0.28) 0px 1px 1px)`（仅 live 棋盘 `/play`、棋谱棋盘；静态卡片无 drop-shadow）。
- 评测条外框：`shadow-[0_0_0_1px_rgb(17_22_28/0.35)]`，圆角 `rounded-md`（6px）。

### 2.3 间距与尺寸基线
- 基础单位：4px（Tailwind v4 `--spacing: 0.25rem`）。
- 常用间距：4 / 6 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64。
- 页面容器：`max-width: 1440px`；水平 padding 16px（移动）→ 24px（`sm:px-6`，≥640px）；上 padding 24px；下 padding 64px（`pb-16`）。
- 卡片/列表行高：40px（按钮/标签最小高度）、44px（按钮/输入框）、48px（大 CTA）。
- 断点（CSS 中实际存在）：`40rem=640px`、`48rem=768px`、`64rem=1024px`、`80rem=1280px`、`96rem=1536px`；hover 用 `@media (hover:hover)`；动画降级用 `prefers-reduced-motion:reduce`。**原站没有 1400px 断点。**

### 2.4 字体
| 角色 | Family | 字重 | 备注 |
|---|---|---|---|
| 正文 / UI | `"Atkinson Hyperlegible Next", system-ui, sans-serif` | 可变 200–800；常用 400/500/600/700 | 全局 body；`-webkit-font-smoothing: antialiased` |
| 展示 / 标题 | `"Sofia Sans Extra Condensed", "Sofia Sans Extra Condensed Fallback", "Arial Narrow", sans-serif` | 可变 1–1000；常用 600/700/800 | H1–H3、品牌字、`.marker`、大数字 |
| Fallback | 系统字体 | — | `next/font` 生成 fallback 名；本地无独立 woff2 打包 |

**@font-face 资源**：
- Atkinson：2 个 woff2（`7e75aa585bf80471.3skiflm26ffbo.woff2`、`10b40a20e4e62717.p.1mi1ugkk0px41.woff2`），weight `200 800`，`font-display: swap`。
- Sofia：5 个 woff2 切片（`d638c4f7ba128ba2-s...`、`1c4dc24261e909a2-s...`、`a927bb33bf430b8e-s...`、`96006546e50e36ac-s...`、`c3913cede75b2e08-s...`），weight `1 1000`。
- 字体度量注意：原站与复刻均存在同一个无害构建警告 `Failed to find font override values for font Atkinson Hyperlegible Next`。

---

## 3. 排版系统（Typography）

### 3.1 全局规则（精确）
```css
body { background: var(--page); color: var(--ink); -webkit-font-smoothing: antialiased; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
h1, h2, h3 {
  font-family: var(--font-display);
  text-wrap: balance;
  letter-spacing: -0.005em;
  line-height: 1.08;
}
h4, h5, h6 { font-family: var(--font-display); }
```
（`body` 另有 Tailwind `min-h-dvh overflow-x-clip font-sans`。）

### 3.2 字号阶梯（计算值）
| 角色 | Class / 规则 | 桌面 1440 计算值 | 移动 390 计算值 | 行高 / 字重 / 字距 |
|---|---|---|---|---|
| 首页巨字 | `.opening-name` | **306px**（`min(21.5vw,34dvh,19.5rem)`） | 约 84px（`21.5vw`） | 263.16px / 800 / `-0.02em`（-6.12px） |
| 首页副标题 | `text-[clamp(2rem,3.6vw,3.5rem)] leading-[1.02] font-bold tracking-tight` | **51.84px** | 约 32px | 52.88px / 700 / ~`-0.025em` |
| 首页大问句 | `text-[clamp(2.25rem,4.4vw,4.25rem)] leading-none font-bold` | **63.36px** | 36px | 63.36px / 700 / -0.3168px |
| H1 最大 | `text-6xl sm:text-7xl font-semibold`（`/games`） | **72px** | **60px** | 72px / 600 / -0.36px |
| H1 次大 | `text-5xl font-semibold sm:text-6xl`（`/openings`） | **60px** | **48px** | 60px / 600 / -0.3px |
| H1 中 | `text-4xl font-semibold sm:text-5xl`（`/game`、analysis） | **48px** | **36px / 40px**（换行 2 行） | 48px / 600 / -0.24px |
| 章节标题 | `h2.text-5xl.font-semibold` | 48px | 48px（原站） | 96px（多行）/ 600 |
| 区块标题 | `h2.text-4xl font-semibold` | 36px / 40px | 36px | 600 |
| 侧栏标题 | `h2.text-3xl` / `text-2xl` | 30px / 24px | 同左 | 600 |
| 故事大标题 | `h2.text-4xl sm:text-5xl` | 48px | 32–48px | 600 / 1.08 |
| 卡片标题 | `h3.text-2xl leading-tight font-semibold` | 24px / 30px | 24px | 600 |
| 正文大 | `text-lg`（18px） | 18/28（普通）或 18/29.25（`leading-relaxed`） | 同左 | 400 |
| 正文 | 默认 16px | 16/24 | 同左 | 400 |
| 正文中 | `text-sm` | 14/20 | 同左 | 400/500/600 |
| 辅助说明 | `text-sm leading-relaxed text-muted` | 14/22.75 | 同左 | 400 |
| 微型标签 | `text-xs` | 12/16（或 12/19.5） | 同左 | 400/600 |
| 大数字 | `font-display text-6xl font-bold tabular-nums` | 60px | — | 700 |
| 着法 Marker | `.marker` | 继承上下文，常 `font-display font-bold` | — | 黄色荧光笔底 |

### 3.3 特殊文字处理
- `.highlight`：整段黄色荧光笔底：`background: linear-gradient(var(--mark), var(--mark)) 0 60% / 100% 78% no-repeat; padding-inline: .16em; margin-inline: -.02em; box-decoration-break: clone`。
- `.marker`：默认 `background-size: 0% 78%`，激活/显示后通过类或动画到 `100% 78%`，`padding-inline: .12em`，`transition: background-size .18s ease-out`。
- 链接：`text-accent underline underline-offset-4`；hover 通常不额外变色（保持蓝）。
- 页脚与说明：`text-muted`；数字一律 `tabular-nums`。
- `sr-only`：1×1 clip 隐藏，用于 `/play` 的 H1 `Your game against the coach`、`You, to move` 等语义补充。
- 文本换行：标题 `text-wrap: balance`；正文 `max-w-prose`（约 65ch）。

---

## 4. 页面骨架与布局系统

### 4.1 全局壳层
- `<html lang="en" class="...">`；`<meta name="description" content="Learn the plans in master games, and practise them against a coach.">`。
- `<body class="min-h-dvh overflow-x-clip font-sans">`。
- **Header**：`<header class="relative z-30 border-b border-line bg-page">`，总高 **65px**（内容 64px + 1px 底边）。内部 `max-w-[1440px] mx-auto px-4 sm:px-6 flex h-16 items-center`：
  - 品牌 `studychess`：`font-display text-3xl leading-none font-bold`，30px/30px，宽约 110px，x=24；
  - 主导航 `Master games` → `/games`、`Openings` → `/openings`：`relative flex items-center px-3 font-medium transition-colors`，16/24 w500，高 64px；当前页 `text-ink` 并在底部显示 2px 墨色 underline（`after:` 绝对定位条），非当前 `text-muted`；
  - 右侧 CTA `▶ Play your coach` → `/play`：`inline-flex min-h-10 items-center gap-2 rounded-md bg-ink px-4 text-sm font-semibold text-on-accent`，40px 高、6px 圆角、14/20 w600；hover 变 `--accent`；
  - 移动端菜单按钮：`grid size-10 place-items-center rounded-md text-ink transition-colors hover:bg-tint md:hidden`（40×40，6px 圆角；<768px 可见）。
- **Main**：`<main id="main" class="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-6">`；桌面 padding `24px 24px 64px`；移动 `24px 16px 64px`。
- **Footer**：`<footer class="border-t border-line">`；内层 `mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-x-12 gap-y-6 px-4 py-10 sm:px-6`；桌面总高 **267px**（移动约 331px，受文换行影响）。
  - 左列：品牌字 `study.chess`（`font-display text-5xl leading-none font-bold`，48px/48px）。
  - 文案 1（`mt-3 max-w-md text-sm leading-relaxed text-muted`）：“The explanations come from Stockfish, the rules of chess and master games. No AI writes them.”
  - 文案 2（同 class）：“Games: Lumbra's Gigabase by Ludvig Dubois (CC BY-NC 4.0, cleaned up and indexed here), PGN Mentor and Lichess broadcasts. Engine: Stockfish.js (GPL-3.0).” 链接 `underline underline-offset-4`，颜色 `--muted`。

### 4.2 栅格与工作区系统
| 容器 | 规则（精确 CSS） | 适用 |
|---|---|---|
| `.workspace` | `margin-top: 20px; display:grid; align-items:flex-start; gap:24px` | 对局、分析与 `/play` 对局态 |
| `.workspace` ≥64rem | `--board: clamp(22rem, calc(100dvh - 20rem), 46rem); grid-template-columns: minmax(0, calc(var(--board) + 3.75rem)) minmax(20rem, 1fr); gap:32px` | 平板/笔记本双列 |
| `.workspace` ≥80rem | `grid-template-columns: minmax(0, calc(var(--board) + 3.75rem)) minmax(21rem, 1fr) 17rem` | 桌面三列：棋盘 / 对话 / 右侧 272px |
| `.workspace-two` ≥80rem | `grid-template-columns: minmax(0, calc(var(--board) + 3.75rem)) minmax(21rem, 42rem)` | `/play` 两侧话题区 |
| `.workspace.workspace-rail` ≥80rem | `--board: clamp(20rem, min(calc(100dvh - 20rem), calc(min(100vw, 96rem) - 68rem)), 46rem); grid-template-columns: 20rem minmax(0, calc(var(--board) + 3.75rem)) minmax(17rem, 1fr) 21rem` | `/game/[id]` 四列：Words / 棋盘 / Story / Plans |
| `.talk` | `min-width:0`；`.talk > *` 每节 `border-top:1px solid var(--line); padding-block:24px`；首节无顶边，桌面首节 `padding-top:40px`；`.talk > .lesson` 无边框/内边距；空节点隐藏 | 话题/讲解列 |
| `.rail` | `<64rem` 时 `order:99`；≥64rem `grid-column:1/-1`；≥80rem：`order:0; grid-column:auto; position:sticky; top:16px; max-height:calc(100dvh - 2rem); overflow-y:auto; overscroll-behavior:contain; scrollbar-width:thin` | 左侧速查/词表/计划栏 |

### 4.3 棋盘列网格（在 `/play`、`/game`、analysis 中复用）
```text
grid-cols-[1.5rem_0.75rem_minmax(0,1fr)] gap-x-1.5
sm:grid-cols-[1.75rem_1rem_minmax(0,1fr)] sm:gap-x-2
```
- 第 1 列：评测条（桌面 `/play` 28×580，`/game` 24–28px 宽；评测条高度=棋盘高）；
- 第 2 列：残局/坐标列（ranks 8→1 16px 列）；
- 第 3 列：棋盘主体；文件 a–h 在棋盘下方 `h-5` 行；
- 上下玩家行：`col-span-full flex h-10 min-w-0 items-center gap-2.5`；圆点图标 `size-3.5 rounded-full border border-ink`（白方 `bg-white outline-2 outline-offset-2 outline-accent`，黑方 `bg-ink`）；名字 `truncate font-semibold` / `font-medium`；等级分 `shrink-0 text-sm text-muted tabular-nums`。
- 棋盘格：8×8 CSS Grid，`aspect-square`；`coordsOutside` 模式无外边框，否则 `border-2 border-ink`。
- 坐标字号/位置：rank 数字与 file 字母位于棋盘外左侧/下方，随翻转方向反向；`text-muted`、等宽数字。

### 4.4 页面级尺寸（原站实测，供还原验收）
| 路由 | 1440×900 页高 | 390×844 页高 / 宽 | 关键 y 坐标（1440） |
|---|---|---|---|
| `/` | **6406** | **7005**（390 宽） | header 0–65；hero main 65–6139；footer 6139–6406 |
| `/games` | **6590** | **16202**（截图宽 **438**，页面横向溢出） | main 65–6323；footer 6323–6590；showcase y478 h444；matches y982；candidates y2097；elite y2837；start cards y3709；players y4310；footer 6323 |
| `/openings` | **1734** | **2592**（390 宽） | main 65–1467；footer 1467–1734 |
| `/play` 设置态 | **1060** | **1390** | header 65；main 65–981；footer 981–1060 |
| `/play` 对局态（e4/e5） | **1248** | 约 1303 起（响应式重排） | board 列 y145 h772；controls y837；footer 开始约 981+ |
| `/game/194136` | **1442**（原站含加载完成完整页；另一探针 1394–1442 随内容变化） | **2415** | main 65–1175；Words x24 y157；board wrapper y197（棋盘 308×308 格 38.5）；story x776 y221；Plans x1097 y174；footer y1175 |
| `/game/194136?view=analysis&ply=0` | **3401** | **4974** | board 列 x24 y217 w640；board 3 列内嵌；talk x696 y217 w416；aside x1144 y217 w272；footer y3134 |

> 说明：原站 `/game` 页高会随字体加载/计划数据异步填充而波动；视觉回归使用固定等待与加载检测后以最后一次稳定值为准。

---

## 5. 组件规范

### 5.1 按钮（精确 CSS）
```css
.button {
  display:inline-flex; align-items:center; justify-content:center;
  height:44px; padding-inline:16px; border:1px solid var(--line);
  border-radius:8px; background:var(--surface); color:var(--ink);
  font-weight:500;
  transition: color .15s cubic-bezier(.4,0,.2,1), background-color .15s ...,
              border-color .15s ..., translate .15s ...;
}
.button:hover { border-color: var(--muted); }   /* 仅 hover:hover */
.button:active { translate: 0 1px; background: var(--tint); }
.button:disabled { pointer-events:none; opacity:.45; }

.button-primary {
  height:44px; padding-inline:20px; border-radius:8px;
  background:var(--ink); color:var(--on-accent); font-weight:600;
}
.button-primary:hover, .button-primary:active { background: var(--accent); }
.button-primary:active { translate: 0 1px; }
.button-primary:disabled { pointer-events:none; opacity:.45; }
```
- 大 CTA 修饰：`h-12 px-6 text-lg`（48px 高、24px 水平内边距、18px 字）。
- 图标按钮：`.button w-11 shrink-0 px-0` → 44×44、无水平内边距，用于上一步/下一步/翻转。
- 禁用：`disabled` 同时降低透明度到 45%，且棋盘点击无响应。
- 主要 CTA 例子：首页 `Play your coach`（`button-primary h-12 px-6 text-lg`，177×48）；header CTA 40px 高、`rounded-md`、`px-4`。

### 5.2 表单控件
```css
.field {
  height:44px; width:100%; padding-inline:12px;
  border:1px solid var(--line); border-radius:8px;
  background:var(--surface); color:var(--ink);
}
.field:hover { border-color: var(--muted); }
```
- 全局 `:focus-visible`：`outline: 2px solid var(--accent); outline-offset: 2px`。
- `<details>`：`mt-2`；`<summary>` `inline-flex min-h-10 items-center text-sm text-muted hover:text-ink`，隐藏系统 marker（`[&::-webkit-details-marker]:hidden`）。
- 复选框：`size-5 accent-accent`（20×20，原生 accent 色用 `--accent`）；外层 label `flex min-h-11 items-center gap-3`。
- 单选/分段：用 `<label>` 包 `input.sr-only`，label 自身承担焦点样式 `has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent`；选中态 `border-accent bg-accent font-semibold text-on-accent`；未选中 `border-line bg-surface hover:border-muted`；按钮高度 48px（`min-h-12 flex-1 rounded-lg px-4`）。
- 搜索表单栅格（`/games`）：`mt-6 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_auto]`；字段 383.5 / 383.5 / 498.6 / 90.3px（1440 下），间距 12px。
- `/openings` 搜索：`flex w-full items-end gap-2 sm:w-96`，input 303.4px + `Open` 按钮 72.6px，位于 H1 右侧。

### 5.3 标签页 / 分段控件
- 文本标签（games 玩家榜、analysis 模式）：
  - 激活：`min-h-10 rounded-md px-3 text-sm bg-tint font-semibold text-accent`（14/20、40px、6px）；
  - 非激活：`min-h-10 rounded-md px-3 text-sm text-muted hover:text-ink`（长文案可 `min-h-9`）。
- 分段容器（analysis 模式）：`inline-flex rounded-md border border-line bg-surface p-0.5`。
- 游戏谱按钮（showcase 13 个）：44×44、`rounded-md`、`gap-1.5`（6px）；胜/负/和分别使用墨色填充、透明底+墨框、浅底+线框（`size-3 rounded-sm` 图例）。

### 5.4 卡片 / 列表 / 表格
| 组件 | 结构关键值 | 备注 |
|---|---|---|
| 对局展示主卡（`/games`） | 左列 1000px：kicker、`h2` 三栏比分（1fr auto 1fr，`sm:gap-8`）、说明句、13 个谱按钮（`ol flex flex-wrap justify-center gap-1.5`）、图例、CTA 按钮；右列 368px：棋盘卡 + 标题 + 说明；整区 `grid` 垂直居中，SECTION y478 h444 | 原站默认第 12 局（index 11）高亮 |
| "Start with one of these" 卡片 | 4 列（≥1024，`grid-cols-2 lg:grid-cols-4`，`gap-x-5 lg:gap-x-8 gap-y-8`）；`li` 无底部 border；`Board` 169×169（移动）/ 全宽；`h3 mt-4 text-2xl leading-tight font-semibold`；`p mt-1.5 leading-relaxed text-muted`（16/26） | 卡片整块 `Link`，hover 标题变 `--accent` |
| 玩家榜行（`/games`） | `li.break-inside-avoid border-b border-line`；`a.grid grid-cols-[2rem_1fr_auto] items-center gap-2 py-2 hover:bg-tint`；rank `text-right text-sm tabular-nums text-muted`；name wrapper 内 `font-medium` + `block text-sm tabular-nums text-muted`（年份/局数）；评分 `pr-2 text-lg font-semibold tabular-nums` | 60 行，`mt-3 gap-x-8 sm:columns-2 2xl:columns-3`；链接 `/games/search?player=Name+With+Plus` |
| 精英赛事卡 | `a.flex h-full flex-col justify-between gap-4 p-4 hover:bg-tint`；第一 span 内 `block font-display text-2xl leading-tight font-semibold` + `text-sm text-muted tabular-nums`（editions 年份）；第二 span `text-sm` 内年份 muted + 最新冠军 | 移动单列 122px/项；25 项 |
| 开局卡片（`/openings`） | `li` 330px 宽（1440 四列），棋盘 4:4 带经典棋子、黄格 `bg-mark`、底部 `.marker` 名称；`rounded-xl` 边框卡（实现上 board 外框线） | 8 张精选 |
| 侧栏卡（Plans） | `rounded-lg border-l-[3px] border-accent bg-tint px-3 py-2.5`；标签 `mt-3.5 text-[0.7rem] font-semibold tracking-wide text-muted uppercase`；进度条 `mt-1.5 flex gap-0.5` 三段 `h-1 flex-1 rounded-full`；计划列表 `relative mt-2 grid gap-2.5 text-sm`，左侧 2.75rem 序号 + 圆点 + 文本，竖线 `before:` 贯穿 | 选中/完成段 `bg-accent`，未完成 `bg-line` |
| 计划 tab 组 | `mx-3 mt-3 grid grid-cols-2 gap-1 rounded-lg bg-tint p-1`；选中 `bg-surface shadow-[0_1px_2px_rgb(16_20_42/0.08),0_0_0_1px_var(--line)]`；圆点 `size-2.5 rounded-full border border-ink`（白方 `bg-white` / 黑方 `bg-ink`） | 双 tab |
| 评语/Moves 列表 | `ol mt-2 max-h-96 overflow-y-auto border-y border-line py-1 tabular-nums`；`li grid grid-cols-[2.25rem_1fr_1fr] items-center gap-1`；当前步 `bg-mark font-semibold text-ink` + `aria-current="step"`；每步带 16×16 Book 图标 | 对局/对弈右侧 |
| 对话气泡（coach） | 玩家行 `mb-4 flex max-w-prose items-start gap-2`（20px Book 图标 + span）；教练标题 `h2.text-4xl font-semibold` “I played e5.”；正文 `p mt-2 max-w-prose leading-relaxed text-lg` | 无气泡背景 |
| 评测条（eval bar） | 外框 `relative overflow-hidden rounded-md bg-ink shadow-[0_0_0_1px_rgb(17_22_28/0.35)]`；白方填充 `absolute inset-x-0 bottom-0 bg-white transition-[height] duration-300 ease-out motion-reduce:transition-none`；中线 `absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-accent`；数值 `absolute inset-x-0 bottom-2 text-center text-[0.6875rem] leading-none font-semibold tabular-nums text-ink` | 宽度：对弈 28px；棋谱 24–28px |
| 对局/分析故事区 | `.talk` 内各 section；起始 `p.text-sm.text-muted.tabular-nums` “Chapter 1 of 5”；标题 `h2 mt-1 text-5xl font-semibold`；列表 `ol mt-3 divide-y divide-line border-y border-line`，`li flex items-baseline justify-between gap-4 py-2.5`；目标列表 `li grid grid-cols-[1.5rem_1fr] gap-2 py-3`，数字 `text-lg font-semibold tabular-nums text-accent`，`h3 text-2xl font-semibold`，正文 `p mt-1 max-w-prose leading-relaxed` | 边界线分隔 |
| Calendar/凯撒 | 见各页规格 | |

---

## 6. 棋盘视觉规范

### 6.1 棋盘格与配色
- 浅格：`--square-light #e8edfa`；深格：`--square-dark #7189cf`。
- 首页/展示静态棋盘浅格使用 **hatched** 斜线纹理：`repeating-linear-gradient(135deg, var(--accent) 0 1px, transparent 1px 4.5px)`（1px 蓝线 / 4.5px 周期）；活动棋盘与 `/openings` 卡片浅格用纯色 `#e8edfa`。
- 棋盘外框形态：
  - 静态卡片 / `/openings`：`border-2 border-ink`（4px 总外扩）→ 格尺寸相应减少；
  - `/game`、`/play`、analysis：**无 border**，棋盘外包裹 `rounded-lg` 阴影容器；
  - `/play` 棋盘 wrapper：`rounded-lg` 多层柔和阴影，无外框线；
  - `coordsOutside` 时不得有 2px border（否则每格偏移 2px）。
- 高亮：
  - 黄色 `bg-mark`（`#ffdf3d`）：占满格子 100%；
  - 圆环 `ring-4 ring-accent/15` 或 `size-2.5 rounded-full border border-ink`；
  - 最后一步：`inset 0 0 0 100px rgba(255,223,61,0.72)`（黄）与 `rgba(26,63,208,0.4)`（蓝）叠加在格内；
  - 箭头：SVG `viewBox="0 0 2048 2048"`，stroke `#1a3fd0`、宽度 51.2、opacity 0.65、marker 箭头 `0.3 0, 2 1.25, 0.3 2.5`；路径由起点格中心到终点格中心并缩短；
  - 书本徽章：`absolute z-10 w-[5%]` 位于右上角附近（`left:59.5%; top:35.5%` 为例），内含 Book 图标。

### 6.2 棋子资源（两套）
1. **经典棋子（classic，静态展示）**
   - 用于 `/games` 的 Start 卡片、`/openings` 卡片。
   - 风格：cburnett 式细节轮廓、`stroke-width:1.5`、`fill-rule:evenodd`、`<g style="...">`；无 drop-shadow。
   - 文件尺寸较大（如白兵约 1,346–1,484 字符；整组 12 枚）。
   - 参考来源：原站静态卡片内联 SVG 提取。
2. **现代精简棋子（modern，live 棋盘）**
   - 用于 `/play`、`/game`、analysis、首页教练/库棋盘（无 shadow 变体除外）。
   - 紧凑路径（如白兵约 664 字符），12 枚；`/play` 上套 `filter: drop-shadow(rgba(17,22,28,0.28) 0px 1px 1px)`，首页/hatched 棋盘无阴影。
3. **共同属性**
   - `viewBox="0 0 45 45"`，`width="100%" height="100%"`；直接使用 inline SVG（不是 `<img>`），原因是 `<img>` 分数像素光栅化与原站差异明显；复刻中通过 `dangerouslySetInnerHTML` 注入原始 SVG 字符串以保证 0.0% 级像素一致。
   - 颜色：白子 `fill:#fff; stroke:#000`，黑子 `fill:#000; stroke:#000`；内部细节 `stroke:#ececec` 仅用于少量高光路径（依原站提取）。
   - 位置：`position:absolute; left = file*12.5%; top = rank*12.5%`；`transition: left/top .5s cubic-bezier(.22,.8,.3,1)`；`data-gone` 时隐藏 drop/shadow（淡出）。
   - `.opening-shadow`：`background: rgb(16 20 42 / calc(.3*(1 - var(--rise)))); border-radius:50%; inset:62% 8% 2% 14%`。
   - `.opening-figure`：`transform-origin:50% 87%; transform: translateZ(1px) rotateZ(calc(var(--tilt)*.16deg)) rotateX(calc(var(--tilt)*-1deg)) scale(calc(1 + var(--tilt)*.006))`；与棋盘 3D 旋转做反向补偿，保持棋子直立。

### 6.3 棋盘尺寸
- `/play` 桌面：棋盘 wrapper 580×580（格 72.5px）；评测条 28×580；chat 列 416px；aside 272px。
- `/game/194136` 桌面：棋盘 308×308（格 38.5px）；Words x24 w320；board section x376 w368；story x776 w416；Plans x1097 w272。
- `/game/194136` 移动：棋盘 310px 宽（格 38.75，x64），评测条在左 x35 w18；文字列全宽 358。
- `/play` 移动：棋盘 310/332 宽随列；评测条 28px；全宽 358。

---

## 7. 逐页设计规格

### 7.1 首页 `/`
1. **Header**（见 4.1）。
2. **滚动驱动 Hero（`opening` 区域）**
   - 外部 `.opening`：`--stage: calc(100dvh - 4rem); --size: min(94vw, calc(var(--stage) - 21rem)); height: 460dvh; margin-top: -1.5rem; position: relative`；桌面 `@media (min-width:64rem)`：`--size: min(50vw, 48rem, calc(100dvh - 8rem))`。
   - `.opening-stage`：`height: var(--stage); display:grid; grid-template-rows:auto 1fr; align-content:start; min-height:34rem; position:sticky; top:2rem`。
   - 标题 `.opening-name`：`study.chess` 巨字，`font-size:min(21.5vw, 34dvh, 19.5rem); font-weight:800; line-height:.86; letter-spacing:-.02em; text-align:center; padding-top:1.25rem; user-select:none; opacity:calc(1 - var(--rise)*1.6); transform: translateY(calc(var(--rise)*-45%))`。1440 下 306px/263px。
   - 副标题/场景文案 `.opening-words`：桌面 `width:40%; padding-top:2.5rem; transform: translateY(calc(var(--rise)*-11rem))`；移动 `width:auto; padding-top:1.25rem; transform: translateY(calc(var(--rise)*-17vw))`。
   - 场景卡片 `.opening-card`：6 张叠在同一 grid area；默认 `opacity:0; translateY(.75rem)`；`[data-on=true]` 显示。
   - 棋盘 `.opening-table`：`width: var(--size); position:absolute; bottom:1.5rem; left:50%; translate:-50%; perspective:1500px; perspective-origin:50% 20%`；桌面底 2rem、贴右。
   - `.opening-board`：`aspect-ratio:1; background: conic-gradient(var(--square-dark) 25%, var(--square-light) 0 50%, var(--square-dark) 0 75%, var(--square-light) 0) 0 0 / 25% 25%; outline:2px solid var(--ink); transform-style:preserve-3d; transform-origin:50% 100%; transform: rotateX(calc(var(--tilt)*1deg)) rotateZ(calc(var(--tilt)*-.16deg)); box-shadow: 0 1.5rem 3rem -1rem #10142a59`。注意棋盘格底色由 clip 到圆心的 `conic-gradient` 生成，不是两张背景图。
   - 棋子 18 个 span（初始满子 26 个、带 `data-gone` 标记逐步消失/移动），每子 12.5% 正方形；`.opening-figure` 做反向 3D 复位；落子有 `piece-lands` 动画；阴影随 `--rise` 淡出；`opening-trail` 是 `viewBox="0 0 8 8"` 的折线，`.opening-trail` 样式 `fill:none; stroke:var(--accent); stroke-width:.13px; stroke-linecap:round; stroke-linejoin:round; opacity:0; transition:opacity .25s ease-out`，激活 `opacity:1`；`opening-mark` 12.5% 黄色块。
   - 滚动状态（原站探测）：6 个 scene 文案依序：
     1) 开场：`study.chess` 巨字 + 副标题 “Learn the plans in master games, and practise them against a coach.” + 按钮 `Play your coach`、`Choose a master game`；
     2) `White to move.`；
     3) `24.Rxd4` — “He gives up a rook, and the black king walks all the way across the board.”；
     4) `27...Ka4` — “The king is ...”；
     5) `35...Kd1` — “It ends up on ...”；
     6) `39.Qxh8` — “He wins the rook ...”。
     （原站完整文案见 `docs/research/PAGE_TOPOLOGY.md`/截图；卡片在 y≈600/1200/1800/2400/3000/3600 处于不同 scene。）
   - 驱动模型（由原站滚动状态反推并与复刻对齐）：`progress = clamp((32 - opening.getBoundingClientRect().top) / (opening.offsetHeight - stage.offsetHeight), 0, 1)`；`enter = min(progress/0.24, 1)`；`rise = enter²(3 - 2·enter)`；`tilt = 56*(1 - rise)`；scene 阈值约 scrollY 825.96 / 1328.17 / 1830.38 / 2332.58 / 2834.79；`--rise` 与 `--tilt` 均由内联样式写入 `.opening`。
   - 视觉注意：初始棋盘在右下，微倾约 56°?（探针式角度 56° 定义 `tilt=56(1-rise)`，初始 tilt=56 → rotateX 56deg），随滚动立起。
3. **Coach 对话区**：标题问题式大文案（`text-[clamp(2.25rem,4.4vw,4.25rem)]`），左侧文案 + 按钮，右侧棋盘（hatched 变体 + 黄色 `bg-mark` d5/c3 + `ring-4` c6/e6）；`COACH_FEN` 精确为 `r1bq1rk1/pp1nbpp1/2p1pn1p/3N2B1/2PP4/P3PN2/1PQ2PPP/R3KB1R w KQ - 0 1`，高亮 `["d5","c3"]`，圈 `["c6","e6"]`。
4. **Library 卡片区**：4 张对局卡（Aronian–Anand 2013 等），卡片 `aspect-square`、棋盘 hatched、标题 `h3` + 描述；在桌面为错落/两列宽布局（`lg:col-span-6`、棋盘绝对定位 `lg:absolute lg:inset-y-0 lg:right-[calc(50%...)]`）。
5. **Footer**。

### 7.2 对局库 `/games`
- H1：`Master games`（`text-6xl font-semibold sm:text-7xl`；桌面 72px、移动 60px）。右侧/下方统计：`432,591 games from 1749 to 2026` 小字；三个大数字块 `Title matches 54`、`Candidates 36`、`Elite events 375`（数字 `font-display text-6xl sm:text-8xl font-bold tabular-nums`；标签 `text-sm text-muted`）。
- 搜索表单（见 5.2）：3 个字段 + `Search`；`More filters` details 含 4 个 select/inputs + 复选框。
- 无查询时展示：
  1) **Latest world championship showcase**：kicker 全大写小字（`Latest world championship · 2026 · Geneva, Switzerland`），比分 `Sindarov 7.5–5.5 Dommaraju`，句子（3 胜 1 负 9 和），13 个棋谱按钮（默认第 12 局 active），图例（Won/Drawn/Lost），CTA `All 13 games of the match`；右侧棋盘卡 + `Game 12: Dommaraju vs Sindarov, 0-1` + 说明 “The position Sindarov won from. Open it to find the moves that got there.”。
  2) **World championship matches**：53 行列表（年份 + 主标题 + 副标题/比分 + note），`ol columns-2 xl:columns-3`，1984 年注明 “Stopped after 48 games with no result” / `25–23`。
  3) **Candidates**：36 项网格 `grid-cols-2 sm:grid-cols-4 lg:grid-cols-6`，每项年份 + 冠军/局数，`font-display text-3xl` 年份。
  4) **Elite events**：多个赛事卡（Tata Steel Masters 46 editions, 1953–2026; 2026: Nodirbek Abdusattorov；Dortmund、FIDE World Cup 等共 25 项），移动单列 / 桌面网格；每卡 122px 移动。
  5) **Start with one of these**：4 张卡（Mikhail Tal vs Topalov 1999 / 353367；Karpov vs Kasparov 1985 / 352542；Aronian vs Anand 2013 / 194136；Fischer vs Spassky 1972 / 350819）；每卡棋盘 + 标题 `White vs Black, Year` + 一句故事说明。
  6) **Super grandmasters**：标题 + 5 个可交互筛选标签（`All time`, `Playing now`, `Legends`, `Before ratings`, `World champions`，`aria-pressed`），说明 `Ordered by highest classical rating`（World champions 为 `Most recent champion first`），列表 60/60/60/60/18 行；每行 rank / 姓名 / 年份与局数 / rating。
  7) **Openings**：24 行（Sicilian Defense 71,308 等），说明 `Ordered by number of games. Each opens on a board.`；每行名称 + 数量，点击进入开局。
- 移动端特殊：原站页面因 showcase 卡片固定 `w-[422px]` 在 390 视口产生 **438px 横向溢出**（`overflow-x-clip` 只裁切不消除 scrollWidth）；整页截图宽 438、高 16202。复刻为像素一致保留该溢出，而用户另提移动端字号优化时需注意此冲突。
- 交互：标签切换、点击谱按钮切换右侧棋盘（客户端即时更新，不刷新整页）；筛选提交跳 `/games/search?...`；行点击跳 `/game/[id]`。

### 7.3 搜索页 `/games/search`
- 与 `/games` 相同 H1 + 搜索表单（值预填），下方 `<section class="mt-6 border-t border-line pt-6">`。
- 结果头：`h2#results.text-3xl.font-semibold`；统计行 `mt-1 tabular-nums text-muted` 例：`6,718 games: 3,397 won, 2,241 drawn, 1,080 lost. Peak rating 2882`（复刻数据不同：按真实 432,591 库计算）。
- 排序导航 `aria-label="Sort by"`：`Strongest players`（默认）、`Newest`、`Oldest`、`Shortest`；当前 `aria-current` + `bg-tint font-semibold text-accent`；其余 `text-muted hover:text-ink`；链接保留查询参数。
- 结果列表 `ul.mt-4.divide-y.divide-line.border-y.border-line.bg-surface`；每页 40 行；行 `a.grid grid-cols-[1fr_auto] ... md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_auto]`，含双方比分（½/1/0，胜者 `font-semibold`）、棋手名/等级分、开局/赛事、年份与步数。
- 分页：`nav.mt-4.flex.gap-3`，`1 to 40 of 6,718` + `Prev`/`Next` `.button`。
- 空结果/错误态：保持同一表单 + 提示。

### 7.4 开局 `/openings`
- H1 `Openings`（`text-5xl font-semibold sm:text-6xl`）；右侧搜索表单 `input[name=name]` + `Open`。
- 8 张精选卡片（4 列桌面；2 列移动）：Sicilian Defense、Ruy Lopez、English Opening、Queen's Gambit Declined、King's Indian Defense、French Defense、Nimzo-Indian Defense、Caro-Kann Defense。
  - 卡片棋盘用经典棋子、无 drop-shadow、hatched 浅格？实际精选卡为 hatched/纯色混合按原站；标黄色最后两格。
  - 名称 `.marker` 样式（黄色底）；棋盘下方小字开局分类/走法；整卡链接到 `/openings/[slug]`。
- 其余 16 行固定列表（Slav、Indian、Italian、Queen's Indian、Semi-Slav、Queen's Pawn、Catalan、Grünfeld、King's Indian Attack、QGA、Modern、Petrov、Zukertort、Bogo-Indian、London、Benoni），每行名称 + 数量；`ul` 位于 section 外。

### 7.5 开局详情 / 线路
- `/openings/[slug]`：棋盘 + 标题/说明 + Prev/Next 走法控制 + 来源/计划文字；棋盘坐标在棋盘外。
- `/openings/line`：`?name=Sicilian+Defense` 客户端重定向到 `/openings/sicilian-defense`；未知名称停留在本页，显示 `No opening is called "xyzzy". Try its main name, like Sicilian, London or Caro-Kann.` + `Choose another opening` 链接。

### 7.6 对局页 `/game/[id]`
- **标题区**：`h1.text-4xl.font-semibold.sm:text-5xl`：`Aronian vs Anand, 2013`（年份在 `.font-normal.text-muted.tabular-nums` span 内）；下方 “You follow” 分段控件（`flex flex-wrap items-center gap-x-5 gap-y-2 text-sm`；内层 `flex flex-wrap items-center gap-1 rounded-lg border border-line p-1`；`span.px-2.text-muted` You follow + 两个 `role="radio"` 按钮 36px 高、选中 `bg-accent font-semibold text-on-accent`）；`Full analysis` 链接（`text-accent underline underline-offset-4`，href `/game/194136?view=analysis&ply=0`）。
- **三区布局**（桌面 `.workspace.workspace-rail`）：
  - 左 `.rail`：Words 词表（`section aria-label` + `h2.text-lg.font-semibold` + `dl.mt-1.5.grid.gap-1.5.text-xs.leading-relaxed`，`dt inline font-semibold` / `dd inline text-muted`）；移动端顺序调整（Words 在页面上方/下方由 CSS 决定）。
  - 中：棋盘区（玩家行 + eval bar + 棋盘 + 文件/rank + 控制行）+ 下方故事 `.talk`。
  - 右：Plans 侧栏卡（`mt-3`；白/黑计划 tab；计划列表；进度条；`details` opening goals 折叠）。
- **玩家/控制**：同 4.3；控制按钮 44×44 图标（上一步/下一步/翻转）+ `Analyse this position`（`button-primary mt-6 w-full sm:w-auto` 或页面内 `mt-2 h-11 w-full text-sm`）。
- **故事区（`.talk`）**：章标题 `Chapter 1 of 5`、大标题、`Intro`、关键步列表（4 条 194136 动画/说明）、Opening goals、Start 按钮；每节 1px 顶线、24px padding-block。
- **Plans 卡精确结构**：见 5.4；194136 示例白方计划 “Bring out the knight on b1, the bishop on c1, the bishop on f1 and the knight on g1”；黑方计划类似；进度 `17–19 / Go after White's weak pawn on d4`；进度条 3 段（第一段即使 0/3 也显示 accent）。
- **状态**：加载中骨架；404 页面；终局结果；翻转盘面；`?view=analysis` 由客户端检测后渲染分析视图。

### 7.7 分析视图 `/game/[id]?view=analysis&ply=N`
- **Header 区**：H1 `{White} 0-1 {Black}`（`text-4xl font-semibold sm:text-5xl`）；下方 `p.mt-1.text-sm.text-muted` 开局/赛事/日期（日期 `YYYY-MM-DD`）；链接 `Take me through this game`（`inline-flex min-h-9 items-center text-sm text-accent underline underline-offset-4`，href 返回 `/game/[id]`）。
- **三列 `.workspace`**：左 `section.lg:sticky.lg:top-4`（棋盘区 640px 桌面）、中 `div.talk`（416px）、右 `aside.grid.min-w-0.gap-6.lg:col-span-2.xl:col-span-1`（272px）。
- **左列**：棋盘（`variant=colored`、现代棋子、`coordsOutside`、无 border）+ 玩家行 + 评测条 + 控制行（`Go to the start`, `Back`, `Next`, `Turn the board round`；按钮 44px / Next `button-primary flex-1`）+ 评估句 `p.mt-3.min-h-6.text-sm.text-muted`（“The position is about equal.”）。
- **中 `.talk`**：
  - 模式切换 `Read` / `Analyse` / `Guess White` / `Guess Black`（`role="group" aria-label="How to study this game"`，外层 `flex rounded-md border border-line bg-surface p-0.5`，选中 `min-h-9 rounded-sm px-3 text-sm bg-tint font-semibold text-accent`）。
  - `Read`：`Starting position`（“Press Next, or the right arrow key on your keyboard. You can also drag any piece to try your own move and see what Stockfish thinks of it.”）；`Best moves for White`（`h3 text-2xl`，右侧 `Looking deeper...`；`ol.mt-2.divide-y.divide-line`；`li.py-2.5`；评估 `w-16 text-sm font-semibold tabular-nums` + `button .marker` 着法 + 简短标签 `Best`/`Just as good` + `Why?` 按钮）；`What masters play`（游戏数、白胜/和/黑胜百分比、分支列表）；`What they aim for`（白/黑 tabs）；`Games to learn it from`；`What's in danger?`；`Who is better here, and why?`。
  - 每个 section 符合 `.talk > *` 分隔规则；`aria-label` 与屏幕阅读器文本完整。
- **右 aside**：
  - `FIGURE`：`White's winning chance` + `figcaption` 标题/起始百分比；`relative mt-2 h-28` 区域图（概率曲线/滑块）；
  - `Key moments` 列表：`li > button.grid.min-h-10.w-full.grid-cols-[5.5rem_1fr] ...`，左侧着法 `font-medium tabular-nums`，右侧一句原因；
  - `Moves`：同 5.4，名单可点击、当前 `aria-current=step`；
  - `How the game went`；
  - `Review`：准确率表 `table.mt-2.w-full.text-sm.tabular-nums`，头行 `border-b border-line text-muted`；`Accuracy 92.6% / 98.4%`；
  - `Plans`：缩略计划列表。
- **交互**：`Next`/`Back`/方向键更新 ply 与 `history.replaceState` URL；`Analyse` 切到自选着法（拖子/点击）并显示 Stockfish 最佳候选（MultiPV）；`Guess White/Black` 进入猜招模式；URL 可刷新恢复。
- 页面高度目标：桌面 3401、移动 4974；移动单列堆叠，board 宽 358 内。

### 7.8 `/play`
#### 设置态（初始）
- `<h1 class="sr-only">Your game against the coach</h1>`；主内容装载色彩/难度表单（复刻目前为可见 H1 或统计）。
- 表单字段组：`Your colour`（`side`: `w`=White / `b`=Black / `random`=Random），`Your coach's strength`（`level`: `hard`=Hard / `full`=Extra hard）。
- 选项为 48px 高胶囊式 label，选中 `border-accent bg-accent font-semibold text-on-accent`，未选 `border-line bg-surface hover:border-muted`；`input.sr-only`，焦点环在 label 上。
- 复选框 `Ask me questions, and stop me when I make a mistake`（默认勾选，20px `accent-accent`）；提交 `Start playing`（`button-primary mt-6 h-12 w-full text-lg`）。
- 页面高度 1060（1440）/1390（390）；footer 保持统一。

#### 对局态
- 顶部 `h1.sr-only` + 状态句 `p.text-2xl.font-semibold.sm:text-3xl`（`Your turn. You're White.` / `Coach is thinking…`）；下方 `.workspace`：左棋盘 section（640×772 桌面）、中 `.talk`（416px）、右 aside（272px，初始含 Moves 列表）。
- 左列棋盘区：玩家行 “Coach / Stockfish, hard” 与 “You (to move sr-only)”，评测条（`bg-ink` + 白色底部填充 5%–95%，数值如 `0.2`），棋盘 580px 现代棋子带 drop-shadow；控制行：上一个/下一个/翻转图标按钮 44×44 + `Take back`/`Resign`/`New game`；下方评估句。
- 中 `.talk`：顶部按钮组（初始 `Give me a hint`、`Show me plans`；有走法后加 `What's in danger?`、`Who's better?`）；空态文案 `Make your first move. Drag a piece, or click it and then click where it should go.`；对话区 `<section aria-label="Coach">`：
  - 玩家着法提示 `p.mb-4.flex.max-w-prose.items-start.gap-2`（20px Book 图标 + `e4 is a known opening move.`）；
  - 教练 `h2.text-4xl.font-semibold` `I played e5.`；
  - 解释 `p.mt-2.max-w-prose.leading-relaxed.text-lg aria-live="polite"` `It lets my bishop on f8 out.`；
  - 无“Good move”系统提示（正常着法只显示上述内容）。
- 右 aside：`Moves` 列表（`ol` 内每行 2.25rem 序号 + 1fr/1fr 双方着法；当前步黄色底 `bg-mark` + `aria-current=step`；每步 Book 图标）。
- 棋盘装饰：最后一步两格黄色 inset（`rgba(255,223,61,0.72)`）与目的格蓝色 inset（`rgba(26,63,208,0.4)`）；在 `e5` 后显示 e5→d4 蓝色箭头 + e5 书本徽章；复刻 Sound 与 localStorage 持久化保留（键 `studychess-play-v1`，刷新恢复局面/消息/设置）。

---

### 7.9 对局/教练弹窗（`.moment` dialog）

原站的弹窗不是 `alert()` 或自绘遮罩，而是原生 `<dialog class="moment">` + 内层 `.moment-card`，使用 `showModal()` 打开。

**触发路径（实测原站）**：`/play` 对局开始后 → 点击 `Show me plans` → 面板中点击 `Skip to the plans` → 点击 `Show it on the board`，此时弹出计划推演弹窗。`/game/194136`、分析视图的 `Why?` / review badges、`/play` 的 `Give me a hint` / `What's in danger?` / `Who's better?` 均为行内展开，不弹窗；对局页本身没有直接弹窗按钮。

**DOM 结构（原站实测）**
```html
<dialog class="moment" aria-label="Your plan, if I wait and only answer threats">
  <div class="moment-card relative grid overflow-y-auto rounded-2xl bg-surface
              shadow-[0_30px_80px_-20px_rgb(16_20_42/0.45)] ring-1 ring-line
              md:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] md:overflow-hidden">
    <button aria-label="Close and go back to the game"
      class="absolute top-3 right-3 z-10 grid size-9 place-items-center rounded-full text-muted">×</button>
    <div class="flex flex-col gap-3 bg-tint p-4 sm:p-5 md:max-h-[calc(100dvh-2rem)] md:overflow-y-auto">
      <!-- 左列：14px eval bar + Board 338×338、播放/暂停 + 着法进度、caption 卡片 -->
    </div>
    <div class="flex min-h-0 flex-col md:max-h-[calc(100dvh-2rem)] md:overflow-y-auto">
      <!-- 右列：PLAY IT OUT eyebrow、标题、WHERE THE LINE ENDS 卡片、
           着法 pills、WHY …? 解释卡片、sticky footer "Back to the game" -->
    </div>
  </div>
</dialog>
```

**几何（实测）**
- 桌面 1440×900：`dialog` 与 `.moment-card` 均为 `x=176, y=192.75, w=1088, h=514.5`；两列 `400px | 688px`，圆角 16px，`overflow:hidden`。
- 移动 390×844：`dialog`/card 为 `x=12, y=16, w=366, h=812`，单列；左块高 481、右块高 478，`max-height: calc(100dvh - 2rem)`，内部纵向滚动。
- 左侧内嵌棋盘 `grid-cols-[0.875rem_minmax(0,1fr)] gap-2`：14px 评估条 + 338×338 棋盘（桌面）；评估条白色填充 `bottom-0` 按胜率高度，标签 `bottom-2` 11px 等宽数字。
- 播放控件：36×36 圆形 `bg-ink text-on-accent` 播放键 + `h-1.5` 进度条 + `1/1` 等宽计数；caption `min-h-[4.5rem] rounded-lg bg-surface px-3 py-2.5`。
- 右侧：`header.pr-10`，eyebrow 为 `text-xs font-semibold tracking-wide text-accent uppercase`；标题 `text-3xl sm:text-4xl leading-tight font-semibold tracking-tight`；卡片 `rounded-lg border border-line p-3.5`；着法 pills `rounded-md px-2 py-1 text-sm`，当前 `bg-mark font-semibold text-ink`；footer sticky `border-t border-line bg-surface`。
- 文案样例：`PLAY IT OUT` / `WHERE THE LINE ENDS` / `About level` / `+0.4 before the line, +0.4 at its end.` / `WHY NF3?` / `Back to the game` / `Close and go back to the game`。

**打开 / 关闭 / 动效**
- 打开：`dialog.showModal()`；关闭：点击右上角 ×、点击遮罩（`event.target === dialog`）、按 `Escape`（`cancel` 事件 `preventDefault()` 后 state 关闭）、点击 `Back to the game`。关闭按钮 `aria-label="Close and go back to the game"`。
- `dialog` 背景为透明（`background:0 0; border:0`），最大宽 `min(68rem, 100vw - 1.5rem)`，最大高 `calc(100dvh - 2rem)`，`margin:auto`。
- `.moment > .moment-card` 动画 `moment-in .26s cubic-bezier(.2,.8,.2,1) both`（从 `opacity:0; transform: translateY(10px) scale(.98)` 到正常）。
- `.moment::backdrop`：`backdrop-filter: blur(10px) saturate(1.15)`、`background: #10142a4d`、动画 `moment-fade .2s ease-out both`（`opacity 0 → 1`）。
- `prefers-reduced-motion: reduce` 下禁用上述动画。

**复刻状态**：已在 `app/play/page.tsx` + `app/globals.css` 实现同款 plan 面板与 `.moment` 弹窗（`Show me plans` → `Before I show you` → `Skip to the plans` → `Follow this plan` / `Show it on the board`），桌面弹窗实测几何 `[176, 192.75, 1088, 514.5]` 与原站一致。

## 8. 动效与交互规则

### 8.1 过渡与动画清单（精确）
| 名称 | 触发/对象 | 时长/曲线 | 起始 → 结束 |
|---|---|---|---|
| 默认过渡 | Tailwind `transition-*` | `.15s cubic-bezier(.4,0,.2,1)` | 颜色/边框/背景/translate |
| 按钮按下 | `.button:active`, `.button-primary:active` | 同一默认过渡 | `translateY(1px)` + 背景 tint/accent |
| 棋子平移 | `.opening-piece` left/top | `.5s cubic-bezier(.22,.8,.3,1)` | 任意格 → 目标格 |
| 棋子落地 | `.opening-drop` `piece-lands` | `.52s cubic-bezier(.2,.8,.3,1)` backwards | opacity 0 + `translateY(-90%)` → 原位 |
| 场景卡片 | `.opening-card` | `.22s ease-out` | opacity 0 + `translateY(.75rem)` → 1 / none |
| 轨迹线 | `.opening-trail` | `.25s ease-out` | opacity 0 → 1 |
| Marker | `.marker` | `.18s ease-out` | background-size 0% 78% → 100% 78% |
| Callout | `.callout` | `.18s ease-out both` | opacity 0 + scale(.92) → 1 |
| Moment 卡片 | `.moment > .moment-card` | `.26s cubic-bezier(.2,.8,.2,1) both` | opacity 0 + translateY(10px) scale(.98) → 1 |
| Moment 背板 | `.moment::backdrop` | `.2s ease-out both` | opacity 0 → 1；`backdrop-filter: blur(10px) saturate(1.15); background: rgb(16 20 42 / 0.30)` |
| 骨架屏 | `.skeleton` | Tailwind pulse | 背景 `--line`，圆角 8px；reduced-motion 关闭 |
| 迟到内容 | `.late` | `1ms .3s both` | visibility hidden → visible |
| 评测条变化 | `/play` 填充 | `duration-300 ease-out`，reduced-motion 关闭 | height 动画 |

### 8.2 交互模式
- **滚动驱动**：首页 Hero 不是点击轮播；由窗口 scrollY 驱动 `--rise`、`--tilt` 和 scene 切换；在 `prefers-reduced-motion` 下关闭棋子/卡片/轨迹过渡（仍可滚动）。
- **Hover**：只在 `@media (hover:hover)` 生效（触屏不触发粘滞 hover）。按钮边框变 `--muted`、主按钮变 `--accent`；列表行/标签 hover 底变 `--tint`；棋盘可拖拽/点击选中；链接下划线常驻。
- **Focus**：统一 2px `--accent` outline + 2px offset；分段 label 用 `has-focus-visible` 镜像焦点环；`sr-only` 输入保留键盘可达。
- **键盘**：分析视图 `Next/Back` 支持左右方向键；`Escape` 关闭 moment 弹窗（若有）；按钮/表单原生语义。
- **棋盘拖拽**：`/play` 与 analysis 支持拖拽或点击选中→目标格；非法格无反馈或回退；翻转按钮同步坐标字母/数字与棋子方向。

---

## 9. 图像、图标与资产清单

### 9.1 位图/外部图片
- 原站 **0 张 `<img>`**（首页 HTML 实测）；无照片、无插画、无课程缩略图；背景无 `url()` 图片（CSS 非字体 URL 为 0）。
- 所有视觉资产为 inline SVG（首页 158 个 `<svg>`）与 CSS 渐变/阴影。

### 9.2 图标
- 品牌三角形 `▶`（header CTA `Play your coach`）：inline SVG 10–12px 播放三角。
- 书本图标 Book：20×20（玩家走法提示）、16×16（Moves 列表），线框风格，`stroke: currentColor`。
- 控制图标：上一步/下一个/翻转（双向箭头）；44×44 按钮内 20px SVG。
- 箭头：棋盘箭头独立 SVG 2048 viewBox，带 marker 箭头。
- 展开 chevron / 关闭 X（details/mobile menu）；全部 inline SVG，无 icon font、无 emoji。
- 图标按钮 `aria-label`/`title` 完整（如 `Move one step back`、`Turn the board round`）。

### 9.3 棋子
- 两套 12 枚 SVG（classic 静态大细节 / modern live 紧凑）；`viewBox 0 0 45 45`。
- 复刻文件落盘：`public/pieces/{w,b}{K,Q,R,B,N,P}.svg`、`public/pieces/big_*.svg`，运行时内联进 `lib/pieces.ts`（`PIECES`、`PIECES_NO_SHADOW`、`PIECES_CLASSIC`）以避免 `<img>` 光栅差异。
- 颜色/描边/填充规则：白 `fill:#fff`，黑 `fill:#000`；描边 `#000`，内高光 `#ececec`；均带 `stroke-width:1.5` classic 与紧凑 modern 参数。

### 9.4 字体文件
- 7 个 woff2 分片（见 2.4），通过 CSS `@font-face` 服务；用 `next/font` 复刻同名族，variable 字重避免静态字重栅格差。

---

## 10. 内容与语气清单（原站英文原文）

### 10.1 通用
- 品牌：`studychess`（header）/ `study.chess`（footer、首页巨字，句点为蓝色块）。
- 导航：`Master games`、`Openings`、`Play your coach`。
- 404 / 表单提示（见各页）。
- 页脚：见 4.1 两段（版权链接顺序：Lumbra's Gigabase → CC BY-NC 4.0 → PGN Mentor → Lichess broadcasts → Stockfish.js；无额外“Original:”前缀）。

### 10.2 关键文案
- 首页：`Learn the plans in master games, and practise them against a coach.`；按钮 `Play your coach` / `Choose a master game`；六个 scene 文案及棋盘步骤（见 7.1）。
- `/games`：`Master games`；统计 `432,591 games from 1749 to 2026`、`Title matches`、`Candidates`、`Elite events`；showcase “Latest world championship · 2026 · Geneva, Switzerland”；“Sindarov 7.5–5.5 Dommaraju”；“Sindarov takes the title from Gukesh Dommaraju, winning 3 games to 1 with 9 drawn.”；tabs `All time / Playing now / Legends / Before ratings / World champions`；`Ordered by highest classical rating`；`Ordered by number of games. Each opens on a board.`；`Start with one of these`。
- `/openings`：`Openings`；搜索占位；8 张卡标题；`No opening is called "…". Try its main name, like Sicilian, London or Caro-Kann.`；`Choose another opening`。
- `/game`：`You follow`；`Full analysis`；`Chapter 1 of 5`；`Plans`、`Words`、`Key moves`、`Opening goals`；194136 四条关键步：`12... Let the pawn on h7 go to get active`、`15... Plant the bishop on d4`、`16... Plant the knight on g4`、`16... Let the knight on g4 go to get active`（展示上可能对应 `16.`/`16...` 区分；复刻最终以原站 DOM 文案为准）。
- `/play`：`Your colour`、`Your coach's strength`、`White/Black/Random`、`Hard/Extra hard`、`Ask me questions, and stop me when I make a mistake`、`Start playing`；对局态 `Your turn. You're White.`、`Coach`、`Stockfish, hard`、`Take back`、`Resign`、`New game`、`Give me a hint`、`Show me plans`、`What's in danger?`、`Who's better?`、`Make your first move. Drag a piece, or click it and then click where it should go.`、`e4 is a known opening move.`、`I played e5.`、`It lets my bishop on f8 out.`。
- analysis：`Take me through this game`、`The position is about equal.`、`Press Next, or the right arrow key on your keyboard. You can also drag any piece to try your own move and see what Stockfish thinks of it.`、`Best moves for White`、`Looking deeper...`、`What masters play`、`What they aim for`、`Games to learn it from`、`What's in danger?`、`Who is better here, and why?`、`White's winning chance`、`Key moments`、`Moves`、`How the game went`、`Review`、`Plans`。

---

## 11. 实现指引（面向当前 Next.js / Tailwind 复刻）

### 11.1 Token 与基础样式
1. 在 `app/globals.css` 的 `:root` 定义完整 15 个调色变量与字体变量（见第 2 节），不要用近似色；Tailwind v4 可 `@theme` 映射 `--font-sans`/`--font-display`。
2. 全局：
   - `html/body` 白底 + `--ink`；`body { -webkit-font-smoothing: antialiased; }`；`html { color-scheme: light; }`。
   - `h1,h2,h3 { font-family: var(--font-display); text-wrap: balance; letter-spacing:-.005em; line-height:1.08; }`；`h4,h5,h6` 同 display。
   - `:focus-visible` 统一 2px accent。
3. 字体使用 `next/font/google` 或本地变量字体，**必须 variable 字重**（Atkinson 200–800，Sofia 1–1000）；否则 500/600 字重与原站栅格不一致。

### 11.2 组件层（精确复制）
- 以第 5 节的 `.field`/`.button`/`.button-primary`/`.choice`/`.workspace`/`.rail`/`.talk`/`.hatched`/`.highlight`/`.marker`/`.opening-*` 原文写入 `@layer components`；不要只用 Tailwind 工具类拼出近似值（尤其按钮 hover 边框、active 位移、disabled opacity）。
- `.talk > *` 分隔线规则与 `:first-child` 的桌面 padding-top 40px 必须保留；否则对局/分析页高度会偏差几十像素。
- `.workspace.workspace-rail` 必须用于 `/game/[id]` 与 analysis；不要用旧自定义 `.game-grid` 覆盖（未分层 CSS 优先级会破坏四列布局）。
- 距离/页高极易受字号、行高、padding 影响：每改一处都重新核对 `/games`（6590 / 438×16202）、`/game`（1442 / 2415）、analysis（3401 / 4974）、首页（6406 / 7005）等目标，再调容器底部 padding 补偿。

### 11.3 棋盘
- 棋盘使用 CSS Grid 8×8；浅/深格色写死为 token；hatched 仅用于静态展示/卡片（`Board variant="hatched"`），活动棋盘纯色 `variant="colored"`。
- 两套棋子内联 SVG：静态卡片/`/openings` 用 classic（无阴影）；`/play`、`/game` 用 modern + drop-shadow；首页教练/库棋盘用 modern 无阴影（取决于原站对应变体）。用 `dangerouslySetInnerHTML` 注入已提取的 SVG 字符串，确保与原站光栅化一致。
- 棋盘坐标放棋盘外：left rank 列 + 底部 file 行；`coordsOutside` 时移除 `border-2`；live 棋盘 wrapper 使用圆角 + 多层阴影；静态卡片保留 `border-2 border-ink`。
- 棋子/高亮层：`bg-mark` 高亮、`ring-4`、inset 色彩、SVG 箭头、Book 徽章均作为绝对定位图层叠在格子上；层顺序：格子 → caret/inset → 棋子 → 高亮遮罩/圆环 → 箭头/徽章。

### 11.4 交互
- 首页 Hero 滚动：用 `requestAnimationFrame`/scroll listener 写 `--rise`、`--tilt`（按 7.1 公式），并切换 6 个 `data-on` 卡片；`prefers-reduced-motion` 时直接设稳定态。
- `/play` 与 analysis：棋盘交互用 chess.js；点击/拖拽 → 目标格；每一步评估前/后（Stockfish worker）计算 eval/损失；分析模式 `Next/Back` 更新 URL query（`window.history.replaceState`）并支持方向键；URL 直开 `?view=analysis&ply=N` 时初始化到该 ply。
- 表单用 GET 语义（`/games/search`、`/openings/line`）并序列化全部字段（包括 `side=any&result=any` 与空字符串）；不要用客户端 state 丢失原生可分享 URL。
- 动效只对 `transform`/`opacity`/`left`/`top`（原站即如此）；`prefers-reduced-motion` 全部关闭。

### 11.5 已知原站怪癖 / 兼容注意
- `/games` 移动端有 438px 横向溢出（body 裁切但 scrollWidth 为 438）；若目标为像素一致需保留，若目标是“移动端友好”则属于有意偏差（见 12.2）。
- 原站 `Atkinson Hyperlegible Next` 构建时无 override 警告但不影响渲染；复刻使用同字体时保留该警告即可。
- `@media (hover:hover)` 之外的 hover 工具类可能不生效；触屏上避免依赖 hover 才能看到的信息。
- 原站页面高度随字体与异步内容（game plan、analysis 数据）变化；视觉回归需在字体 ready + 加载占位消失后截图。

---

## 12. 复刻对照与未决事项

### 12.1 已复刻并验证的要点（截至最近一次验证）
- 视觉回归 26 项（5 路由 × 2 视口 × 视口/整页 + 6 个首页滚动状态）全部同尺寸；严格无噪声底阈值（任意通道差异）下最大差异 0.20%，多数为 0.00%–0.09%，22/26 字节级一致。
- 首页 Hero 滚动 6 状态、教练棋盘 FEN/高亮/圈、Library 4 卡 FEN/高亮与描述已与原站对齐。
- `/games` 表单序列化、5 个 Super-grandmasters 标签数据、showcase 默认第 12 局与 13 谱按钮、Start 卡片 FEN/高亮/说明、玩家榜 60 行、Openings 24 行已对齐。
- `/game/194136` 四列布局、Words/Plans/故事文案、棋盘几何/现代棋子/评测条与 curated 四条关键步已对齐；分析视图（Read/Analyse/Guess）已实现结构、URL 与交互。
- `/play` 设置态 0.00%，对局态（e4/e5）1.56% 原始差异（主要来自阴影抗锯齿与 2px 评测填充边缘；>24 通道差约 0.003%）。

### 12.2 有意偏差（需在文档/评审中注明）
1. **移动端标题字号**：用户明确要求“移动端时，标题的字号不应该太大”，复刻新增 `@media (max-width:639px)` 覆盖（h1 ≤35–40px、h2 28–32px、`.opening-name` 缩小），与原站移动端大标题（如 `/games` 60px）不一致；桌面端保持原样。该偏差会改变移动整页截图，需在验收中豁免/更新基线。
2. **中英双语**：原站仅英文；复刻保留 zh/EN 切换与翻译文案（但为像素一致在默认视觉中隐藏/不改变英文布局）。中文长文可能引入换行差异。
3. **真实数据与功能**：复刻使用真实 432,591 局 SQLite 语料（1783–2026）与真实 Stockfish/规则教练；原站展示的部分统计/冠军叙事（54/36/375、1749 起）在复刻显示层对齐，但搜索页结果排序/姓名缩写与棋局库内容不同；这是数据差异，不是设计 token 差异。
4. **页脚署名**：为忠实呈现原站视觉，页脚已镜像原站 Lumbra's Gigabase / PGN Mentor / Lichess broadcasts 文案；实际语料来源说明保留在 README/audit 文档，避免埋没真实来源。
5. **字体微栅格**：跨浏览器会话抗锯齿存在不可消除的亚像素差（典型 <0.2%），已记录在 `audit/diff-localization.md`。

### 12.3 尚未覆盖/建议后续
- 本次 Firecrawl CLI 缺失：若后续环境可用，按 skill 重跑 `firecrawl scrape "https://study-chess-silk.vercel.app/" --format branding,markdown,images --full-page-screenshot --json -o .firecrawl/design-reference.json` 并补齐品牌字段与外部图片清单；当前证据已足以支持设计系统实现。
- 未逐一采集 hover/focus/active 的截图；所有交互态来自 CSS 规则与 DOM 探针。
- 未采集 `/games` 全部 53 场标题赛的逐条文案、全部 36 届候选人赛与 25 项精英赛的完整文案（页面数据已在复刻/研究文档中按原站抓取呈现）。
- analysis 视图的完整多状态内容（不同 ply 的 Stockfish 多 PV、大师统计、Guess 模式评分）尚需与原站逐状态对照；目前仅验证初始与 `Next` 基本交互。
- `/play` 长时间对局、教练不同强度、提示/危险/计划/谁更好四个面板的逐状态截图未与原站逐一 diff。

---

## 13. 参考证据速查
- 原站 CSS：`.firecrawl/site.css`（token 在 `:root`；组件在 `@layer components`；首页动效在尾部 `.opening*`、keyframes）。
- 原站 HTML：`.firecrawl/home.html`。
- 计算样式：`.firecrawl/home_design.json`、`.firecrawl/{games,openings,play,game,analysis}_{1440x900,390x844}_design.json`、`.firecrawl/comp_*.json`。
- 截图：`.firecrawl/design-reference.png`（首页 1440）、`.firecrawl/games-reference.png`、`.firecrawl/openings-mobile-reference.png`；完整基线在 `audit/screenshots/original/` 与 `docs/design-references/`。
- 行为/页面拓扑：`docs/research/PAGE_TOPOLOGY.md`、`docs/research/BEHAVIORS.md`、`docs/research/GAME.md`、`docs/research/components/*.spec.md`。
- 视觉验证记录：`audit/visual-report.md`、`audit/diff-localization.md`、`audit/final-verification.md`。
