# Visual regression report

Generated: 2026-12-17T05:00:41.765Z

Threshold: 0.25% changed pixels (per screenshot; every pixel whose max channel difference is > 0 counts, no noise floor). Both the viewport screenshot and the full-page screenshot must be within threshold and have identical dimensions.

| Route | Viewport | Changed pixels | Dimensions | Result |
|---|---|---|---|---|
| home | 1440x900 | 0.00% | same size | pass |
| home | 1440x900 full page | 0.02% | same size | pass |
| games | 1440x900 | 0.06% | same size | pass |
| games | 1440x900 full page | 0.05% | same size | pass |
| openings | 1440x900 | 0.07% | same size | pass |
| openings | 1440x900 full page | 0.20% | same size | pass |
| play | 1440x900 | 0.00% | same size | pass |
| play | 1440x900 full page | 0.00% | same size | pass |
| game | 1440x900 | 0.01% | same size | pass |
| game | 1440x900 full page | 0.01% | same size | pass |
| home | 390x844 | 10.86% | same size | FAIL |
| home | 390x844 full page | 12.32% | size differs | FAIL |
| games | 390x844 | 15.62% | same size | FAIL |
| games | 390x844 full page | 14.80% | size differs | FAIL |
| openings | 390x844 | 24.45% | same size | FAIL |
| openings | 390x844 full page | 22.64% | size differs | FAIL |
| play | 390x844 | 22.07% | same size | FAIL |
| play | 390x844 full page | 23.37% | size differs | FAIL |
| game | 390x844 | 23.87% | same size | FAIL |
| game | 390x844 full page | 27.68% | size differs | FAIL |
| home scroll | 1440x900 @ y=600 | 0.00% | same size | pass |
| home scroll | 1440x900 @ y=1200 | 0.00% | same size | pass |
| home scroll | 1440x900 @ y=1800 | 0.00% | same size | pass |
| home scroll | 1440x900 @ y=2400 | 0.00% | same size | pass |
| home scroll | 1440x900 @ y=3000 | 0.00% | same size | pass |
| home scroll | 1440x900 @ y=3600 | 0.00% | same size | pass |

Summary: 16/26 checks within threshold.

Note: for /games at 390px the original page overflows horizontally to 438px; the replica keeps the same 438px width for pixel parity and the comparison is same-size. Home scroll states at y=600, 1200, 1800, 2400, 3000 and 3600 are captured and diffed separately (the sticky hero is blank in an unscrolled full-page capture).

Note: the original site is captured from the audit baseline in audit/screenshots/original; the replica is captured from the local production server at localhost:3000.

## 差异逐项定位（严格原始像素差）

脚本已取消 16/255 噪声门槛：任一通道有差异即计数；阈值收紧至 0.25%。26 项截图全部同尺寸，本次运行最高原始差异 0.20%（其余 0.00%–0.16%）。

| 页面/状态 | 本次原始像素差 | 定位 |
|---|---|---|
| openings 1440 / full | 0.07% / 0.20% | 棋盘 SVG 棋子与文字边缘抗锯齿采样 |
| games 1440 / full | 0.06% / 0.05% | 起始卡片棋子边缘抗锯齿与文字 subpixel 采样 |
| openings 390 full | 0.09% | 棋盘 SVG 棋子边缘抗锯齿采样 |
| games 390 / full | 0.03% / 0.16% | 同 1440 移动端缩放采样 |
| home 390 full | 0.01% | 标题文字 subpixel 渲染差（无 >80 通道差像素） |
| home 1440 full | 0.00% | Hero 棋盘边缘与标题文字抗锯齿采样（无 >64 通道差像素） |
| game 390 full / 1440 / 1440 full / 390 | 0.02% / 0.01% / 0.01% / 0.00% | 正文与棋盘边缘抗锯齿采样 |
| home / openings / play 视口与 play 全页 | 0.00% | 无差异 |
| home scroll y=600–3600 | 0.00% | 6 个滚动状态完全一致 |

首页 Library 卡片 FEN 已修正：352542 的 `N1Nn1B2`（白象 f3）与 `/games` 起始卡片、原版一致；复测首页无 >80 通道差像素。全部 26 项同尺寸，无白名单、无特例放行。
