# handover/render.md — world + render (R1)

## 做了什么
- **地图**：5 片区 × 40×25 瓦片，173 个节点（每区 34–35）。`js/world/mapgen.mjs` 确定性生成 `data/map/<district>.json`（`node js/world/mapgen.mjs` 重写）。每区：5 个楼门节点 `n_<d>_b01..05`(ref `bld_<d>_NN`)、6 个商家节点 `n_<d>_m01..06`(ref `mch_<d>_NN`)、换电柜 `n_<d>_swap`(ref `swap_<d>_01`)、2 个共享单车点 `n_<d>_bike1/2`(`bikeRack:true`)、起点 `n_<d>_gate`、跨区网关 `n_<d>_gate_<邻区>`。商家 NN 与楼栋 NN 没有绑定关系（商家按 NN 排布在街边，`merchants.json.building` 只是文案归属）。
- **跨区**：每个地图 `portals:[{node,to,toNode,len,modes}]`；邻接 老街↔金融/新村/翠湖，金融↔翠湖，翠湖↔大学城，新村↔大学城。
- **地形规则**：老街环路单行（ebike/bike 单向，步行不受限）、内部巷子只给 bike/walk、楼门支路不给 ebike；金融街大路全开、楼门步行；翠湖内路 bike/walk、楼门 bike/walk；新村仅外环可骑，内巷全步行；大学城全部步行，网关为停车点。
- **路径**：`js/world/map.js` 启动时按模式 Floyd–Warshall（173 节点，<50ms）。
- **美术**：`terrain.js` 瓦片/立面/商铺烘焙；`section.js` 建筑剖面；`scene.js` 场景合成；`sprites.js`+`sprite-gen.js` 54 个精灵；`font.js` 12px 点阵字（Fusion Pixel，OFL，见 LICENSES.md）；`illustrations.js` 20 张插画；`renderer.js` 出画。
- 全流程是「索引色 Pix → 查调色板 → 一次 putImageData」，因此不可能出现抗锯齿/半透明；颜色数 ≤24 由构造保证，并由 Chrome 审计确认（18–20 色，alpha 全 255）。

## 公开接口
- `createWorld(maps)`（`js/world/map.js`）：`route(from,to,mode)→{nodes,len}|null`、`reachable`、`nodeOf(refId)`、`nodeInfo(id)`、`nodeIds()`、`getMap(d)`、**`plan(from,to,vehicle)`**→`{legs:[{mode,nodes,len}],parkAt,cost,forcedWalk?}`（电动车/单车到不了时自动「骑到最近停车点再走」，永远有解）、`walkBack(from,parkNode)`。`len` 单位=瓦片；`PLAN_COST` 仅用于选方案，真实耗时请用 balance 速度。
- `createRenderer(canvas,{palettes,maps,data})`：`render(state,nowMs)→palette hex[24]`；`data` 需含 `buildings`、`weather`；`drawIllustration(id,x=80,y=0,slot?)`（320×180，建议居中 x=80）、`illustrationIds()`、`toLogical`、`resize`。
- `createScene(assets).draw(state,nowMs)→{pix,slot}`（纯函数，Node 可跑，用于测试/截图）。
- 精灵：`registerSprite/getSprite/drawSprite/spritePix/listSprites`。骑手 `spr_rider_{m,f}_{spring,summer,rain}`（别名 `spr_rider_m/f`，24 帧=方向×6）；地图小人 `spr_token_{ebike,bike,walk}`(16×16，帧=方向×2+f)；`spr_customer_01..20`、`spr_merchant_01..10`、`spr_dog_01..05`、`spr_cat_01..03`、`spr_npc_{guard,reception,student,auntie,delivery_other}`。
- 字：`drawText/measureText/wrapText/hasGlyph/glyphBits/stats().missing`。
- 渲染读取的 state 字段：`clock.minute`、`weather`、`rider.{location,travel{route,progress},vehicle,parked,gender}`、`orders.active/offers`（`merchantId`、`dropBuildingId`、`unit{floor,door}`、`status`）。location 为 `{kind:'building',id,floor}` 时自动切剖面。

## 20 张事件插画 id
ill_barefoot_open ill_dog_steals ill_elevator_queue ill_rain_delivery ill_village_maze ill_stairs_climb ill_front_desk ill_gate_guard ill_doorstep_photo ill_dead_battery ill_swap_station ill_campus_locker ill_night_market ill_late_review ill_tip_bonus ill_regular_chat ill_wrong_address ill_heat_wave ill_typhoon_warning ill_shift_end
（事件 JSON 的 `illustration` 字段请只用这些 id；目前只有 ill_barefoot_open 在用，其余由 events 工人按需引用。）

## 测试
- `tests/world/world.test.mjs`：173 节点；25 楼×30 商家 × 三种交通 两两有解（含返程）；全图步行强连通；ebike 外环强连通；各片区地形规则断言。
- `tests/render/scene.test.mjs`：5 区×5 时段×雨、行进插值/跨区、剖面（5 区各 3 楼层）；索引合法、不改 state（深冻结）、确定性、烘焙+绘制 <3s。
- `tests/render/font.test.mjs`：自动扫描 `data/**/*.json` 与 `i18n/*.json` 的全部字符，必须全覆盖（已含 唠叨檐嘀咔哒衬；以后加文案缺字会红）。`tests/render/sprites.test.mjs`、`illustrations.test.mjs`（20 张都画满、≥8 色、确定性）。
- 无头 Chrome：`node tests/render/chrome-shots.mjs`（自起 python 静态服务、随机端口、只杀自己的进程）截 10 张并审计颜色数/alpha。

## 截图（handover/shots/）
`chrome_{laojie_noon,jinrong_noon,cuihu_dusk,xincun_dawn,daxue_night,laojie_rainnight}.png`（4× 实机）、`chrome_section_{office,qilou,village,residence}.png`、`map_*_noon.png`（整图）、`node_*.png`、`illustrations_sheet.png`+`ill/*.png`、`sprites_sheet.png`、`font_proof.png`。

## 已知缺口
- 剖面 `floors/units` 只按 buildings.json；楼内电梯等待只是画面，不含逻辑。商铺/楼门无文字招牌（由 UI 在需要处用 drawText 叠）。
- 行人 NPC/猫狗已有精灵但**场景里尚未摆放**（只有车流、蒸汽、招牌闪、雨丝、换电柜闪）。
- 世界地图 1 瓦片宽路，没有「路况」着色；ebike 在雨天没有额外画面。
- 骑手剖面站位：目标门所在层站在目标门旁，其余在楼梯口。
- 精灵肤色用 k2 色，夜景偏色，属调色板限制。
- `tests/data/validate.test.mjs` 的 “--strict turns count shortfalls” 在数据补齐后失败（QA 文件，需要改成造一个短缺包）。

## 给集成者
- 每帧只调 `renderer.render(state, performance.now())`，UI 用返回的 palette 在其上画；事件期间用 `drawIllustration` 后再画文字面板。
- 坐标：节点像素 = (x*16+8, y*16+8)；引擎的 `travel.route` 直接用节点 id 列表，`progress` 0..1 按各段 Manhattan 长度加权。跨区段用 plan() 返回的 legs（portal 段长度计 `len`，渲染时在区边界瞬移）。
- 引擎请用 `world.plan()` 而不是 `route()` 处理电动车到楼门（楼门不通 ebike）。
- 用 `getState()` 时 `weather` id 含 rain/storm/typhoon 或 weather.json 中 `rain:true` 即视为雨天换雨夜色板。
