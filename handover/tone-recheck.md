verdict: fail

# 《跑单》文案复检（R3，独立读者）

- 范围：`git pull` 后（HEAD `16834bc`）重读全部被改的卡与世界数据；对 `data/events/*.json`、`data/world/*.json`、`i18n/*.json` 做了全量关键词扫描（骑行时不安全的表述）。
- 结论：M01–M18 **全部已改掉**，安全类数值核对通过。但修复过程引入了 **3 条新的必改**（1 条英文被全局替换改坏，2 条标题与新内容对不上），所以判 fail。三条都是一行改动。

---

## 1. M01–M18 逐条核对

| # | 结果 | 核对依据 |
|---|---|---|
| M01 | 通过 | `evt_a_reg_gui_2` 正文、选项、结果、`reg_auntie_gui` bio[2] 都已是「旧雨披」，没有伞。**标题仍是「桂姨的伞 / Auntie Gui's Umbrella」，见 N2。** |
| M02 | 通过 | `evt_b_route_umbrella_stranger` 改成屋檐下躲两分钟；`take` 为 `stamina+3, timeMin-1`，`thanks` 为 `rating+2`，没有骑行用伞。**标题仍是「陌生人的雨伞」，见 N3。** |
| M03 | 通过 | `eq_earbuds`「单耳蓝牙耳机 / One-Ear Earpiece」，desc 只说停车接电话。 |
| M04 | 通过 | `short`：`timeMin-2, rating+2, tip+100`；`brave`：`stamina-8, timeMin-1`，无小费。冒险项没有任何收益项。 |
| M05 | 通过（有一点备注） | `go`：`stamina-6`，无小费；`slow`：`timeMin-2, rating+1, tip+50`。冒险项已无奖励。备注：`go` 的结果写「一路走得很慢」却没有时间损耗，而 `slow` 要付 2 分钟，见 S1。 |
| M06 | 通过 | `offer_mine` 改为备用未拆封筷子，`rating+3`，低于 `buy` 的 `rating+4`，且有取舍。 |
| M07 | 通过 | 全库搜索「小哥 / 哥哥 / 小伙子 / Young one」：`video_call`、`dorm_aunt`、`elder_phone`、`owner_kid`、`wang_1/2`、桂姨黑板都已中性。仅剩商家名「烤冷面小哥」（店名，可保留）。 |
| M08 | 通过 | `reg_teacher_wang` bio 0–3 与事件卡全部是「她」，en 一致。 |
| M09 | 通过 | 「一高一低」不违反事实（收 = 阴平，到 = 去声），en 对得上。**标点有小问题，见 S2。** |
| M10 | 通过 | 事件卡与小传都是「新民楼 301 / 401」，与 `bld_xincun_04` 一致，`note` 选项也改成「记下“401”」。 |
| M11 | 通过 | 小林 bio[0]、desc、事件卡全都是「别敲门，在开会」。 |
| M12 | 通过 | 陈姐 bio[2] 「傍晚」；全库 en 无 baby/toddler；`otpl_01` en 为 "little one"。 |
| M13 | 通过 | 全库无 Aohao；name、bio、两张事件卡都是 Ahao。 |
| M14 | 通过 | `mch_xincun_01` 改为「阿旺猪脚饭 / Awang's Pork Knuckle Rice」，boss 同步；没有残留。 |
| M15 | 通过 | 「没事，狗今天加餐了。」/ "It's fine. The dog got a bonus meal." 中英对得上。 |
| M16 | 通过 | `sheet.travelling` = "On the way: {mode}"；`route.walk` = "Walk"。 |
| M17 | 通过 | 事件卡与 bio[1] 都是「谢谢你，放得轻轻的。」 |
| M18 | 通过 | 诗读得通，en 语法正确；`reply` 结果「收到，也押了韵」与 en 对应。 |

`i18n/zh.json` 与 `i18n/en.json` 键集一致。

---

## 2. 修复引入的新必改（3 条）

### N1 英文被全局替换改坏：「elevator it carefully」
- 文件 / id：`data/world/merchants.json` · `mch_daxue_05` · boss（en）
- 原文：「The oden pot is always full to the brim, so elevator it carefully」
- 问题：把 `lift → elevator` 批量替换时，动词 "lift"（端起）也被换掉，语法错误。类型：7 英文错误。严重度：必改。
- 改后 en：「The oden pot is always full to the brim, so lift it carefully」。zh 不变。
- 建议再对 en 全文搜一遍 "elevator" 当动词的残留；我搜了 `data` 和 `i18n`，只剩这一处。

### N2 标题还写「伞」，内容已是雨披
- 文件 / id：`data/events/merchant.json` · `evt_a_reg_gui_2` · title
- 原文：「桂姨的伞」/ "Auntie Gui's Umbrella"
- 问题：正文和选项都改成雨披，标题会让读者以为仍在骑车撑伞，并且中英与内容对不上。类型：安全表述残留 + 中英与内容不对应。严重度：必改。
- 改后：zh「桂姨的雨披」；en "Auntie Gui's Poncho"。

### N3 标题还写「雨伞」，内容已是屋檐躲雨
- 文件 / id：`data/events/route.json` · `evt_b_route_umbrella_stranger` · title
- 原文：「陌生人的雨伞」/ "A Stranger's Umbrella"
- 问题：同 N2。严重度：必改。（卡 id 带 umbrella 可以不改，id 不显示给玩家。）
- 改后：zh「陌生人的屋檐」；en "A Stranger's Eave"（或 "Room Under the Eave"）。

---

## 3. 建议（不影响 verdict）

### S1 选项数值
- `evt_b_sys_storm_alert`：`go`（`stamina-6`）没有时间成本，`slow`（`timeMin-2`）要付 2 分钟才换 `rating+1, tip+50`。时间紧时玩家可能觉得 `go` 更赚，修复报告写的「每一维都不输」并不准确。建议 `go` 加 `timeMin-1`，与结果「一路走得很慢」对上。`evt_b_sys_typhoon_alert` 的 `brave`（`timeMin-1`）同理改 `timeMin-2`，与 `short` 持平。
- `eq_ebike_pro` desc「雨天也敢骑 / Brave enough for rainy days」仍有轻微鼓励冒雨骑行的意味；建议「雨天抓地更稳 / Steady grip on wet roads」。
- `evt_b_route_jam` 的 `text`（堵车中给顾客发消息）读起来像边骑边发，建议改「靠边停下，给顾客发个消息 / Pull over and text the customer」。

### S2 新文案的小问题
- `reg_teacher_wang` bio[1] zh 引号嵌套错：「第二天备注是：“收到”二字，一高一低，干脆，甚好。」→「第二天备注是：“‘收到’二字，一高一低，干脆，甚好。”」。en 里 `'Got it'` 用单引号，没问题。
- `evt_a_reg_he_1` 标题还是「何婆婆数零钱 / Granny He Counts Coins」，内容已是包一枚硬币当小费。→ zh「何婆婆的小费」；en "Granny He's Tip"。
- `evt_a_exam_student` `tell` 结果：zh「“啊”了一声：“一周过得真快。”」，en 为 "Already?" they murmur。→ en 改 "Already? The week flew by," they murmur。
- `evt_a_door_number_dupe` en text 为 "Two buildings in the handshake lane each have a room 302."，"handshake lane" 不是词表里的说法（词表是 handshake building）。→ "Two handshake buildings each have a room 302."
- `reg_vendor_hao` bio[2]：en 是 "One rainy evening"，zh 仍是「有天下雨」。→ zh「有天傍晚下雨」。
- `i18n/en.json` `err.BAD_PARAMS`：zh 已改「操作有误」，en 仍是 "Bad parameters"。→ "Something went wrong with that action"。
- `tut.go` en 仍混用 shop / restaurant（"Tap Go to shop to ride to the restaurant."）；`sheet.goMerchant.hint` 说 "Tap Go"，按钮叫 "Nav"。修复报告里已列为未改（涉及按钮宽度），这里只是提醒要 QA 看截图。

### S3 遗留（修复报告已列「未改」，同意作者再决定）
- `evt_a_reg_zhang_1`：`when` 为 `day >= 2`，而 bio[1] 写「几天后他不再让你登记」。第 2 天以后都可能触发，仍有轻微矛盾；建议在引擎里把它绑到「第 1 章」。
- `evt_a_door_number_dupe`（两栋楼各一间 302）与 `bld_xincun_02` trouble（三层和五层有两个 305）口径不同。

---

## 4. 全量扫「骑行时不安全」残留

对 `data/events`、`data/world`、`i18n` 的中英文做了关键词扫描：骑着 / 骑行 / 边骑 / 路上吃喝念读 / 撑伞 / 单手 / 接电话 / 看手机 / 闯 / 逆行 / 超速 / 抢 / 冲 / umbrella / earbud / headphone / rush / race / dash / one hand 等。

- 没有发现骑行中撑伞、戴耳机接电话、吃东西、念诗、边骑边看手机的表述。
- 命中的几处都是安全的：
  - `evt_b_route_red_light` 的「闯过去」、`evt_b_route_wrong_way` 的「逆行抄近路」、`evt_a_system_safety_quiz` 的「赶时间可以抢一抢」：都是被罚或被判错的选项，没有奖励。
  - `evt_b_route_peer_water` 在红灯前递水（停车中）。
  - `eq_earbuds` 明确写「停车时」。
  - `evt_a_label_mismatch` 的 `trust`「赶时间，直接走」是 `rating-2, timeMin+2`，是被惩罚的选项。
- 唯一边缘项：`evt_b_route_jam` 的 `text`（见 S1）。

---

## 5. 未检查

- 没有跑游戏看 UI 缩写（Income / Batt / Energy）是否溢出 12px 点阵框。
- 没有读修复工的 `sim` 结果之外的引擎行为；`when` 触发顺序只读了字面。
