# events-A 交接

共 65 张：交付 35 / 商家 20 / 系统 10。文件：`data/events/delivery.json` `merchant.json` `system_a.json`。校验：`node tools/validate-data.mjs --strict` 对这三个文件无报错。

## 调性统计

| 分类 | 喜剧 | 麻烦 | 选择 | 合计 |
|---|---|---|---|---|
| delivery | 15 | 10 | 10 | 35 |
| merchant | 8 | 6 | 6 | 20 |
| system | 4 | 3 | 3 | 10 |
| 合计 | 27 (41%) | 19 (29%) | 19 (29%) | 65 |

## 片区覆盖（按 when 的 district/building 推断；无限定的卡算全片区）

| 片区 | 卡数 | 片区专属示例 |
|---|---|---|
| laojie | 45 | |
| jinrong | 38 | |
| cuihu | 43 | |
| xincun | 44 | |
| daxue | 35 | |

## 天气 / 班次 / 阶段

- 雨天限定：2 张
- 午班限定：4 张；晚班限定：0 张
- 其余不限班次。阶段：accept/wait/pickup/deliver/settle 均有覆盖。

## 常客 / 回调

- 12 张常客专属卡 `evt_a_reg_*` 见 `handover/events-a-regulars.md`；`evt_a_owner_remembers` 的 regularId=reg_auntie_gui（不推进章节）。
- 回调只用 `regularAdvance`。

## 自设 flag（供引擎/结局参考，均无强制依赖）

`kicked_slippers dog_evidence photo_proof guard_proof checked_order reported_slow appeal_prepared lent_chopsticks`

## 全部 id

| id | 分类 | 调性 | 常客 | 条件摘要 | 标题 |
|---|---|---|---|---|---|
| evt_a_barefoot_open | delivery | comedy |  | building:residence stage:deliver | 顾客光脚开门 |
| evt_a_kid_opens | delivery | comedy |  | building:residence shift:lunch stage:deliver | 开门的是小学生 |
| evt_a_in_shower | delivery | comedy |  | building:residence stage:deliver | 顾客在洗澡 |
| evt_a_video_call | delivery | comedy |  | stage:deliver | 视频里的家人 |
| evt_a_sleepy_open | delivery | comedy |  | shift:lunch stage:deliver | 睡眼惺忪 |
| evt_a_dorm_basket | delivery | comedy |  | building:campus stage:deliver | 宿舍楼的小篮子 |
| evt_a_cookie_gift | delivery | comedy |  | building:village stage:deliver | 一块小饼干 |
| evt_a_guard_register | delivery | comedy | reg_uncle_zhang | building:residence stage:deliver | 老张：登记，登记 |
| evt_a_stairs_six | delivery | comedy |  | building:qilou stage:deliver | 六楼，没电梯 |
| evt_a_door_opens_photo | delivery | comedy |  | stage:deliver | 拍照时门开了 |
| evt_a_exam_student | delivery | comedy |  | building:campus shift:lunch stage:deliver | 复习周的学生 |
| evt_a_dog_snatch | delivery | trouble |  | building:village stage:deliver | 狗叼走了餐 |
| evt_a_neighbor_takes | delivery | trouble |  | building:residence stage:deliver | 门口的外卖没了 |
| evt_a_door_number_dupe | delivery | trouble |  | building:village stage:deliver | 两个 302 |
| evt_a_no_signal | delivery | trouble |  | building:village stage:deliver | 信号只剩一格 |
| evt_a_tea_tower | delivery | trouble |  | building:office shift:lunch stage:deliver | 十二杯奶茶 |
| evt_a_nobody_home | delivery | trouble |  | building:residence stage:deliver | 敲了三次没人应 |
| evt_a_reception_block | delivery | trouble |  | building:office stage:deliver | 前台要登记 |
| evt_a_card_lift | delivery | trouble |  | building:residence stage:deliver | 电梯要刷卡 |
| evt_a_ex_colleague | delivery | choice |  | building:office stage:deliver | 开门的是前同事 |
| evt_a_grandma_slow | delivery | choice |  | building:qilou stage:deliver | 奶奶开门很慢 |
| evt_a_dorm_aunt | delivery | choice |  | building:campus stage:deliver | 宿管阿姨 |
| evt_a_meeting_front | delivery | choice |  | building:office stage:deliver | 顾客在开会 |
| evt_a_downstairs_call | delivery | choice |  | stage:deliver | “我在楼下！” |
| evt_a_soup_spilled | delivery | choice |  | stage:deliver | 汤洒了一点 |
| evt_a_elder_phone | delivery | choice |  | building:qilou stage:deliver | 帮老人确认收货 |
| evt_a_reg_zhang_1 | delivery | trouble | reg_uncle_zhang | building:residence stage:deliver | 老张的登记本 |
| evt_a_reg_zhang_2 | delivery | choice | reg_uncle_zhang | building:residence stage:deliver | 老张的温水 |
| evt_a_reg_chen_1 | delivery | comedy | reg_mama_chen | building:residence stage:deliver | 门口的小纸条 |
| evt_a_reg_chen_2 | delivery | choice | reg_mama_chen | building:residence stage:deliver | 孩子做的饼干 |
| evt_a_reg_he_1 | delivery | choice | reg_granny_he | building:qilou stage:deliver | 何婆婆数零钱 |
| evt_a_reg_he_2 | delivery | comedy | reg_granny_he | building:qilou stage:deliver | 婆婆的小本子 |
| evt_a_reg_zhou_1 | delivery | comedy | reg_front_zhou | building:office stage:deliver | 小周的电梯攻略 |
| evt_a_reg_zhou_2 | delivery | trouble | reg_front_zhou | building:office stage:deliver | 电梯坏了 |
| evt_a_reg_qiang_1 | delivery | comedy | reg_worker_qiang | building:village stage:deliver | 十二点十分 |
| evt_a_merchant_free_drink | merchant | comedy |  | stage:wait | 老板送饮料 |
| evt_a_owner_remembers | merchant | comedy | reg_auntie_gui | stage:wait | 老板娘记得你 |
| evt_a_smiley_bag | merchant | comedy |  | stage:pickup | 袋子上的笑脸 |
| evt_a_shop_radio | merchant | comedy |  | stage:wait | 店里放老歌 |
| evt_a_chef_shout | merchant | comedy |  | stage:pickup | 大厨的喊话 |
| evt_a_rain_awning | merchant | comedy |  | rain:y stage:wait | 让出的雨棚 |
| evt_a_owner_kid | merchant | comedy |  | stage:pickup | 老板的小孙女 |
| evt_a_forgot_chopsticks | merchant | trouble |  | stage:deliver | 忘放筷子 |
| evt_a_wrong_dish | merchant | trouble |  | stage:deliver | 做错餐了 |
| evt_a_rush_queue | merchant | trouble |  | stage:wait | 爆单了 |
| evt_a_order_lost | merchant | trouble |  | stage:pickup | 单子找不着了 |
| evt_a_bag_torn | merchant | trouble |  | rain:y stage:pickup | 袋子破了 |
| evt_a_label_mismatch | merchant | trouble |  | stage:pickup | 小票贴错了 |
| evt_a_slow_prep | merchant | choice |  | stage:wait | 出餐慢 |
| evt_a_sold_out | merchant | choice |  | stage:wait | 这道菜卖完了 |
| evt_a_seal_broken | merchant | choice |  | stage:pickup | 封口贴破了 |
| evt_a_double_ready | merchant | choice |  | stage:pickup | 两单同时好 |
| evt_a_reg_gui_1 | merchant | comedy | reg_auntie_gui | stage:wait | 小黑板上的名字 |
| evt_a_reg_gui_2 | merchant | choice | reg_auntie_gui | stage:pickup | 桂姨的伞 |
| evt_a_reg_qiang_2 | merchant | choice | reg_worker_qiang | stage:wait | 备注：今天有点累 |
| evt_a_system_tip_bonus | system | comedy |  | stage:settle | 平台打赏 |
| evt_a_system_order_king | system | comedy |  | stage:settle | 单王榜 |
| evt_a_system_smile_badge | system | comedy |  | stage:settle | 微笑勋章 |
| evt_a_system_praise_review | system | comedy |  | stage:settle | 好评里的小字 |
| evt_a_system_bad_review_late | system | trouble |  | stage:settle | 超时差评 |
| evt_a_system_bad_review_unfair | system | trouble |  | stage:settle | 无理的差评 |
| evt_a_system_app_lag | system | trouble |  | stage:accept | 手机卡了一下 |
| evt_a_system_appeal_offer | system | choice |  | stage:settle | 可以申诉吗 |
| evt_a_system_safety_quiz | system | choice |  | stage:settle | 安全小测验 |
| evt_a_system_rest_reminder | system | choice |  | stage:settle | 休息提醒 |
