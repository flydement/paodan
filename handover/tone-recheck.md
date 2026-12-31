verdict: pass

# 《跑单》文案复检（第 2 次，独立读者）

- 范围：`git pull` 后（HEAD `f6e62e1`，含 `2664b91`）。全库（`data/events`、`data/world`、`i18n/en.json`）英文逐条扫描 elevator / lift / complex / apartment / rider / poncho / eave / umbrella。

## 1. 上次的 3 条新必改

| # | 位置 | 现状 | 结果 |
|---|---|---|---|
| N1 | `data/world/merchants.json` · `mch_daxue_05` boss en | "…so lift it carefully" | 已解决 |
| N2 | `evt_a_reg_gui_2` title | zh「桂姨的雨披」/ en "Auntie Gui's Poncho" | 已解决 |
| N3 | `evt_b_route_umbrella_stranger` title | zh「屋檐下的大姐」/ en "The Woman Under the Eave" | 已解决 |

## 2. 全库误伤扫描（lift / elevator 批量替换）

- "elevator" 共出现在 20 余处，全部作名词（Six Floors, No Elevator / Elevator Needs a Card / Elevator B / card-reader elevators / bld.info 等），没有一处当动词用。
- "lift" 作动词只剩 `mch_daxue_05`，已正确。
- "complex / apartment / rider" 的替换点也读过：语法都通，没有误伤。
- 数据与 i18n 全库无 umbrella 字样（卡 id `evt_b_route_umbrella_stranger` 里有，玩家看不到）。
- 无 Aohao、阿强猪脚饭、小哥 / 小伙子（只剩店名「烤冷面小哥」）残留。

## 3. M01–M18

上次已逐条核对通过，本次相关文件未再被改坏（`2664b91` 之后的提交只动了引擎、数值、测试和建筑 trouble 的 UI 显示）。18 条全部保持已解决，没有新的必改。

## 4. 建议（不影响 verdict）

- `reg_uncle_zhang` desc en：「A gruff, soft-hearted complex guard」读起来像 "complex" 是形容词。→ "A gruff, soft-hearted housing-complex guard…"。
- 上次的 S1–S3 建议仍未处理，由作者决定：暴雨 / 台风 `go`、`brave` 的时间成本、`eq_ebike_pro` 的「雨天也敢骑」、`evt_b_route_jam` 的发消息、`reg_teacher_wang` bio[1] 引号嵌套、`evt_a_reg_he_1` 标题「数零钱」、`err.BAD_PARAMS` en、`reg_vendor_hao` bio[2] 的「傍晚」。

## 5. 未检查

- 没有跑游戏看 UI 缩写是否溢出点阵框。
