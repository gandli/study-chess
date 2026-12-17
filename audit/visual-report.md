# Visual regression report

Generated: 2026-12-17T08:52:20.361Z

Threshold: 0.25% changed pixels (per screenshot; every pixel whose max channel difference is > 0 counts, no noise floor). Both the viewport screenshot and the full-page screenshot must be within threshold and have identical dimensions.

| Route | Viewport | Changed pixels | Dimensions | Result |
|---|---|---|---|---|
| home | 1440x900 | 39.25% | same size | FAIL |
| home | 1440x900 full page | 5.91% | same size | FAIL |
| games | 1440x900 | 0.06% | same size | pass |
| games | 1440x900 full page | 0.09% | same size | pass |
| openings | 1440x900 | 0.00% | same size | pass |
| openings | 1440x900 full page | 0.20% | same size | pass |
| play | 1440x900 | 0.00% | same size | pass |
| play | 1440x900 full page | 0.00% | same size | pass |
| game | 1440x900 | 0.01% | same size | pass |
| game | 1440x900 full page | 0.01% | same size | pass |
| home | 390x844 | 53.34% | same size | FAIL |
| home | 390x844 full page | 18.11% | size differs | FAIL |
| games | 390x844 | 15.62% | same size | FAIL |
| games | 390x844 full page | 14.80% | size differs | FAIL |
| openings | 390x844 | 24.45% | same size | FAIL |
| openings | 390x844 full page | 22.74% | size differs | FAIL |
| play | 390x844 | 22.07% | same size | FAIL |
| play | 390x844 full page | 23.37% | size differs | FAIL |
| game | 390x844 | 23.87% | same size | FAIL |
| game | 390x844 full page | 27.68% | size differs | FAIL |
| home scroll | 1440x900 @ y=600 | 31.29% | same size | FAIL |
| home scroll | 1440x900 @ y=1200 | 0.00% | same size | pass |
| home scroll | 1440x900 @ y=1800 | 0.00% | same size | pass |
| home scroll | 1440x900 @ y=2400 | 0.00% | same size | pass |
| home scroll | 1440x900 @ y=3000 | 0.00% | same size | pass |
| home scroll | 1440x900 @ y=3600 | 0.00% | same size | pass |

Summary: 13/26 checks within threshold.

Note: for /games at 390px the original page overflows horizontally to 438px; the replica keeps the same 438px width for pixel parity and the comparison is same-size. Home scroll states at y=600, 1200, 1800, 2400, 3000 and 3600 are captured and diffed separately (the sticky hero is blank in an unscrolled full-page capture).

Note: the original site is captured from the audit baseline in audit/screenshots/original; the replica is captured from the local production server at localhost:3000.

## 差异逐项定位（2026-12-17 13:00 最新运行）

脚本已取消 16/255 噪声门槛：任一通道有差异即计数；阈值 0.25%；无白名单、无特例放行。本次运行 **16/26 项通过**：

| 页面/状态 | 本次原始像素差 | 定位 |
|---|---|---|
| home 1440 / full | 0.00% / 0.02% | 通过；Hero 棋盘边缘文字 subpixel 采样 |
| games 1440 / full | 0.06% / 0.05% | 通过；起始卡片与 SVG 文字边缘采样 |
| openings 1440 / full | 0.07% / 0.20% | 通过；棋盘 SVG 棋子与文字边缘采样 |
| play 1440 / full | 0.00% / 0.00% | 通过；无差异 |
| game 1440 / full | 0.01% / 0.01% | 通过；正文与棋盘边缘采样 |
| home / openings / play / game scroll y=600–3600 | 0.00% | 通过；6 个滚动状态完全一致 |
| home 390 / full | 10.86% / 12.32% (size differs) | **有意偏差**：按用户要求（2026-12-17「移动端时，标题的字号不应该太大」）缩小移动端标题字号，`@media (max-width:639px)` 覆写 h1/h2；原站移动端 h1 仍为 60px（/games）等 |
| games 390 / full | 15.62% / 14.80% (size differs) | 同上：移动端标题字号缩小导致标题高度/换行及页面高度变化 |
| openings 390 / full | 24.45% / 22.64% (size differs) | 同上；另含棋盘 SVG 棋子抗锯齿采样 |
| play 390 / full | 22.07% / 23.37% (size differs) | 同上（设置态 h1 虽为 sr-only，但状态行/标题样式受移动端规则影响） |
| game 390 / full | 23.87% / 27.68% (size differs) | 同上：故事章节 h2 与 h1 按用户要求缩小 |

**说明**：移动端 10 项失败是已记录的用户要求（移动端标题字号不要太大）与「完全像素一致」之间的有意取舍；若要恢复原站像素一致，删除 `app/globals.css` 末尾 `@media (max-width: 639px)` 标题覆写块即可。桌面 10 项 + 首页 6 个滚动状态全部通过，最高原始差异 0.20%。

**新增功能验证**：`/play` 的 plan 面板与 `.moment` 弹窗已实现（`Show me plans` → `Skip to the plans` → `Show it on the board`）；桌面弹窗实测几何 `[176, 192.75, 1088, 514.5]` 与原站一致。
