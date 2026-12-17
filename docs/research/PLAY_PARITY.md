# /play 原站对照基线（2026-12-17）

## 冻结证据
- 桌面 1440×900，固定测试序列：`Start playing`（White / hard）→ `e2`→`e4`，原站该次回复 `I played e5.` / `It lets my bishop on f8 out.`
- 原站状态截图与 JSON：`audit/play-states/original/{setup,active,e4,hint,danger,better,plans1,plans2}.{png,json}`
- 复刻状态：`audit/play-states/replica/` 同结构文件
- 弹窗桌面几何基线：`audit/play-states/original/modal-viewport.png`，`dialog.moment` / `.moment-card` = `[176, 192.75, 1088, 514.5]`
- 移动端：390×844 下 `scrollWidth == 390`，弹窗单列（`max-height: calc(100dvh - 2rem)`）

## 原站行为记录
- 设置页：`h1.sr-only` = `Your game against the coach`；`side` 单选 w/b/random；`level` 单选 hard/full；`Ask me questions, and stop me when I make a mistake`；`Start playing`。
- 开始后：状态行 `Your turn. You're White.`；按钮 `Give me a hint` / `Show me plans`；首步提示 `Make your first move. Drag a piece, or click it and then click where it should go.`
- e4 后：玩家行带 Book 图标 + `e4 is a known opening move.`；教练 `I played e5.` + `It lets my bishop on f8 out.`；按钮变为 `Give me a hint` / `What's in danger?` / `Show me plans` / `Who's better?`；右侧 `Moves` 出现 `1. e4 e5`。
- Hint：点击后按钮变 `Another hint`；无迫在眉睫威胁时显示 `Black isn't threatening to win anything right away, so you have time to improve your position.`
- Danger 面板：`What's in danger?` + `Close` + `Your pieces` / `Nothing of yours can be won right now.` + `Their pieces` / `There's nothing you can simply take.`
- Better 面板：`Who is better, and why?` + `Close`，异步计算期间显示 `Trying each piece on other squares, to see what matters...`，完成后显示局面判断与双方子力。
- Plans：`Show me plans` → `Hide the plans` + `Before I show you` + `Skip to the plans` + `Which of your pieces isn't playing yet?` / `Click a knight or bishop that's still at home.` / `I don't know`；跳过后面板显示 `Your plans here` + `Close`、计划标题、步骤与说明、`Follow this plan` / `Show it on the board`。
- 弹窗：`dialog.moment`，触发后桌面 `[176, 192.75, 1088, 514.5]`；关闭方式 × / Esc / 遮罩点击 / `Back to the game`。
- `localStorage`：原站 key `chess-study-play`（复刻为 `studychess-play-v1`，因源站 key 冲突/数据格式不同，按行为等价而非键名等价处理）。

## 已发现的非确定性与已知差异
- 原站教练首着不唯一：同一 `e4` 局面多次运行分别出现 `e5`、`c5`、`e6`、`g6`（规则解释随实际着法变化）。因此固定测试序列冻结了 `e4→e5` 这一次基线；复刻对同一序列确定性输出 `e5` 及同款解释。
- 原站 `plans2` 在 `e4/e5` 局面生成多套计划并延展页面到 1923px；复刻目前主计划（`Win my pawn on e5`: `Nf3` / `Nxe5` 及说明）已对齐，页面高度仍为 1332px（剩余差值需继续补齐第二套计划与 better 面板内容）。
- 原始像素差（无噪声下限）当前：setup 0.00%、active 1.64%、e4 2.16%、hint 2.32%、danger 3.11%、better 3.95%、plans1 3.99%、plans2 尺寸不一致；差异集中在文字抗锯齿与未补齐的面板内容，需继续收敛。
