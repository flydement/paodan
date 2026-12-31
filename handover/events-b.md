# events-B 交付说明

55 张：route 30 / notes 15 / system_b 10。校验：`node tools/validate-data.mjs --strict`。

## 统计

| tone | 张数 | 占比 |
|---|---|---|
| comedy | 22 | 40% |
| trouble | 16 | 29% |
| choice | 17 | 31% |

各文件：

| 文件 | comedy | trouble | choice |
|---|---|---|---|
| route.json | 12 | 10 | 8 |
| notes.json | 6 | 3 | 6 |
| system_b.json | 4 | 3 | 3 |

## 片区覆盖（when 里限定片区的卡；其余卡全片区通用）

| 片区 | 专属卡 |
|---|---|
| laojie | route_lost_tourist, route_chestnut_stand |
| jinrong | route_glass_glare, reg_lin_1, reg_lin_2 |
| cuihu | route_lost_tourist, route_goose_block, reg_wang_1, reg_wang_2 |
| xincun | route_alley_laundry, route_kite_dog, reg_wu_1, reg_wu_2, reg_mi_1, reg_mi_2 |
| daxue | route_campus_rush, reg_hao_1, reg_hao_2, reg_yu_1, reg_yu_2 |

## 天气覆盖

| 天气 | 卡 |
|---|---|
| wx_sunny | sys_sunny_mood |
| wx_rain_light | sys_light_rain_mist |
| wx_rain_heavy / raining | route_sudden_rain, route_puddle_splash, route_glass_glare, route_umbrella_stranger, sys_storm_alert |
| wx_heat | route_heat_wave, route_peer_water, sys_heat_advisory |
| wx_typhoon_warn | route_typhoon_gust, sys_typhoon_alert |

## 交通工具覆盖

| 工具 | 卡 |
|---|---|
| ebike | route_battery_dead, route_flat_tire, route_helmet_check, route_red_light, route_wrong_way, sys_swap_queue, sys_restricted_street, sys_swap_broken |
| bike | route_flat_tire, route_red_light, route_wrong_way, route_bike_scan_fail |
| walk | route_walk_blister |

## 全部 id

| id | 分类 | tone | when |
|---|---|---|---|
| evt_b_route_sudden_rain | route | trouble | `travel && raining && random < 0.2` |
| evt_b_route_jam | route | trouble | `travel && route=='main' && (lunch \|\| dinner) && random < 0.18` |
| evt_b_route_battery_dead | route | trouble | `travel && vehicle=='ebike' && battery < 20` |
| evt_b_route_flat_tire | route | trouble | `travel && (vehicle=='ebike' \|\| vehicle=='bike') && random < 0.1` |
| evt_b_route_heat_wave | route | trouble | `travel && weather=='wx_heat' && random < 0.25` |
| evt_b_route_typhoon_gust | route | trouble | `travel && weather=='wx_typhoon_warn' && random < 0.3` |
| evt_b_route_walk_blister | route | trouble | `travel && vehicle=='walk' && stamina < 60` |
| evt_b_route_campus_rush | route | trouble | `travel && district=='daxue' && lunch && random < 0.3` |
| evt_b_route_roadwork_detour | route | choice | `travel && route=='main' && random < 0.15` |
| evt_b_route_helmet_check | route | choice | `travel && vehicle=='ebike' && random < 0.12` |
| evt_b_route_red_light | route | choice | `travel && (vehicle=='ebike' \|\| vehicle=='bike') && random < 0.15` |
| evt_b_route_wrong_way | route | choice | `travel && (vehicle=='ebike' \|\| vehicle=='bike') && route=='alley' && random < 0.12` |
| evt_b_route_lost_tourist | route | choice | `travel && (district=='laojie' \|\| district=='cuihu') && random < 0.15` |
| evt_b_route_elder_crossing | route | choice | `travel && random < 0.12` |
| evt_b_route_chestnut_stand | route | choice | `travel && district=='laojie' && random < 0.2` |
| evt_b_route_cat_follows | route | comedy | `travel && random < 0.12` |
| evt_b_route_peer_water | route | comedy | `travel && (weather=='wx_heat' \|\| stamina < 70)` |
| evt_b_route_puddle_splash | route | comedy | `travel && raining && random < 0.2` |
| evt_b_route_bike_scan_fail | route | comedy | `travel && vehicle=='bike' && random < 0.15` |
| evt_b_route_alley_laundry | route | comedy | `travel && district=='xincun' && route=='alley' && random < 0.2` |
| evt_b_route_goose_block | route | comedy | `travel && district=='cuihu' && random < 0.2` |
| evt_b_route_kite_dog | route | comedy | `travel && district=='xincun' && random < 0.15` |
| evt_b_route_glass_glare | route | comedy | `travel && district=='jinrong' && !raining && random < 0.2` |
| evt_b_route_umbrella_stranger | route | comedy | `travel && raining && random < 0.15` |
| evt_b_reg_wu_1 | route | comedy | `deliver && district=='xincun' && building=='village' && random < 0.4` |
| evt_b_reg_wu_2 | route | trouble | `deliver && district=='xincun' && building=='village' && random < 0.4` |
| evt_b_reg_hao_1 | route | comedy | `deliver && district=='daxue' && building=='market' && random < 0.4` |
| evt_b_reg_hao_2 | route | trouble | `deliver && district=='daxue' && building=='market' && random < 0.4` |
| evt_b_reg_wang_1 | route | comedy | `deliver && district=='cuihu' && building=='residence' && random < 0.4` |
| evt_b_reg_wang_2 | route | choice | `deliver && district=='cuihu' && building=='residence' && random < 0.4` |
| evt_b_note_dont_knock | note | choice | `deliver && random < 0.2` |
| evt_b_note_no_cilantro | note | comedy | `deliver && random < 0.2` |
| evt_b_note_quiet_doorstep | note | choice | `deliver && building=='residence' && random < 0.2` |
| evt_b_note_call_first | note | choice | `deliver && random < 0.2` |
| evt_b_note_no_answer | note | trouble | `deliver && random < 0.1` |
| evt_b_note_wrong_address | note | trouble | `deliver && random < 0.1` |
| evt_b_note_big_dog | note | comedy | `deliver && random < 0.15` |
| evt_b_note_soup_careful | note | trouble | `deliver && random < 0.12` |
| evt_b_note_birthday | note | comedy | `deliver && random < 0.12` |
| evt_b_reg_lin_1 | note | comedy | `deliver && district=='jinrong' && building=='office' && random < 0.4` |
| evt_b_reg_lin_2 | note | choice | `deliver && district=='jinrong' && building=='office' && random < 0.4` |
| evt_b_reg_mi_1 | note | comedy | `deliver && district=='xincun' && building=='village' && random < 0.4` |
| evt_b_reg_mi_2 | note | choice | `deliver && district=='xincun' && building=='village' && random < 0.4` |
| evt_b_reg_yu_1 | note | comedy | `deliver && district=='daxue' && building=='campus' && random < 0.4` |
| evt_b_reg_yu_2 | note | choice | `deliver && district=='daxue' && building=='campus' && random < 0.4` |
| evt_b_sys_storm_alert | system | trouble | `stage=='shiftStart' && (weather=='wx_rain_heavy' \|\| raining) && random < 0.5` |
| evt_b_sys_typhoon_alert | system | trouble | `stage=='shiftStart' && weather=='wx_typhoon_warn'` |
| evt_b_sys_swap_queue | system | choice | `travel && vehicle=='ebike' && battery < 40 && random < 0.4` |
| evt_b_sys_restricted_street | system | choice | `travel && vehicle=='ebike' && random < 0.15` |
| evt_b_sys_heat_advisory | system | trouble | `stage=='shiftStart' && weather=='wx_heat'` |
| evt_b_sys_sunny_mood | system | comedy | `stage=='shiftStart' && weather=='wx_sunny' && random < 0.3` |
| evt_b_sys_light_rain_mist | system | comedy | `stage=='shiftStart' && weather=='wx_rain_light' && random < 0.4` |
| evt_b_sys_rest_station | system | comedy | `stage=='shiftStart' && random < 0.15` |
| evt_b_sys_app_duck | system | comedy | `accept && random < 0.1` |
| evt_b_sys_swap_broken | system | choice | `travel && vehicle=='ebike' && battery < 50 && random < 0.25` |

## 约定与待对齐

- 天气 id 已与 data/world/weather.json 对齐（wx_typhoon_warn）。
- 回调：`evt_b_note_call_first` 选“拨电话”→ chain 到 `evt_b_note_no_answer`。12 张常客卡（`evt_b_reg_*`，once，所有选项带 regularAdvance，when 与 regulars.json 章节一致）：lin/mi/yu 在 notes.json，wu/hao/wang 在 route.json，计入 30/15 配额。
- flag：`photo_taken checked_dish helmet_tip bike_parked`。
- 违规选项（闯红灯/逆行/超速/硬骑步行街/说赶时间走）只有罚款、口碑、体力或电量的负效果，没有时间收益。
