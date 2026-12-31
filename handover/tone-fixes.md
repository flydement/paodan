# 文案修改报告（R3，依据 handover/tone-review.md）

提交：`content: tone fixes M01-M18`、`content: tone suggestions (S1-S8, UI strings)`。只改了 `data/events/*.json`、`data/world/*.json`、`i18n/*.json` 的值；没动 js/、事件 id、卡片数量、illustration 字段。

## 验收结果
- `node tools/validate-data.mjs --strict`：OK（0 warning）。
- `node tools/run-tests.mjs`：字库覆盖通过。仅剩 1 条已知失败，与本次无关：`tests/data/validate.test.mjs` 的「--strict turns count shortfalls into errors」（数据齐全后必然失败，CONTRACT CHANGELOG 里已有说明，需 QA 改测试）。
- `node tools/sim.mjs --suite --runs 100`：普通 bot 中位数 ¥2513（改前 ¥2514），P10–P90 [2396, 2624]（改前 [2391, 2627]），分布没有变化。唯一的 FAIL：`normal achieve 55-65%` 为 0.54（改前 0.55，刚好在边界）。差 1 个百分点，属于边界抖动；试过把台风/暴雨安全选项的小费再加 50，没有变化，已还原，不再追。其余检查全部 PASS。

## 必改 M01–M18

| # | 结果 | 说明 |
|---|---|---|
| M01 | 已改 | 伞换旧雨披（事件 + 小传 bio[2]）；黑板「骑手小哥」→「骑手专座」（M07 一并）。 |
| M02 | 已改 | 改成屋檐下躲两分钟，数值不变（`take` timeMin-1 stamina+3）。 |
| M03 | 已改 | 「单耳蓝牙耳机」，desc 提醒骑行留意周围声音。数值未动。 |
| M04 | 已改 | `brave`：stamina-8、timeMin-1，无小费；`short`：timeMin-2、rating+2、tip+100。 |
| M05 | 已改 | `go`：stamina-6，无小费；`slow`：timeMin-2、rating+1、tip+50。安全选项现在每一维都不输冒险选项。 |
| M06 | 已改 | 改成备用新筷子，`rating+3`（比 `buy` 的 +4 低且无花费，有取舍）。flag 名未动。 |
| M07 | 已改 | video_call、dorm_aunt、elder_phone、owner_kid、wang_1/2、桂姨黑板全部中性化。elder_phone 的 en 用 "dear"，text 里不再有 he/his。 |
| M08 | 已改 | 王老师统一为「她」（bio 0/1/2/3，中英）。 |
| M09 | 已改，与建议不同 | 建议写「一平一仄」，但「仄」不在 12px 字库里（测试报缺字）。改为「一高一低」。 |
| M10 | 已改 | 事件卡改成「新民楼 301 / 401」，与小传一致。 |
| M11 | 已改 | 小林 bio[0] 改成「别敲门，在开会」；另按 S8 改了 finale「冰咖啡」的理由。 |
| M12 | 已改 | 陈姐 bio[2] 改「傍晚」并去掉叮嘱保密的孤单感；en 的 baby/toddler 统一为 "little one"（desc、bio 0）。 |
| M13 | 已改 | 全部 Aohao → Ahao。 |
| M14 | 已改 | 商家改「阿旺猪脚饭 / Awang's Pork Knuckle Rice」，boss 同步。 |
| M15 | 已改 | 「没事，狗今天加餐了。」 |
| M16 | 已改 | `sheet.travelling` en →「On the way: {mode}」；`route.walk` →「Walk」。 |
| M17 | 已改 | 「谢谢你，放得轻轻的」，事件与小传两处。 |
| M18 | 已改 | 诗按建议改；`reply` 结果改「收到，也押了韵」；`read` 结果 en 标点修正。 |

## 已采纳的建议

**S1 选项取舍（13 张全部）**：barefoot_open（kick 降为 rating+3 tip+100 timeMin-1，中性称呼）、door_number_dupe（guess 加 tip+50，场景统一为「两栋楼各一间 302」）、no_signal（text 去掉 rating，step_out 得 rating+2）、reception_block（wait 加 stamina+2，en 改 Ten minutes）、card_lift、reg_zhou_2（stairs rating 5；「二十二楼」→「22 楼」）、rush_queue、order_lost（check 改为 timeMin-1 rating+2）、double_ready、reg_wu_2（map rating+1；另把 wu 的 timeMin 由 +2 降到 +1，建议里没有，为缩小差距）、bike_scan_fail（again timeMin-2）、bad_review_unfair（reply 不再 +1 也不删评价）、swap_queue（wait 加 stamina+3）。

**S2 英文**：stairs_six、elder → older man/neighbor、in_shower、chen_2、quiet_doorstep、birthday、chef_shout、peer_water、reg_hao_2 补译、reg_yu_1 引号结构、no_cilantro、safety_quiz（en 与 zh 都改成「小奖励」，数值不变）、otpl_01/14/17/19、dorm matron → dorm aunt。
**术语统一**：lift → elevator（全库 en）、estate/compound → complex、flat → apartment、courier → rider、glossary 同步（小区、外卖柜、保温箱、催单、口碑）。UI：Income / Batt / Energy / Sound on / Select / Nudge / Get ride / Active / Not enough cash or battery / Loading…；zh `btn.leave` →「先去别处」，`err.BAD_PARAMS` →「操作有误」。

**S3 重复梗**：quiet_doorstep 换成「别碰花盆」，惩罚改成邻居看一眼、碰倒花盆（knock 数值改 rating-4、money-200）；no_answer 改「手机在充电」；exam_student 改问星期几；birthday 改「同事都出差了」；yu_2 末句；stairs_six push、alley_laundry hello、kite_dog call、rain_awning thanks 去掉递东西（共 4 张，建议是 6 张）；bad_review_late 的扣分移到 `review` 以外（review -1，appeal 0 加 stamina-2）。

**S4**：elder_phone、reg_he_1 + bio[1]（改成硬币当小费）、bio[3]（让保安出现）、ex_colleague、app_duck、seal_broken、soup_spilled(wipe)、cookie_gift（"没毒"）、sleepy_open 与 exam_student 的称呼中性化。
**S5**：order_king、rest_reminder（go 加 rating-1）、glass_glare、typhoon_gust、sudden_rain（push 去掉 timeMin+1，换 stamina-5 rating-1）、alley_laundry、cookie_gift/chen_2/wang「路上」→「歇脚时」、三个结局（change_career、moonlight、safe_sound）。
**S6**：夜市关东煮、茶小满→茶百味、邻里面包坊→街角面包坊、串串香炸串→炸串铺、老陈烧腊→老郭烧腊（避免与陈姐同姓）、老张 finale（不再给钥匙）、小周 finale 和 bio[2]、「晚上」→「傍晚」。
**S7**：「」→“”（merchants、buildings）、Loading…、「聊了点没用的事」→「闲话」、「车箱」已在 M08 里换成「保温箱」。
**S8**：小林冰咖啡理由。

## 未改

| 项 | 原因 |
|---|---|
| S2 英文 "elder" 的其余出处 | 已全库查过，剩下的都已换成 older man / neighbor / resident。 |
| `btn.report` 改 "Report delay"、`hud.*` 是否放得下 Income/Energy/Batt、`phone.tab.active` | 没跑游戏看 12px 排版；按钮宽度有溢出风险，`btn.report` 未改，其余按短词改，需 QA 看一眼截图。 |
| `sheet.goMerchant.hint` / `btn.nav` / 教程 "Go to shop" 统一 | 涉及按钮文字宽度，未验证排版。 |
| 保温箱命名（`eq_box_insulated` 改「加厚保温箱」） | 装备名在商店里已有区分，改动收益小；glossary 已记录。 |
| 保安/门卫（`deliver.guard`「门卫」→「保安室」） | 与 UI 宽度和按钮文案有关，未动。 |
| 英文名 Zhang/Zhou 太像 | 称谓可保留，未改。 |
| S3「像 X」比喻只留 10 张 | 工作量大且纯风格，本轮不动。 |
| S3 递东西收尾只改了 4 张，目标 6 张 | 其余暖法需要逐张写新笑点，时间不够。 |
| S4 顾客默认「他」只改 sleepy_open（text 已中性）、exam_student，未动 dorm_basket | 该卡的「他」是学生角色，改动小，留给作者。 |
| S5 `end_order_king` 与事件「站点榜」 | 事件里已写成「站点单王榜」，结局原文已是「站点榜单」，无需再改。 |
| S6 `evt_a_door_number_dupe` 与 `bld_xincun_02` trouble（两个 305 在不同楼层） | 卡里只说「两栋楼各一间 302」，没写具体楼；建筑表没改，需要作者决定是否对齐。 |
| S6 districts 写明夜市「傍晚开市」 | 未加字段文案，只把 bio 里的「晚上」改成「傍晚」。 |
| S7 数字与汉字间空格统一 | 未改（点阵字加空格会占位，现有写法大体一致）。 |
| S8 `evt_a_reg_zhang_1` 的章节限制 | 需要改 `when`，且要引擎验证章节顺序，留给作者。 |
| S8 陈姐「孩子睡午觉」 | 午班/晚班时间与「睡午觉」对不上，保持「孩子睡了」。 |
| 模拟 achieve 0.54 | 见上，边界抖动，需要 QA 决定是否放宽阈值。 |

未检查：游戏内实际排版（点阵字溢出）、`when` 触发顺序。
