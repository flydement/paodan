# events-A 常客卡交接

12 张 `evt_a_reg_*`（`once:true`，`regularId` 对应，所有选项带 `regularAdvance`），已计入 65 张。`node handover/world-data-swap-chapters.mjs` 已跑，章节全部指向专属卡。`node tools/validate-data.mjs --strict` 全绿（0 error / 0 warning）。

| id | 文件 | 常客 | 调性 | 触发 |
|---|---|---|---|---|
| evt_a_reg_zhang_1 / _2 | delivery | reg_uncle_zhang | 麻烦 / 选择 | 翠湖苑住宅，day≥2 / ≥8 |
| evt_a_reg_gui_1 / _2 | merchant | reg_auntie_gui | 喜剧 / 选择 | 老街等餐 day≥2 / 取餐 day≥7 |
| evt_a_reg_chen_1 / _2 | delivery | reg_mama_chen | 喜剧 / 选择 | 翠湖苑住宅，day≥3 / ≥9 |
| evt_a_reg_he_1 / _2 | delivery | reg_granny_he | 选择 / 喜剧 | 老街骑楼，day≥2 / ≥6 |
| evt_a_reg_zhou_1 / _2 | delivery | reg_front_zhou | 喜剧 / 麻烦 | 金融街写字楼，day≥2 / ≥8 |
| evt_a_reg_qiang_1 / _2 | delivery / merchant | reg_worker_qiang | 喜剧 / 选择 | 新村城中村送达 day≥2 / 等餐 day≥7 |

剧情对应 regulars.json 的 bio：登记本→温水；小黑板名字→雨伞；熊猫纸条→孩子的饼干；数零钱→记名字；电梯攻略→电梯坏了；12:10 准时→“今天有点累”。

## 删除的 12 张原稿（腾位置）
delivery 9：`cat_at_door` `rain_towel` `locker_full` `mall_lost` `tower_mixup` `take_trash` `neighbor_offer` `gate_confirm` `parrot_greets`
merchant 3：`stamp_card` `custom_note` `neighbor_shop`

原则：不删规划必含卡；不删被 `order_templates.eventPool` 引用的卡（只有 `parrot_greets` 被引用一次，已从 otpl 的 eventPool 里移除该条）。原先被当作常客章节的 `guard_register` `owner_remembers` `grandma_slow` `elder_phone` `reception_block` `tea_tower` `cookie_gift` 保留为普通卡；`owner_remembers` 的 regularId 指向 `reg_auntie_gui`。

## 覆盖变化
总调性 events-A：见 `handover/events-a.md`（删 9 张 delivery 后总比例约 喜剧 41% / 麻烦 29% / 选择 29%）。雨天交付卡减少一张（`rain_towel`），雨天仍有 `rain_awning` `bag_torn`。

## 对别人文件的改动（各 1 处）
- `data/world/regulars.json`：仅跑官方脚本，12 个章节 `event` 字段。
- `data/world/order_templates.json`：移除一条 `evt_a_parrot_greets`。
