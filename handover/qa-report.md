verdict: fail

# 《跑单》QA report

- generated: 2026-12-31T09:15:14.235Z (tools/qa/run-all.mjs --quick)
- git: a4ffffb
- hard failures: 2; warnings: 7
- suite wall time: 753 s

## Suites

| suite | exit | seconds |
|---|---|---|
| repo-tests | 1 | 3 |
| validate-data | 0 | 0 |
| data-audit | 0 | 1 |
| sim-gates | 1 | 11 |
| safety | 0 | 8 |
| e2e | 0 | 731 |

## Hard failures

- **repo-tests** `repo-tests.exit_code_0` :: ✖ --strict turns count shortfalls into errors (8.757958ms) | ℹ fail 1 | ✖ failing tests: | ✖ --strict turns count shortfalls into errors (8.757958ms)
- **sim-gates** `season.all_8_endings_triggered` :: triggered {"end_order_king":64,"end_stay_on":45,"end_safe_sound":82,"end_on_time":29,"end_change_career":20,"end_moonlight":20}; NEVER reached: end_open_shop,end_go_home

## Warnings (soft checks, do not decide the verdict)

- **data-audit** `events.no_strictly_dominant_option(fake choice)` :: 30 cards have a dominant option: evt_a_video_call/wave; evt_a_cookie_gift/eat; evt_a_guard_register/chat; evt_a_exam_student/tell; evt_a_ex_colleague/hello; evt_a_dorm_aunt/chat; evt_a_downstairs_call/wait_here; evt_a_smiley_bag/show (+22 more)
- **data-audit** `events.every_triggered_stage_has_>=10_cards` :: {"deliver":58,"wait":9,"pickup":9,"settle":9,"accept":2,"travel":27,"shiftStart":6}
- **sim-gates** `balance.buying_equipment_pays_back(normal >= frugal)` :: normal(buys ~10 items) 2846 vs frugal(buys none) 3061
- **sim-gates** `day1.real_duration<=22min(plan)` :: median day-1 shift time 24.0 min real (2 shifts x 180 game-min x 4s)
- **sim-gates** `events.every_card_seen_in_some_season_sim` :: 108/120 seen; unseen: evt_a_stairs_six; evt_a_door_opens_photo; evt_a_neighbor_takes; evt_b_route_battery_dead; evt_b_route_flat_tire; evt_b_route_helmet_check; evt_b_route_red_light; evt_b_route_wrong_way; evt_b_route_bike_scan_fail; evt_b_sys_swap_queue (+2)
- **sim-gates** `events.played_tone_mix_~40/30/30(+-8pt)` :: {"trouble":0.26,"comedy":0.48,"choice":0.26}
- **e2e** `e2e.desktop.day1_real_duration<=22min(engine time)` :: 24 min

## E2E metrics

### desktop 1280x720

- finished: true, ending: end_safe_sound, wall 355s (engine fast-forward x60; durations below are ENGINE time = real time at 1x)
- day 1: {"engineMinutes":24,"moneyYuan":236.12,"done":16,"late":10,"accepted":18,"eventsSeen":6}
- first order accepted at 14.9s, first event at 176.7s, avg per order 2.79 min (139 orders)
- console errors: 0, stuck points: 0
- screenshots: handover/qa-shots/desktop-01-title.png, handover/qa-shots/desktop-05-offers.png, handover/qa-shots/desktop-06-deliver.png, handover/qa-shots/desktop-10-event.png, handover/qa-shots/desktop-20-dayend.png, handover/qa-shots/desktop-07-day2.png, handover/qa-shots/desktop-21-shop.png, handover/qa-shots/desktop-99-ending.png

### phone 844x390

- finished: true, ending: end_safe_sound, wall 375s (engine fast-forward x60; durations below are ENGINE time = real time at 1x)
- day 1: {"engineMinutes":21.6,"moneyYuan":223.47,"done":15,"late":9,"accepted":17,"eventsSeen":5}
- first order accepted at 15s, first event at 135.3s, avg per order 2.86 min (126 orders)
- console errors: 0, stuck points: 0
- screenshots: handover/qa-shots/phone-01-title.png, handover/qa-shots/phone-05-offers.png, handover/qa-shots/phone-06-deliver.png, handover/qa-shots/phone-10-event.png, handover/qa-shots/phone-20-dayend.png, handover/qa-shots/phone-07-day2.png, handover/qa-shots/phone-21-shop.png, handover/qa-shots/phone-99-ending.png

## All checks

| suite | level | result | id | detail |
|---|---|---|---|---|
| repo-tests | hard | FAIL | repo-tests.exit_code_0 | ✖ --strict turns count shortfalls into errors (8.757958ms) / ℹ fail 1 / ✖ failing tests: / ✖ --strict turns count shortfalls into errors (8.757958ms) |
| validate-data | hard | PASS | validate-data.exit_code_0 |  |
| data-audit | hard | PASS | count.districts=5 | actual 5 |
| data-audit | hard | PASS | count.buildings=25 | actual 25 |
| data-audit | hard | PASS | count.merchants=30 | actual 30 |
| data-audit | hard | PASS | count.dishes=60 | actual 60 |
| data-audit | hard | PASS | count.orderTemplates=20 | actual 20 |
| data-audit | hard | PASS | count.regulars=12 | actual 12 |
| data-audit | hard | PASS | count.equipment=14 | actual 14 |
| data-audit | hard | PASS | count.endings=8 | actual 8 |
| data-audit | hard | PASS | count.weather=5 | actual 5 |
| data-audit | hard | PASS | count.events=120 | actual 120 |
| data-audit | hard | PASS | ids.unique+format.districts |  |
| data-audit | hard | PASS | ids.unique+format.buildings |  |
| data-audit | hard | PASS | ids.unique+format.merchants |  |
| data-audit | hard | PASS | ids.unique+format.dishes |  |
| data-audit | hard | PASS | ids.unique+format.orderTemplates |  |
| data-audit | hard | PASS | ids.unique+format.regulars |  |
| data-audit | hard | PASS | ids.unique+format.equipment |  |
| data-audit | hard | PASS | ids.unique+format.endings |  |
| data-audit | hard | PASS | ids.unique+format.weather |  |
| data-audit | hard | PASS | ids.unique+format.events |  |
| data-audit | hard | PASS | merchants.6_per_district | {"laojie":6,"jinrong":6,"cuihu":6,"xincun":6,"daxue":6} |
| data-audit | hard | PASS | streets.total=12 | 12 |
| data-audit | hard | PASS | i18n.bilingual_nonempty_all_data |  |
| data-audit | soft | PASS | i18n.no_language_leak |  |
| data-audit | hard | PASS | refs.all_ids_resolve |  |
| data-audit | soft | PASS | refs.every_dish_used_by_a_merchant |  |
| data-audit | soft | PASS | buildings.every_type_is_a_drop_target | types never targeted:  |
| data-audit | hard | PASS | buildings.deliveries_nonempty+floors |  |
| data-audit | hard | PASS | buildings.dupeDoors_floor_in_range |  |
| data-audit | hard | PASS | equipment.requires_no_cycle |  |
| data-audit | soft | PASS | equipment.total_price_~1600yuan | total 1600 yuan |
| data-audit | hard | PASS | dishes.prep_range_valid |  |
| data-audit | hard | PASS | templates.fee_range |  |
| data-audit | hard | PASS | events.options_2to3 |  |
| data-audit | hard | PASS | events.effects_legal_and_in_range |  |
| data-audit | soft | PASS | events.text_length_limits |  |
| data-audit | soft | PASS | events.tone_mix_~40/30/30 | {"comedy":49,"trouble":35,"choice":36} |
| data-audit | hard | PASS | events.A65_B55 |  |
| data-audit | soft | PASS | events.no_card_with_all_options_neutral |  |
| data-audit | soft | WARN | events.no_strictly_dominant_option(fake choice) | 30 cards have a dominant option: evt_a_video_call/wave; evt_a_cookie_gift/eat; evt_a_guard_register/chat; evt_a_exam_student/tell; evt_a_ex_colleague/hello; evt_a_dorm_aunt/chat; evt_a_downstairs_call/wait_here; evt_a_sm |
| data-audit | hard | PASS | expr.all_when_parse |  |
| data-audit | hard | PASS | expr.endings_only_use_state_vars(engine supplies only those) |  |
| data-audit | hard | PASS | expr.flag('x')_always_has_a_setter | flags read but never set:  |
| data-audit | hard | PASS | expr.has('eq')_exists |  |
| data-audit | hard | PASS | expr.met('reg')_exists |  |
| data-audit | hard | PASS | expr.string_compares_use_legal_enum_values(never-true bug) |  |
| data-audit | hard | PASS | events.every_card_can_trigger_in_some_state(not unreachable) |  |
| data-audit | hard | PASS | events.never_a_state_with_no_selectable_option(soft-lock) |  |
| data-audit | hard | PASS | events.every_option_selectable_in_some_state(random=0 rule) |  |
| data-audit | soft | WARN | events.every_triggered_stage_has_>=10_cards | {"deliver":58,"wait":9,"pickup":9,"settle":9,"accept":2,"travel":27,"shiftStart":6} |
| data-audit | hard | PASS | events.no_forced_chain_cycle(infinite event loop) |  |
| data-audit | hard | PASS | regulars.meetable+chapters_satisfiable |  |
| data-audit | hard | PASS | endings.each_satisfiable_by_some_state | {"end_order_king":669,"end_open_shop":4410,"end_go_home":6591,"end_stay_on":3947,"end_on_time":17879,"end_moonlight":6173,"end_safe_sound":3187,"end_change_career":22255} |
| data-audit | hard | PASS | endings.priorities_unique |  |
| data-audit | hard | PASS | endings.fallback_covers_every_state |  |
| sim-gates | hard | PASS | reach.edges_reference_existing_nodes |  |
| sim-gates | hard | PASS | reach.30_merchants+25_buildings_have_map_node | nodes 55/55, unmapped:  |
| sim-gates | hard | PASS | reach.all_targets_walk_connected_both_ways |  |
| sim-gates | hard | PASS | reach.no_isolated_nodes |  |
| sim-gates | hard | PASS | reach.all_55x55_pairs_reachable_with_return | 2970 pairs, 0 fail  |
| sim-gates | hard | PASS | reach.building_units_and_dupe_doors_wellformed |  |
| sim-gates | hard | PASS | reach.engine_moveTo_chain_all_55_targets_x3_orders | 165 legs;  |
| sim-gates | soft | PASS | reach.no_leg_over_60_game_min |  |
| sim-gates | hard | PASS | fuzz.500_orders_x3_seeds_no_throw/no_stuck/no_NaN/negative | 1500 orders accepted over 9 seasons;  |
| sim-gates | hard | PASS | fuzz.event_every_3-4_orders(mean gap in [2.5,4.5]) | mean gap 3.23 accepted orders over 481 events; min 1 max 5 |
| sim-gates | soft | PASS | fuzz.event_gap_p90<=6 | p90 4 |
| sim-gates | hard | PASS | season.no_stuck_no_invariant_violation_no_failed_actions | stuck=0 bad=0 failedActions=0 () |
| sim-gates | hard | PASS | season.normal_100_runs_income_in_2000-3000_yuan(median) | median 2846 p10 2746 p90 2965 (min 2742 max 2972) |
| sim-gates | hard | PASS | season.normal_>=90%_of_runs_inside_2000-3000 | 100% |
| sim-gates | hard | PASS | season.novice_and_expert_medians_inside_2000-3000 | novice 2447 expert 2438 |
| sim-gates | soft | PASS | season.skill_ordering(normal_not_better_than_expert_by_much; novice<normal) | novice 2447 normal 2846 expert 2438 |
| sim-gates | soft | WARN | balance.buying_equipment_pays_back(normal >= frugal) | normal(buys ~10 items) 2846 vs frugal(buys none) 3061 |
| sim-gates | soft | PASS | balance.novice_does_not_nearly_match_normal(skill matters >= 8%) | novice/normal = 0.86 |
| sim-gates | hard | FAIL | season.all_8_endings_triggered | triggered {"end_order_king":64,"end_stay_on":45,"end_safe_sound":82,"end_on_time":29,"end_change_career":20,"end_moonlight":20}; NEVER reached: end_open_shop,end_go_home |
| sim-gates | soft | WARN | day1.real_duration<=22min(plan) | median day-1 shift time 24.0 min real (2 shifts x 180 game-min x 4s) |
| sim-gates | soft | PASS | day1.novice_net>=100yuan | p10 193 |
| sim-gates | hard | PASS | events.orders_per_event_in_[3,4.5]_over_all_season_sims | 3.16 accepted orders/event |
| sim-gates | hard | PASS | events.no_card_more_than_2x_per_season | max 2 |
| sim-gates | hard | PASS | events.same_category_3_in_a_row_~0 | max ratio 0.000 |
| sim-gates | soft | WARN | events.every_card_seen_in_some_season_sim | 108/120 seen; unseen: evt_a_stairs_six; evt_a_door_opens_photo; evt_a_neighbor_takes; evt_b_route_battery_dead; evt_b_route_flat_tire; evt_b_route_helmet_check; evt_b_route_red_light; evt_b_route_wrong_way; evt_b_route_b |
| sim-gates | soft | WARN | events.played_tone_mix_~40/30/30(+-8pt) | {"trouble":0.26,"comedy":0.48,"choice":0.26} |
| sim-gates | hard | PASS | determinism.same_seed_same_actions_same_state_hash | 27fb83e1 vs 27fb83e1 |
| sim-gates | hard | PASS | determinism.different_seed_differs |  |
| sim-gates | hard | PASS | save.roundtrip_any_tick_continue_identical |  |
| sim-gates | hard | PASS | save.v1_migration_keeps_progress_no_undefined_playable | day 4, money 67123, 50 history orders preserved |
| sim-gates | hard | PASS | save.hostile_saves_rejected_with_error(not silently accepted) |  |
| safety | hard | PASS | events.no_violation_option_is_net_positive |  |
| safety | hard | PASS | events.at_least_one_violation_option_exists(test is not vacuous) | 4 found |
| safety | soft | PASS | events.violation_options_have_some_consequence |  |
| safety | hard | PASS | engine.alley_shortcut_not_profitable(income gain <= 0 or safety cost) | income gain -91.5 yuan with safety ending at 0.5 |
| safety | hard | PASS | engine.alley_shortcut_must_cost_income(no free lunch: gain <= 30 yuan/season) | gain -91.5 |
| safety | soft | PASS | safety.low_safety_changes_ending_for_best_players | if identical, safety score has no visible consequence for strong players |
| e2e | hard | PASS | e2e.desktop.played_to_season_ending | finished=true wall=355s day=14 phase=ended ending=end_safe_sound |
| e2e | hard | PASS | e2e.desktop.no_console_errors |  |
| e2e | hard | PASS | e2e.desktop.no_stuck_point | [] |
| e2e | hard | PASS | e2e.desktop.no_script_issues |  |
| e2e | soft | WARN | e2e.desktop.day1_real_duration<=22min(engine time) | 24 min |
| e2e | hard | PASS | e2e.desktop.day1_real_duration<=30min(sanity) | 24 min |
| e2e | hard | PASS | e2e.desktop.first_order_accepted_within_90s | 14.9s (90s offer rule + 60s bot slack) |
| e2e | hard | PASS | e2e.desktop.first_order_delivered |  |
| e2e | soft | PASS | e2e.desktop.day1_completion_rate>=0.6 | 0.89 |
| e2e | hard | PASS | e2e.desktop.event_within_first_10_min | first event at 176.7s |
| e2e | soft | PASS | e2e.desktop.first_event_within_180s(contract first-day rule) | 176.7s |
| e2e | hard | PASS | e2e.desktop.avg_real_time_per_order<=4min | 2.79 min over 139 orders |
| e2e | hard | PASS | e2e.phone.played_to_season_ending | finished=true wall=375s day=14 phase=ended ending=end_safe_sound |
| e2e | hard | PASS | e2e.phone.no_console_errors |  |
| e2e | hard | PASS | e2e.phone.no_stuck_point | [] |
| e2e | hard | PASS | e2e.phone.no_script_issues |  |
| e2e | soft | PASS | e2e.phone.day1_real_duration<=22min(engine time) | 21.6 min |
| e2e | hard | PASS | e2e.phone.day1_real_duration<=30min(sanity) | 21.6 min |
| e2e | hard | PASS | e2e.phone.first_order_accepted_within_90s | 15s (90s offer rule + 60s bot slack) |
| e2e | hard | PASS | e2e.phone.first_order_delivered |  |
| e2e | soft | PASS | e2e.phone.day1_completion_rate>=0.6 | 0.88 |
| e2e | hard | PASS | e2e.phone.event_within_first_10_min | first event at 135.3s |
| e2e | soft | PASS | e2e.phone.first_event_within_180s(contract first-day rule) | 135.3s |
| e2e | hard | PASS | e2e.phone.avg_real_time_per_order<=4min | 2.86 min over 126 orders |
