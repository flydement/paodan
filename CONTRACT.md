# 《跑单》CONTRACT v1.0

本文件是并行开发的唯一契约。与规划 v1.0 冲突处以本文件为准（依据评审报告 `paodan-plan-review.md`，制作已拍板）。
**所有数值是「原型基准值」，由 `tools/sim.mjs` 实测后回填 `data/world/balance.json`，不是定论。**
"完成首日 ≥60%" 在原型阶段是**未验证的假设**，不是已达成指标。

## 0. 硬约束

- 纯静态 ES modules，无构建，无 npm 依赖。入口 `index.html` + `js/main.js`。必须经本地静态服务器访问（`file://` 下 ES modules 不可用）。
- 逻辑分辨率 480x270，整数倍放大（CSS `image-rendering: pixelated`），最近邻。世界是**纯 2D 俯视格子**（不做 2.5D）。瓦片 16x16，角色 24x32。
- 禁止：`ctx.rotate`、非整数缩放、`globalAlpha`、半透明 `fillStyle`、`imageSmoothingEnabled=true`。夜景变暗只换调色板。所有绘制坐标取整。
- 像素美术全部程序生成（像素数组/绘制函数）。音频用 WebAudio 合成。
- `js/engine/*` 必须在 Node 无 DOM 运行：禁用 `window document localStorage Date.now Math.random eval new Function`（`tests/engine/engine.test.mjs` 会 grep 检查）。随机只用种子 RNG，时间只用固定步长。

## 1. 目录与文件归属（每个文件只有一个 owner）

| owner | 路径 | 说明 |
|---|---|---|
| **architect** | `CONTRACT.md` `README.md` `.gitignore` `js/data-manifest.js` `js/engine/expr.js` `tests/expr.test.mjs` | 契约冻结文件。`expr.js` 变更需书面通知 |
| **engine** | `js/engine/*`（除 expr.js）`tests/engine/*` | `index.js` `state.js` `actions.js` `save.js` `rng.js` `bots.js`；后续可增文件 |
| **world+render** | `js/world/*` `js/render/*` `data/map/*` `data/font/*` `LICENSES.md` `tests/world/*` `tests/render/*` | 路径图/可达性、渲染、精灵、点阵字、地图与调色板 |
| **ui+audio+i18n** | `index.html` `js/main.js` `js/ui/*` `js/audio/*` `js/i18n/*` `i18n/*.json` `tests/ui/*` | UI 画在同一 canvas 上；`js/ui/loader.js` 浏览器数据加载 |
| **world-data** | `data/world/*.json`（含 `balance.json`） | districts buildings merchants dishes order_templates regulars equipment endings weather balance |
| **events-A**（65 张） | `data/events/delivery.json`(35) `data/events/merchant.json`(20) `data/events/system_a.json`(10：差评/打赏/单王榜等) | id 前缀 `evt_a_` |
| **events-B**（55 张） | `data/events/route.json`(30) `data/events/notes.json`(15) `data/events/system_b.json`(10：天气/预警/换电柜排队等) | id 前缀 `evt_b_` |
| **tools/QA** | `tools/*` `tests/data/*` `tests/*.test.mjs`（除 expr）`tests/sim/*` | 架构师起头，QA 追加 |

规则：不得改他人路径；需要新字段/新白名单项，提 issue 给 architect（在 CHANGELOG 追加请求）。

## 2. 引擎公开 API（`js/engine/index.js`）

```js
import { createGame, loadGame, migrate, SAVE_VERSION } from './js/engine/index.js';
const game = createGame(seed, { data, rider?:{name,gender:'m'|'f'}, lang?, save? });
```

- `data` = 数据包：`{districts,buildings,merchants,dishes,orderTemplates,regulars,equipment,endings,weather,events,balance}`。浏览器用 `js/ui/loader.js loadAll()`，Node 用 `tools/lib/load-data.mjs loadAllNode()`，文件清单来自 `js/data-manifest.js`。
- `game.tick(dtMs)`：累加后按固定步长 `balance.time.stepMs`(100ms) 推进；暂停/非 `shift` 阶段无操作。
- `game.dispatch(action)` → `{ok:true,...}` 或 `{ok:false,error:{code,message}}`；**不抛异常**。错误码：`UNKNOWN_ACTION BAD_PARAMS BAD_PHASE NOT_FOUND NOT_ALLOWED INSUFFICIENT NOT_IMPLEMENTED`。
- `game.getState()`：深冻结的 JSON 快照（副本）。UI/渲染不得持有并修改引擎内部对象。
- `game.on(evt, cb)` → 取消函数；`'*'` 监听全部。回调参数 `(payload, evtName)`。
- `game.save()` → JSON 存档；`loadGame(save, {data})`；`migrate(save)`。存档键名（UI 使用）`paodan.save.v1`。
- RNG：按子系统独立流 `orders events weather prep misc`（mulberry32，种子派生），状态随存档保存。同 seed + 同 action 序列 ⇒ 同状态。

### 2.1 Actions（`{type, ...params}`）

| type | 参数 | 允许阶段 | 说明 |
|---|---|---|---|
| `startShift` | — | idle | 开始下一班（午/晚），发 `shift:start` |
| `endShift` | — | shift | 提前收班 |
| `pause` | `paused:boolean` | any | |
| `acceptOrder` | `orderId` | shift | 接单（最多同时 `orders.maxCarry`=3） |
| `skipOrder` | `orderId` | shift | 跳过 |
| `moveTo` | `target:{kind:'merchant'\|'building'\|'swapStation'\|'node', id}` | shift | 移动目标；到达由引擎自动判定并发 `rider:arrived`（到店即此） |
| `urge` | `orderId` | shift | 催单 |
| `report` | `orderId` | shift | 报备出餐慢 |
| `checkTicket` | `orderId` | shift | 核单 |
| `pickup` | `orderId` | shift | 取餐（出餐完成后） |
| `leaveMerchant` | `orderId` | shift | 先走，回头再取 |
| `chooseRoute` | `orderId, route:'main'\|'alley'\|'walk'` | shift | 选路线 |
| `chooseVehicle` | `vehicle:'ebike'\|'bike'\|'walk'` | shift | 选交通 |
| `parkSwap` | `mode:'park'\|'retrieve'` | shift | 停车换乘 / 取车 |
| `swapBattery` | `stationId` | shift | 换电（花费 `battery.swapCostCents`） |
| `deliver` | `orderId, method:'handover'\|'doorstep'\|'locker'\|'guardroom', contact:'bell'\|'call'\|'none'` | shift | 交付方式；`doorstep` 自动拍照留证 |
| `chooseEventOption` | `instanceId, optionId` | event | 事件选项（事件期间时钟冻结） |
| `appeal` | `reviewId` | idle/dayEnd | 申诉，成功率 `appeal.base + checked*0.25 + photo*0.25 + reported*0.15` |
| `buyEquipment` | `equipmentId` | dayEnd | 买装备，买后自动生效 |
| `nextDay` | — | dayEnd | 进入下一天（第 14 天后判结局，phase=`ended`） |

### 2.2 引擎事件（`on`）

`shift:start{day,shift}` `shift:end{day,shift}` `day:end{day,netCents}` `season:end{ending}` `order:offered{order}` `order:offerExpired{orderId}` `order:accepted{orderId}` `order:skipped{orderId}` `order:ready{orderId}` `order:pickedUp{orderId}` `order:delivered{orderId,onTime,tipCents,feeCents}` `order:late{orderId}` `order:cancelled{orderId,reason}` `rider:travelStart{from,to,mode}` `rider:arrived{target}` `rider:modeChanged{vehicle}` `battery:swapped{}` `event:triggered{instanceId,cardId}` `event:resolved{cardId,optionId}` `review:posted{review}` `appeal:resolved{reviewId,success}` `money:changed{deltaCents}` `equipment:bought{id}` `weather:changed{id}` `regular:chapter{regularId,chapter}` `ending:decided{id}` `state:changed{cause}`（每次成功 dispatch 后）。

规则：UI 不轮询引擎内部对象；渲染动画跟随引擎（引擎先算结果与耗时，画面补动画，引擎**不等**画面回传）。

## 3. State 结构（`getState()`）

单位：**金额=整数分(cents)；口碑=整数×100（450=4.50，范围 400–500）；时间=游戏分钟（1 游戏分=4 现实秒，`balance.time.secPerGameMin`）；坐标=瓦片**。全部可 JSON 序列化，无函数/类/循环。

```jsonc
{
  "stateVersion": 1, "seed": "123", "phase": "idle",       // idle|shift|event|dayEnd|ended
  "paused": false,
  "clock": { "day": 1, "shift": "lunch", "shiftTicks": 0, "minute": 630, "tickCount": 0 }, // minute = minutes of day
  "rider": {
    "name": "Rider", "gender": "f", "moneyCents": 0, "rating": 450, "safety": 100,
    "battery": 100, "stamina": 100, "vehicle": "ebike",
    "parked": null,                                          // {vehicle, node}
    "location": { "kind": "world", "node": "n_laojie_gate" },// 或 {kind:"building", id, floor}（剖面，时间照走）
    "travel": null,                                          // {from,to,mode,route:[nodeIds],progress:0..1,etaMin}
    "equipment": ["eq_ebike_swap"]
  },
  "orders": {
    "offers":  [ /* Order */ ], "active": [ /* Order, 最多3 */ ], "history": [ /* Order(终态) */ ]
  },
  "weather": "wx_sunny",
  "event": null,                                             // {instanceId, cardId, orderId|null}，phase==='event' 时非空
  "eventLog": { "perCard": {"evt_a_x": 1}, "recentCategories": [], "ordersSinceEvent": 0 },
  "flags": { "kicked_slippers": true },
  "regulars": { "reg_uncle_zhang": { "met": true, "chapter": 1, "affinity": 2 } },
  "reviews": [ { "id": "rv_1", "orderId": "o_1", "delta": -10, "appealable": true, "appealed": false,
                 "evidence": { "checked": true, "photo": false, "reported": false } } ],
  "stats": { "ordersDone": 0, "ordersToday": 0, "ordersLate": 0, "tipsCents": 0, "eventsSeen": 0, "daily": [] },
  "ending": null
}
```

**Order**：
```jsonc
{ "id": "o_17", "templateId": "otpl_01", "merchantId": "mch_laojie_01", "dropBuildingId": "bld_cuihu_02",
  "merchantDistrict": "laojie", "dropDistrict": "cuihu", "dishes": ["dish_x"], "unit": {"floor": 5, "door": "502"},
  "note": {"zh":"..","en":".."}|null,
  "status": "offered",        // offered|accepted|cooking|ready|carrying|delivered|late|cancelled
  "deadlineMin": 912.0,       // 绝对游戏分钟；从接单起算（出餐时间已计入生成公式）
  "readyMin": 880.0, "feeCents": 1100, "tipCents": 0, "checked": false, "photo": false, "reported": false,
  "method": null, "route": "main", "eventPool": ["evt_a_x"] }
```
订单生成：`deadline = ceil(estTravelMin × orders.deadlineTravelMul) + orders.deadlineExtraMin`（游戏分）；首日 ×`firstDay.deadlineMul`。同片区 `orders.sameDistrictRate`=70%，其余相邻片区。

## 4. 数据 schema

所有数据文件是 JSON **数组**（`balance.json` 是对象）。所有可见文案字段为 `{zh,en}`，**两种语言都必须非空**。`tools/validate-data.mjs` 是权威实现，本节与其冲突时以校验器为准并立即修契约。

### 4.0 数据包与清单
`js/data-manifest.js` 定义：`DATA_FILES`、`BALANCE_FILE`、`MAP_FILES`、`EVENT_FILES`（每文件 category/前缀/目标数）、`TARGETS`。禁止在别处硬编码路径。

### 4.1 district `data/world/districts.json`
`{id:'laojie'|'jinrong'|'cuihu'|'xincun'|'daxue', name:L, desc:L, vehicles:{ebike:bool,bike:bool}, streets:[{id:'st_<district>_NN', name:L}]}`（全局 12 条街）

### 4.2 building `buildings.json`（25 个 `buildingId`，每个是一个可进入的剖面实例）
`{id:'bld_<district>_NN', district, street, type:'office|mall|residence|village|qilou|campus|market', name:L, floors:1..40, floorsVisible:1..7（剖面同屏最多 7 层窗口）, unitsPerFloor, dupeDoors:[{floor,door,dupeOf}], elevator:{type:'none|normal|card|queue', waitMin:[min,max]}（离散等待，不做电梯物理）, access:string, mapPos:{x,y}, deliveries:['handover'|'doorstep'|'locker'|'guardroom']}`

### 4.3 effects 白名单与单位（事件卡/选项共用）
`effects: [ {k,...} ]`，**只允许**：

| k | 字段 | 单位 / 范围 |
|---|---|---|
| `rating` | `d:int` | 口碑×100，**选项内 −5..5** |
| `tip` | `d:int` | 分，0..500 |
| `money` | `d:int` | 分，−5000..5000 |
| `timeMin` | `d:int` | 游戏分钟，加到当前订单时限（正=更多时间），−20..20 |
| `stamina` | `d:int` | −30..30 |
| `battery` | `d:int` | 百分点，−30..30 |
| `flag` | `v:'name'` 设置；`v:'!name'` 清除 | snake_case |
| `callback` | `name`+`arg` | `chain`(arg=事件id，下一次必触发) `regularAdvance`(regular id) `spawnOrder`(order template id) `unlockShortcut`(building id) |

安全分不可通过效果直接加分（只由引擎按守规矩/违规结算）。事件不改路径，只改时间/金钱/口碑/体力/电量。

### 4.4 受限表达式（`when` 字段；决定：用字符串表达式，不用 JSON 结构，因已实现并可静态校验）
实现：`js/engine/expr.js`（无 eval，无属性访问，解析期校验变量白名单）。
- 运算：`|| && ! == != < <= > >= + - * / %`，括号，字符串 `'x'`，数字，`true/false`。
- 函数：`flag('n') has('eq_id') met('reg_id') min() max() abs()`。
- `random`：每次引用从引擎 `events` 流取新 [0,1) 浮点。
- 变量白名单见 `expr.js` 的 `VARIABLES`（含 day hour rating(×100) money(分) battery stamina stage shift building district weather vehicle route merchantStatus raining deliver travel wait pickup settle lunch dinner night hasElevator late checked photo reported …）。`stage ∈ accept|wait|pickup|travel|deliver|settle|shiftStart|shiftEnd|idle`，同名布尔别名可直接用（如 `deliver && building=='residence' && random<0.15`）。
- 新增变量需改 `expr.js`（architect），并追加 CHANGELOG。
- 求值：引擎在对应 `stage` 钩子上对候选卡求值，满足的按 `weight` 抽取。

### 4.5 event card `data/events/*.json`
```jsonc
{ "id": "evt_a_barefoot_open",              // 前缀 evt_a_(events-A) / evt_b_(events-B)
  "category": "delivery",                   // 必须与文件匹配: delivery|merchant|system(A:system_a) / route|note|system(B:system_b)
  "tone": "comedy",                         // comedy|trouble|choice，全局目标比 40/30/30
  "interactive": true,                      // 恒为 true：每卡都有 2–3 个选项（纯展示卡用“继续”类选项）
  "regularId": null,                        // 常客卡填 reg_*，否则 null
  "when": "deliver && building=='residence' && random<0.15",
  "weight": 1, "cooldown": 3,               // cooldown = 同卡最少间隔订单数
  "once": false,
  "illustration": "ill_xxx",                // 可选
  "title": L, "text": L,                    // 长度上限见下
  "effects": [],                            // 触发时立即应用
  "options": [ { "id":"warn", "label":L, "when":"可选表达式", "effects":[{"k":"rating","d":5},{"k":"tip","d":100}], "result":L } ] }
```
长度上限（字符，zh/en）：title 12/28，text 100/220，label 16/36，result 50/110（一屏 ≈ 40 汉字列）。
引擎约束（`balance.events`）：每 3–4 单至少 1 事件；同卡赛季 ≤2 次；同类别连续 ≤2；事件期间时钟冻结。
内容准则（QA 审查）：温和喜剧，不取笑顾客/骑手，不涉政治/地域/职业歧视，不写悲惨，不给违章带来收益，不用真实品牌/地名。

**调性样例**：喜剧 `evt_a_barefoot_open`；麻烦 `evt_b_route_sudden_rain`；选择 `evt_b_note_dont_knock`（见 `data/events/`）。

### 4.6 merchant / dish / order_template
- merchant：`{id:'mch_<district>_NN', district, building, name:L, cuisine, dishes:[dish ids], busy:0..1}`（全局 30，每片区 6）
- dish：`{id:'dish_<slug>', name:L, priceCents, prepMin:[min,max]（出餐游戏分）, category}`（60）
- order_template：`{id:'otpl_NN', merchantDistrict, dropDistrict:'same'|'any'|district id, merchant:id|null, dropBuildingType, dishCount:[min,max], estTravelMin, baseFeeCents:500..900, note:L|null, peak:'lunch|dinner|any', weight, eventPool:[event ids]}`（20；`merchant:null` = 从该片区商家随机）

### 4.7 regular `regulars.json`
`{id:'reg_<slug>', name:L, desc:L, building, favoriteDishes:[], tipBonus:0..5, ratingForgiveness:0..1, chapters:[{id,minDay,when,event}]}`（12；常客卡仍在事件文件里，`regularId` 指回。常客卡数量单独统计，从 120 中划约 24 张）

### 4.8 equipment `equipment.json`
`{id:'eq_<slug>', slot:'vehicle|box|protect|other', tier:1..4, name:L, desc:L, priceCents, requires:eq id|null, stats:{…}}`，`stats` 键白名单：`speedMul batteryMax batteryDrainMul heatKeep capacity rainSlipMul safetyBonus staminaDrainMul tipChance signalBonus navHint`。14 件（车4 箱3 防护4 其他3），总价约 ¥1600，典型只买 5–7 件（¥350–450）。

### 4.9 ending / weather
- ending：`{id:'end_<slug>', priority:int, when:expr, title:L, text:L}`（8；满足的取最高 priority）。表达式可用 `money(分) rating day ordersDone ordersLate regularsMet safety`。
- weather：`{id:'wx_<slug>', name:L, speedMul, batteryMul, staminaMul, slipChance, orderBoost, rain:bool, weight}`（5：晴/小雨/暴雨/热浪/台风预警）。

### 4.10 balance `data/world/balance.json`
所有数值（费率、衰减、概率、时间）只能从此读，**引擎/UI 不得硬编码数字**。当前基准：每日 14 单（午 7 + 晚 7，派单池 10–12/班）；配送毛收入均值 ¥11（¥5–22）；小费 15% × ¥1–5；电量 7%/单，一天约 1 次换电 ¥3；超时扣 50% 配送费；口碑起始 4.50，范围 4.00–5.00，好评 +0.02，差评 −0.10；赛季目标 ¥2500；午班 10:30–13:30、晚班 16:30–19:30，两班间自动跳过；夜宵不做。

**首日保护**：首日不扣超时款，时限 ×1.3；首单在开班 ≤90 秒内可接；首个事件 ≤180 秒内触发；首日总时长 ≤22 分钟；首日只开老街+翠湖苑；等餐期间必须有可做之事（催单/看手机/聊天），无反馈空闲 ≤30 秒。

### 4.11 map `data/map/<district>.json`
```jsonc
{ "district":"laojie", "tileSize":16, "width":8, "height":6, "modes":["ebike","bike","walk"],
  "legend":{".":"ground","#":"wall","=":"road","b":"building","s":"swapStation"}, "tiles":["########", ...],  // 视觉层，由脚本生成，不手绘
  "nodes":[{"id":"n_laojie_gate","x":1,"y":2,"kind":"junction|building|merchant|swapStation|parkSpot","ref":"bld_*|mch_*|swap_*","parkSpot":true}],
  "edges":[{"a":"..","b":"..","len":3,"modes":["ebike","bike","walk"],"oneway":false,"tags":["alley"]}] }
```
导航与视觉分离：引擎只用节点图；视觉瓦片通过 node id 对应。全局约 150–250 节点；`js/world/map.js createWorld(maps).route(from,to,mode)` 使用启动时预计算的全对最短路（Floyd–Warshall，按模式分图）。移动 = 沿边插值动画，引擎只算耗时。可达性不变量：任意节点→任意商家/楼门，至少一种模式可达，**且返程也可达**；任何时候允许"强制步行回车"（时间惩罚），杜绝停车换乘死锁。

### 4.12 palettes `data/map/palettes.json`
5 套 `dawn noon dusk night rainnight`，每套 `{name:L, key:[5 hex]（规划 4.2 主色）, colors:[24 hex]}`。24 色语义（由 `js/render/palette.js expandPalette` 生成）：`k*4+s`（k=主色0..4，s=0暗2/暗1/本色/亮1），`20 ink 21 paper 22 mid 23 accent`。切时段只换调色板。时段映射 `slotFor(minute, rain)`：<10:00 dawn，10:00–16:30 noon，16:30–18:30 dusk，之后 night；雨天 16:30 后 rainnight。

## 5. 稳定 ID 命名

全部 `^[a-z0-9]+(_[a-z0-9]+)*$`。片区：`laojie jinrong cuihu xincun daxue`。

| 实体 | 规则 | 例 |
|---|---|---|
| street | `st_<district>_NN` | `st_laojie_01` |
| building | `bld_<district>_NN` | `bld_cuihu_03` |
| merchant | `mch_<district>_NN` | `mch_xincun_02` |
| dish | `dish_<slug>` | `dish_double_skin_milk` |
| order template | `otpl_NN` | `otpl_12` |
| regular | `reg_<slug>` | `reg_uncle_zhang` |
| equipment | `eq_<slug>` | `eq_helmet` |
| ending | `end_<slug>` | `end_on_time` |
| weather | `wx_<slug>` | `wx_rain_heavy` |
| event | `evt_a_<slug>` / `evt_b_<slug>` | `evt_b_route_sudden_rain` |
| map node | `n_<district>_<slug>` | |
| swap station ref | `swap_<district>_NN` | |
| 运行时订单/事件实例/评价 | `o_N` / `ei_N` / `rv_N`（引擎生成） | |
| i18n UI 键 | `area.name` 点分小写 | `hud.money` |
| 精灵 | `spr_<slug>`；插画 `ill_<slug>` | |

## 6. 像素与文字规范

- 调色板见 4.12。精灵像素字符：`.` 透明，`0-9a-n` = 索引 0..23。精灵**只能引用索引**，禁止自带颜色；校验：渲染输出 unique 色 ≤ 当前调色板 24 色，无 alpha ∈ (0,255)。
- 精灵定义（`js/render/sprites.js`）：
  `registerSprite({id,w,h,frames:string[][]})` 或 `{id,w,h,frames:number,draw(g,frame,pal)}`；
  `drawSprite(ctx, spriteId, x, y, frame, {flipX?, palette:string[]})`（x,y 整数）。
  生成器应输出**纯数组**（不依赖 canvas）以便 Node 回归；仅最后一步 blit 在浏览器。外观只由 `hash(id)` 派生种子，启动时一次性烘焙，不逐帧生成。
- 每个生成器配一张"精灵总览图"脚本（`tools/` 下由 render 追加 `contact-sheet`），**验收看图**，不看算法。
- 动画 8fps；待机 2 帧、行走 4 帧（四向）；角色部件拼装 + 换色。
- 地面层预烘焙大 canvas，只重画动态对象；剖面按楼层切块缓存。
- **文字**：全部游戏内文字走 `js/render/font.js`（12px 点阵：汉字 12x12，ASCII 6x12，行高 14，约 40 汉字列×19 行）。字库为程序内置位图图集，覆盖常用字（render 可引入 OFL 许可像素字体并转图集，许可写入 `LICENSES.md`），缺字回退关闭抗锯齿的 `fillText` 并记录在 `stats().missing`（目标：缺字 0）。
- UI **画在同一 480x270 canvas 上**（不用 DOM 文字，避免抗锯齿）；指针输入由 `main.js` 换算成逻辑整数坐标传入 `ui.pointer(x,y,kind)`。
- i18n：`t(key,params)`（`{name}` 插值）、`tr({zh,en})`；`i18n/zh.json` 与 `en.json` 键集必须一致（校验器检查）。代码里不得出现可见中文/英文字面量。

## 7. 模块边界（g）

- **UI、渲染、音频只通过第 2 节 API 与引擎交互**：读 `getState()`/`on()`，写只用 `dispatch()`。禁止 import `js/engine/*` 内部文件（除 `index.js` 与 `save.js` 的 `SAVE_KEY`）。
- 引擎不 import `js/render|ui|audio|i18n`。引擎可 import `js/world/map.js`（纯函数）用于路径耗时。
- 渲染不 dispatch。UI 不读 `Math.random`/不决定任何游戏结果。
- 音频订阅引擎事件，AudioContext 仅在首次用户手势后启动，默认低音量，有静音开关。
- 引擎提供 `js/engine/bots.js` 的 `POLICIES.{novice,normal,expert}(state,data,rnd)→action|null` 供 `tools/sim.mjs`。
- UI 路在引擎未完成时可用测试桩（固定返回假状态的 `createGame`，放 `tests/ui/`）并行开发。

## 8. 模拟验收阈值（`node tools/sim.mjs --bot <b> --runs N`）

| 项 | 通过标准 |
|---|---|
| 确定性 | 同 seed + 同 action 序列 → 同状态哈希（两次对比） |
| 随机 500 单 | 无卡死（每次 tick 循环有上限），无 NaN/负数/undefined（时间/电量/金钱/口碑），事件频率 3–4 单 1 次 |
| 普通 bot 100 局 | 14 天净收入中位数 ∈ [¥2350, ¥2650]，P10–P90 落在 ¥2100–2900，达成率 55–65% |
| 新手 bot | 净收入 ¥1900–2300，达成率 <15% |
| 熟手 bot | 净收入 ¥2800–3400，达成率 >95% |
| 结局 | 8 种结局每种至少 1 局能触发；无死局（无法完成的订单自动取消） |
| 首日（新手 bot ×200） | 100% 到结算无卡死；平均 15–22 分钟；首日净收入 ≥ ¥100；"放弃风险信号"（无事件间隔>5 分钟、连续 3 单超时、空闲>30 秒）合计 <10% |
| 可达性 | 全部节点对（每模式图 + 回程）可达；25 楼 × 30 商家；每栋楼每个房号可达 |
| 存档 | 任意 tick 保存→读取→继续，状态哈希与不中断一致；旧档迁移后无 undefined |
| 重复度 | 同卡赛季 ≤2 次；连续 3 单同类别比例 ≈ 0 |

## 9. Git 规则（h）

- 每个工人只改自己归属路径。提交前 `git pull --rebase`；小步提交，直接推 `main`。`main` 随时可 `node tools/run-tests.mjs` 通过。
- 提交信息前缀模块：`engine: ...` `world: ...` `render: ...` `ui: ...` `data: ...` `events-a: ...` `events-b: ...` `tools: ...`。
- 改契约（含 expr 变量、effects/stat 白名单、schema、action、事件名）：**先在本文件末尾 CHANGELOG 追加一条**（日期/谁/改了什么/影响谁），architect 合并后生效；校验器同步更新。
- 数据文件冲突：不同 owner 不会同改一个文件，如发生说明归属错了，找 architect。

## 10. 各模块完成定义（DoD）与自测命令（i）

通用：`node tools/run-tests.mjs` 全绿；`node tools/validate-data.mjs` 无 error；静态服务器下页面无控制台报错；文档/契约同步。

| 模块 | DoD | 自测 |
|---|---|---|
| engine | 全部 action/事件按第 2 节实现；订单 7 步闭环；事件系统（条件/权重/冷却/冻结）；结算/申诉/装备/结局；存档迁移；bots 三档；无禁用符号 | `node tools/run-tests.mjs`；`node tools/sim.mjs --bot normal --runs 100` 达第 8 节 |
| world+render | 5 片区 25 栋地图可达（图连通性测试）；剖面 ≤7 层窗口；全部精灵/总览图；点阵字；5 时段调色；性能：启动烘焙 <3 秒 | `node tests/world/*.test.mjs` 经 run-tests；总览图脚本；浏览器截图（随机端口无头 Chrome，`--no-sandbox --disable-gpu`） |
| ui+audio+i18n | 标题/HUD/订单卡/手机/事件框/日结商店/结局/语言切换/存读档；音频 8 SFX + 3 BGM；zh/en 键一致；无遮挡溢出 | run-tests；浏览器手测一整天；静音开关 |
| world-data | 5/12/25/30/60/20/12/14/5/8 条目达标；balance 全；每片区路线可达 | `node tools/validate-data.mjs --strict` |
| events-A / events-B | 各自 65 / 55 张达标；tone 40/30/30；覆盖 5 片区；调性与禁语；zh/en 齐；常客卡与 regular 对应 | `node tools/validate-data.mjs --strict` |
| tools/QA | sim 完成并通过第 8 节；校验器随契约更新；contact-sheet；浏览器像素规范检查 | `node tools/run-tests.mjs` |

运行：`python3 -m http.server 8080 --bind 127.0.0.1` 后访问 `http://127.0.0.1:8080/`（ES modules 不能 `file://`）。

## CHANGELOG

- 2026-12-31 architect: v1.0 初版。采用评审报告建议：金额整数分、口碑×100、时间游戏分(4s)、固定步长100ms、分流 RNG、effects 用 `{k,d}`、`when` 用字符串表达式（选定）、事件分工 A=65/B=55、balance.json、节点图+预计算最短路、点阵字库、UI 画在 canvas。
- 2026-12-31 world-data: (1) 术语表放 `data/world/glossary.json`（`{zh,en,note}` 数组，不入数据包、不入校验）。(2) 以下为 data/world 的**附加字段**（校验器不检查，引擎/渲染可选读取）：building `accessName:L trouble:L section:'sec_*'`（剖面模板引用：sec_qilou_walkup sec_resi_walkup sec_tower_office sec_tower_resi sec_handshake sec_campus_dorm sec_market_stalls）；merchant `persona:{prepMul,rushChance,temper} face:{skin,hair,gear,mood} boss:L`；dish `merchant spillRisk:0..1 fragile:bool`；order_template `address:{preferFloor:'low|high|any',includeDupeDoor:bool}`；regular `bio:[{stage:'intro|after_ch1|after_ch2|finale',text:L}] spawnOrder:'otpl_*' plannedCards:[ch1,ch2事件id]`；equipment `unlockDay starter`；balance `fee.distanceCentsPerMin fee.farTravelMin merchant regulars spill orders.spawnSpreadMin _estimate`。(3) 起始装备=`starter:true`（eq_ebike_rental, eq_box_basic，价格 0），state 初始 `rider.equipment` 目前是 `[]`，请 engine 用 starter 填充；`eq_ebike_swap` 不再是初始装备（CONTRACT 3 节样例过时）。(4) `bots.js EQ_PRIORITY` 里的 `eq_rain_gear eq_box eq_box_2 eq_phone_mount eq_power_bank eq_lock` 不存在，应改为 eq_ebike_swap eq_helmet eq_raincoat eq_box_insulated eq_navmount eq_powerbank eq_rainboots。(5) `tests/data/validate.test.mjs` 的「--strict 报缺数」测试在数据齐全后必然失败，请 QA 改成对缺数样本断言。影响：engine/tools/QA。
- 2026-12-31 world+render: map files carry extra top-level fields `lots` `shops` `portals` `rules` (ignored by validator). Cross-district links are `portals` (gate nodes `n_<d>_gate_<other>`); `oneway` restricts ebike/bike only (walking is always bidirectional). `n_<d>_gate` exists for every district. `createWorld` adds `plan(from,to,vehicle)` (park-and-walk), `nodeInfo`, `nodeIds`, `walkBack`. Renderer adds `drawIllustration(id,x,y,slot)`. No change to existing contract semantics.
- 2026-12-31 engine: (1) `createGame` reads optional `data.maps` (parsed data/map/*.json) for routing via js/world/map.js; without it the engine falls back to building.mapPos distances. `loadAllNode()` returns maps separately: pass `{...bundle, maps}`. (2) New state fields (SAVE_VERSION=2, migration 1->2): `accMs merchants sched counters dayStats`, `rider.busy`, `rider.location.ref`, `eventLog.{nextAt,last,orderSeq,chain}`, `stats.ordersAccepted`. (3) Initial equipment = `equipment.json` entries with `starter:true`; carry cap = max box `capacity` (else `balance.orders.maxCarry`); `batteryMax` is additive percentage points. (4) Engine-only tunables live in `js/engine/tuning.js` DEFAULTS (speeds tiles/min, stair time, offer life...) and are overridable by any matching key in balance.json or `balance.engine`. (5) `balance.json` NOT modified: sim meets section 8 with it as is. (6) Open issue for architect/world-data: shift length 180 game min = 12 real min, so day 1 lasts ~24 real min (> 22 min rule); shorten `shifts` to <=165 game min each (needs re-sim). (7) `end_go_home` (money>=2900 && regularsMet<=5) is unreachable by every bot: 12 regulars sit in 12 of 25 drop buildings so >=6 are always met; suggest `regularsMet <= 8`.
