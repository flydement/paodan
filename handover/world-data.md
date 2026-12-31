# world-data 交接

负责 `data/world/*.json`。`node tools/validate-data.mjs --strict` 无报错（5/12/25/30/60/20/12/14/5/8 + 120 事件全部达标）。校验器之外的附加字段已写进 CONTRACT CHANGELOG。

## 1. 内容清单

| 文件 | 数量 | 说明 |
|---|---:|---|
| districts | 5 | 12 条街：老街 3、金融 2、翠湖 3、新村 2、大学城 2 |
| buildings | 25 | 写字楼 5、小区 6、握手楼 8、骑楼 4、大学 1 + 夜市 1 |
| merchants | 30 | 每片区 6，附 `persona` `face` `boss` |
| dishes | 60 | 每商家 2 道，带 `merchant` `spillRisk` `fragile`（易撒漏 14 道） |
| order_templates | 20 | 加 `address` 规则；时限一律按 CONTRACT 公式，**不含 deadlineSec** |
| regulars | 12 | 每人 4 段 `bio`、2 个章节 |
| equipment | 14 | 车 4、箱 3、防护 4、其他 3；总价 ¥1600 |
| weather | 5 | 晴 / 小雨 / 暴雨 / 热浪 / 台风预警 |
| endings | 8 | 优先级见 §5 |
| balance | — | 评审建议值 + 新增段 |
| glossary.json | 46 | 中英术语表（不入数据包） |

## 2. id 列表

**建筑**（街 / 类型 / 层 / 电梯 / 名称）

| id | 街 | 类型 | 层 | 电梯 | 剖面 | 名称 |
|---|---|---|---:|---|---|---|
| bld_laojie_01 | st_laojie_01 | qilou | 6 | none | sec_qilou_walkup | 福安楼 |
| bld_laojie_02 | st_laojie_02 | qilou | 5 | none | sec_qilou_walkup | 荔枝坊 |
| bld_laojie_03 | st_laojie_02 | qilou | 4 | none | sec_qilou_walkup | 聚贤阁 |
| bld_laojie_04 | st_laojie_03 | qilou | 3 | none | sec_qilou_walkup | 打铜楼 |
| bld_laojie_05 | st_laojie_01 | residence | 6 | none | sec_resi_walkup | 供销社宿舍 |
| bld_jinrong_01 | st_jinrong_01 | office | 30 | queue | sec_tower_office | 临江中心 A 座 |
| bld_jinrong_02 | st_jinrong_01 | office | 22 | card | sec_tower_office | 江湾科技大厦 |
| bld_jinrong_03 | st_jinrong_02 | office | 18 | normal | sec_tower_office | 合众广场 |
| bld_jinrong_04 | st_jinrong_02 | office | 12 | normal | sec_tower_office | 港务大厦 |
| bld_jinrong_05 | st_jinrong_01 | office | 8 | normal | sec_tower_office | 云栈创客园 |
| bld_cuihu_01 | st_cuihu_01 | residence | 33 | card | sec_tower_resi | 听荷轩一期 |
| bld_cuihu_02 | st_cuihu_02 | residence | 26 | card | sec_tower_resi | 翠湖华庭 |
| bld_cuihu_03 | st_cuihu_02 | residence | 18 | normal | sec_tower_resi | 柳岸花园 |
| bld_cuihu_04 | st_cuihu_03 | residence | 11 | normal | sec_tower_resi | 荷塘小筑 |
| bld_cuihu_05 | st_cuihu_03 | residence | 7 | none | sec_resi_walkup | 听雨里 |
| bld_xincun_01 | st_xincun_01 | village | 7 | none | sec_handshake | 阿福楼 |
| bld_xincun_02 | st_xincun_01 | village | 8 | none | sec_handshake | 兴隆楼 |
| bld_xincun_03 | st_xincun_02 | village | 6 | none | sec_handshake | 永安楼 |
| bld_xincun_04 | st_xincun_02 | village | 5 | none | sec_handshake | 新民楼 |
| bld_xincun_05 | st_xincun_01 | village | 4 | none | sec_handshake | 聚福楼 |
| bld_daxue_01 | st_daxue_01 | campus | 6 | none | sec_campus_dorm | 学子苑 3 号宿舍 |
| bld_daxue_02 | st_daxue_02 | market | 1 | none | sec_market_stalls | 望江夜市 |
| bld_daxue_03 | st_daxue_01 | village | 6 | none | sec_handshake | 学府村 12 号 |
| bld_daxue_04 | st_daxue_02 | village | 5 | none | sec_handshake | 学府村 18 号 |
| bld_daxue_05 | st_daxue_02 | village | 7 | none | sec_handshake | 学府村 21 号 |

**商家**（建筑 / 菜系 / 出餐倍率 / 爆单率 / 脾气）

| id | 建筑 | 名称 | 菜系 | prepMul | rush | 脾气 |
|---|---|---|---|---:|---:|---|
| mch_laojie_01 | bld_laojie_01 | 桂香糖水铺 | dessert | 1.2 | 0.05 | slowhand |
| mch_laojie_02 | bld_laojie_02 | 阿财肠粉 | changfen | 0.9 | 0.12 | speedy |
| mch_laojie_03 | bld_laojie_03 | 老陈烧腊 | roast | 1 | 0.2 | fussy |
| mch_laojie_04 | bld_laojie_04 | 炖盅记 | soup | 1.4 | 0.04 | slowhand |
| mch_laojie_05 | bld_laojie_02 | 早街粥铺 | congee | 1 | 0.1 | easygoing |
| mch_laojie_06 | bld_laojie_03 | 叮叮牛杂档 | snack | 0.8 | 0.1 | chatty |
| mch_jinrong_01 | bld_jinrong_01 | 半糖咖啡 | coffee | 0.7 | 0.2 | speedy |
| mch_jinrong_02 | bld_jinrong_02 | 绿叶轻食 | light | 0.9 | 0.08 | easygoing |
| mch_jinrong_03 | bld_jinrong_03 | 日日便当 | bento | 0.9 | 0.18 | speedy |
| mch_jinrong_04 | bld_jinrong_04 | 茶小满 | milktea | 1 | 0.25 | fussy |
| mch_jinrong_05 | bld_jinrong_05 | 早安三明治 | sandwich | 0.8 | 0.06 | chatty |
| mch_jinrong_06 | bld_jinrong_05 | 老刘盖浇饭 | rice | 1.1 | 0.12 | slowhand |
| mch_cuihu_01 | bld_cuihu_01 | 小满家常菜 | homecook | 1.1 | 0.08 | easygoing |
| mch_cuihu_02 | bld_cuihu_02 | 鲜果时蔬铺 | fresh | 0.7 | 0.04 | easygoing |
| mch_cuihu_03 | bld_cuihu_03 | 糖心蛋糕房 | cake | 1.3 | 0.06 | fussy |
| mch_cuihu_04 | bld_cuihu_04 | 阿婆煲汤 | soup | 1.3 | 0.05 | slowhand |
| mch_cuihu_05 | bld_cuihu_05 | 邻里水饺 | dumpling | 1 | 0.14 | chatty |
| mch_cuihu_06 | bld_cuihu_01 | 邻里面包坊 | bakery | 0.8 | 0.1 | speedy |
| mch_xincun_01 | bld_xincun_01 | 阿强猪脚饭 | porkrice | 0.8 | 0.15 | speedy |
| mch_xincun_02 | bld_xincun_02 | 老街坊炒粉 | friednoodle | 1.1 | 0.1 | chatty |
| mch_xincun_03 | bld_xincun_03 | 红姐麻辣烫 | malatang | 1 | 0.22 | fussy |
| mch_xincun_04 | bld_xincun_04 | 巷口小炒 | stirfry | 1 | 0.08 | easygoing |
| mch_xincun_05 | bld_xincun_05 | 阿英凉茶铺 | herbtea | 0.6 | 0.03 | easygoing |
| mch_xincun_06 | bld_xincun_03 | 老鸡公煲 | hotpot | 1.5 | 0.12 | slowhand |
| mch_daxue_01 | bld_daxue_01 | 满杯奶茶 | milktea | 0.9 | 0.25 | speedy |
| mch_daxue_02 | bld_daxue_02 | 串串香炸串 | fried | 1.1 | 0.2 | chatty |
| mch_daxue_03 | bld_daxue_02 | 烤冷面小哥 | grill | 0.9 | 0.1 | easygoing |
| mch_daxue_04 | bld_daxue_03 | 学府煎饼 | jianbing | 0.7 | 0.15 | speedy |
| mch_daxue_05 | bld_daxue_02 | 深夜关东煮 | oden | 1.2 | 0.07 | slowhand |
| mch_daxue_06 | bld_daxue_04 | 果杯小站 | fruit | 0.8 | 0.05 | easygoing |

商家 `persona.prepMul` 乘到菜品 `prepMin`；`rushChance` 是该商家某单进入 `merchantStatus=='rush'` 的概率；`busy` 是平峰忙碌度。「老板脚性格」我理解为老板个性，写在 `persona.temper` 和 `boss`（文案）。

**订单模板**

| id | 商家片区 | 商家 | 送往 | 楼型 | 费用¢ | 行程分 | 峰 |
|---|---|---|---|---|---:|---:|---|
| otpl_01 | laojie | mch_laojie_01 | cuihu | residence | 650 | 5.5 | any |
| otpl_02 | laojie | mch_laojie_02 | same | qilou | 500 | 2.5 | lunch |
| otpl_03 | laojie | mch_laojie_03 | jinrong | office | 780 | 6.5 | lunch |
| otpl_04 | laojie | mch_laojie_04 | same | qilou | 620 | 3.5 | dinner |
| otpl_05 | jinrong | mch_jinrong_01 | same | office | 520 | 3 | lunch |
| otpl_06 | jinrong | 随机 | any | office | 700 | 5.5 | lunch |
| otpl_07 | jinrong | mch_jinrong_04 | same | office | 760 | 4 | any |
| otpl_08 | cuihu | 随机 | same | residence | 600 | 4.5 | dinner |
| otpl_09 | cuihu | mch_cuihu_03 | same | residence | 700 | 4 | any |
| otpl_10 | cuihu | mch_cuihu_04 | same | residence | 600 | 3 | dinner |
| otpl_11 | cuihu | 随机 | xincun | village | 850 | 8 | any |
| otpl_12 | xincun | mch_xincun_01 | same | village | 520 | 3.5 | lunch |
| otpl_13 | xincun | 随机 | same | village | 560 | 4 | dinner |
| otpl_14 | xincun | 随机 | daxue | village | 820 | 7 | dinner |
| otpl_15 | daxue | mch_daxue_01 | same | campus | 600 | 3.5 | any |
| otpl_16 | daxue | mch_daxue_02 | same | campus | 640 | 4 | dinner |
| otpl_17 | daxue | 随机 | same | village | 650 | 5 | any |
| otpl_18 | jinrong | 随机 | any | residence | 900 | 8.5 | dinner |
| otpl_19 | laojie | mch_laojie_05 | any | qilou | 740 | 6 | dinner |
| otpl_20 | daxue | mch_daxue_05 | same | market | 500 | 2 | dinner |

**装备**

| id | 栏 | 阶 | 价¢ | 解锁日 | 前置 |
|---|---|---:|---:|---:|---|
| eq_ebike_rental | vehicle | 1 | 0 | 1 | - |
| eq_ebike_swap | vehicle | 2 | 28000 | 2 | - |
| eq_ebike_gb | vehicle | 3 | 33000 | 5 | eq_ebike_swap |
| eq_ebike_pro | vehicle | 4 | 50000 | 8 | eq_ebike_gb |
| eq_box_basic | box | 1 | 0 | 1 | - |
| eq_box_insulated | box | 2 | 6000 | 3 | - |
| eq_box_large | box | 3 | 12000 | 7 | eq_box_insulated |
| eq_helmet | protect | 1 | 4000 | 1 | - |
| eq_raincoat | protect | 1 | 3500 | 2 | - |
| eq_rainboots | protect | 2 | 4500 | 3 | - |
| eq_kneepads | protect | 2 | 5000 | 4 | - |
| eq_powerbank | other | 1 | 5000 | 2 | - |
| eq_earbuds | other | 2 | 6000 | 4 | - |
| eq_navmount | other | 1 | 3000 | 1 | - |

起始装备：`starter:true` 的 `eq_ebike_rental`、`eq_box_basic`（价格 0）。引擎现在把 `rider.equipment` 初始化为 `[]`，需要按 `starter` 填充。

**天气**：wx_sunny(权重5)、wx_rain_light(权重2)、wx_rain_heavy(权重1)、wx_heat(权重1.5)、wx_typhoon_warn(权重0.5)

**结局**（高优先级先判）：

| 优先级 | id | 条件 |
|---:|---|---|
| 90 | end_order_king 月底单王 | `ordersDone >= 175 && ordersLate <= 10 && money >= 250000` |
| 80 | end_open_shop 盘下一间小店 | `money >= 320000 && regularsMet >= 8` |
| 70 | end_go_home 攒钱回老家 | `money >= 290000 && rating < 460`（原 regularsMet<=5 不可达，见 integration.md） |
| 60 | end_stay_on 留下来继续跑 | `money >= 250000 && regularsMet >= 6 && rating >= 460` |
| 50 | end_on_time 按时还清 | `money >= 250000` |
| 45 | end_moonlight 月光骑手 | `ordersDone >= 150 && money < 250000 && safety < 90` |
| 40 | end_safe_sound 平安是福 | `money >= 120000 && safety >= 90` |
| 10 | end_change_career 改行 | `money < 250000` |

条件用 `money ordersDone ordersLate regularsMet rating safety`。`end_change_career`（`money < 250000`）是兜底，保证任何局都有结局。用 `evalBool` 对 9 组样本局测试，8 种结局各被命中一次。

## 3. 常客 callback 标记表（给事件作者）

每位常客 2 个章节（`chapters[].event`），每章触发时请在「好」选项里加 `{k:'callback',name:'regularAdvance',arg:'<reg id>'}`，并设置 flag `<slug>_ch1` / `<slug>_ch2`。`bio` 四段：`intro`（首见）→ `after_ch1` → `after_ch2` → `finale`（赛季末，亲密度 ≥2）。`spawnOrder` 是该常客的专属订单模板，可用 `{k:'callback',name:'spawnOrder',arg:'otpl_xx'}` 触发。

| 常客 id | 楼 | 现用章节卡（ch1 / ch2） | 计划专属卡 id | spawnOrder |
|---|---|---|---|---|
| reg_uncle_zhang | bld_cuihu_01 | evt_a_guard_register / evt_a_gate_confirm | evt_a_reg_zhang_1 / evt_a_reg_zhang_2 | otpl_10 |
| reg_auntie_gui | bld_laojie_01 | evt_a_owner_remembers / evt_a_stamp_card | evt_a_reg_gui_1 / evt_a_reg_gui_2 | otpl_01 |
| reg_coder_lin | bld_jinrong_02 | evt_b_reg_lin_1 / evt_b_reg_lin_2 | evt_b_reg_lin_1 / evt_b_reg_lin_2 | otpl_05 |
| reg_mama_chen | bld_cuihu_03 | evt_b_note_quiet_doorstep / evt_b_note_birthday | evt_a_reg_chen_1 / evt_a_reg_chen_2 | otpl_09 |
| reg_granny_he | bld_laojie_03 | evt_a_grandma_slow / evt_a_elder_phone | evt_a_reg_he_1 / evt_a_reg_he_2 | otpl_19 |
| reg_front_zhou | bld_jinrong_01 | evt_a_reception_block / evt_a_tea_tower | evt_a_reg_zhou_1 / evt_a_reg_zhou_2 | otpl_07 |
| reg_shop_wu | bld_xincun_02 | evt_b_reg_wu_1 / evt_b_reg_wu_2 | evt_b_reg_wu_1 / evt_b_reg_wu_2 | otpl_13 |
| reg_worker_qiang | bld_xincun_03 | evt_a_cookie_gift / evt_a_custom_note | evt_a_reg_qiang_1 / evt_a_reg_qiang_2 | otpl_12 |
| reg_tenant_mi | bld_xincun_04 | evt_b_reg_mi_1 / evt_b_reg_mi_2 | evt_b_reg_mi_1 / evt_b_reg_mi_2 | otpl_14 |
| reg_student_yu | bld_daxue_01 | evt_b_reg_yu_1 / evt_b_reg_yu_2 | evt_b_reg_yu_1 / evt_b_reg_yu_2 | otpl_15 |
| reg_vendor_hao | bld_daxue_02 | evt_b_reg_hao_1 / evt_b_reg_hao_2 | evt_b_reg_hao_1 / evt_b_reg_hao_2 | otpl_20 |
| reg_teacher_wang | bld_cuihu_04 | evt_b_reg_wang_1 / evt_b_reg_wang_2 | evt_b_reg_wang_1 / evt_b_reg_wang_2 | otpl_08 |

现状：events-B 已写好 lin、wu、mi、yu、hao、wang 共 12 张专属卡，id 与计划一致。zhang、gui、chen、he、zhou、qiang 六位的专属卡**还没有**，章节暂指向语气相近的现有通用卡（校验才能通过）。events-A 补上 12 张 `evt_a_reg_<slug>_<1|2>`（`regularId` 填对应 reg id）后，运行 `node handover/world-data-swap-chapters.mjs` 即可把章节切到专属卡。

## 4. 数值估算（自查）

| 项 | 值 | 来源 |
|---|---|---|
| 每日单量 | 14（午 7 + 晚 7） | balance.orders |
| 配送费 | `base + 70¢ × estTravelMin` + 高峰×1.2 / 雨 +¥2 / 顺路 +¥1.5 / 远 +¥2 | 模板加权后均值约 ¥11.4，范围约 ¥5–22 |
| 小费 | 15% × ¥1–5，约 ¥0.45 / 单 | balance.tip |
| 日终奖励 | ¥15–20 | balance |
| 日成本 | 换电 ¥3 + 损耗 ¥8 ≈ ¥11 | |
| 日净入账 | 14×11.4 + 6.3 + 17.5 − 11 ≈ **¥172** | |
| 14 天 | ≈ **¥2,410**（未买装备） | |
| 装备 | 典型 5–7 件，¥350–450 | 总价 ¥1600；便宜件合计约 ¥320 |
| 买装备后现金 | ≈ ¥2,000 | |

**数值缺口（重要）**：按评审建议值，现金到不了 ¥2,500 目标。评审表里「日毛收入 ¥180–210」没扣成本和装备。`end_on_time` 现在比较的是现金 `money`，所以普通玩家大概率拿不到。建议先跑 sim，再从下面选一项：（a）把 `fee.distanceCentsPerMin` 调到 100（均值约 ¥12.9）；（b）`dayEndBonusCents` 提到 [2000,2500]；（c）让引擎暴露「累计装备支出」变量，结局判定用 `money + equipSpent`。我倾向（a）+（b）小调，不改契约。`balance._estimate` 记录了这些数字。

平均菜价 ¥18.8，只影响顾客账单，不进骑手收入。

## 5. 对其他角色的提示

- **地图**：`mapPos` 是我给的占位格子坐标（约 40×24 网格），实际位置以地图节点为准。商家只挂在建筑上，同一楼可有多家。25 栋建筑、30 商家 id 与 `data/map/*` 的 `ref` 目前校验通过。
- **engine**：见 CHANGELOG 的 (3)(4)。`bots.js EQ_PRIORITY` 里有 6 个不存在的装备 id。`fragile`/`spillRisk`、`persona`、`address` 仅是数据，引擎尚未读取。
- **QA**：`tests/data/validate.test.mjs` 的 `--strict` 缺数测试在数据齐全后必然失败。字体测试报缺字 `唠叨檐嘀咔哒衩`，不在 data/world 里（我已避开 `叨腌摞`）。
- **文案**：英文不直译。`glossary.json` 里有菜名与术语的固定译法。

## 6. 已知缺口

- 6 位常客的专属卡缺失（见 §3）。
- 数值缺口见 §4，需要 sim 实测。
- 大箱子 `capacity:4` 与 `balance.orders.maxCarry:3` 冲突，引擎需约定谁生效（建议取 `max`）。
- 没有 `mall` 类型建筑，没有用到 `queue` 之外的新电梯行为。
- 订单模板 `eventPool` 来自现有通用卡，事件作者新增卡后可补充。
- 未做：真人对英文文案的审校。
