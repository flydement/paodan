# 《跑单》文案语气与安全评审（R2，只报告，不改文件）
must-fix: 18

- 评审人视角：不是作者，是 8 位试读者（骑手、程序员、保安、学生、宝妈、老人、商家、外语母语者）。
- 依据：规划 1.4 / 1.5 / 2.3 / 3.7 / 3.8 / 9（温和喜剧、不取笑顾客也不取笑骑手、不卖惨、不奖励违章）。
- 范围：`data/events/*.json` 120 张（`delivery` 35 / `merchant` 20 / `notes` 15 / `route` 30 / `system_a` 10 / `system_b` 10，全部读完）、`data/world/*.json` 全部、`i18n/zh.json`、`i18n/en.json`（键集一致，无缺键）。
- 严重度：**必改** = 违反规划原则、安全、事实或前后矛盾、会让玩家读不懂的 bug；**建议** = 可读性、笑点、一致性。
- 约定：「改后」给 zh / en 两版；只写要改的字段。

## 0. 总体评价

整体合格：语气温和，没有一张卡把顾客或骑手写成对立面，没有恐怖或悲惨叙事；违章三连（闯红灯、逆行、步行街骑车、头盔）都被罚且有明确文案，**没有奖励违章**。所有事件正文、结果、小传都在 40 字内（最长 39 字），没有超 60 字的正文（第 10 项通过）。

主要问题有四类：
1. **骑车打伞、骑车戴耳机、台风暴雨加倍打赏**：这三处在字面上奖励或美化了危险行为，与 1.5「不鼓励违章」冲突（必改）。
2. **常客小传与事件卡矛盾**：小米的地址、小林的备注、王老师的性别、陈姐「半夜」、阿强重名商家、阿豪英文名（必改）。
3. **选项显然更优**：约 12 张卡有一个选项在所有维度上都不比别的差，玩家会直接点最优（建议）。
4. **重复的梗**：「孩子睡了」类 4 张、洗澡 2 张、「还有三天 + 黑眼圈」2 张、几乎每张卡结尾 NPC 递糖/水/饼干（20 张）、「像 X」比喻（32 张）（建议）。

英文的主要毛病：英美词汇混用（lift / elevator、flat / estate / compound、cilantro / popsicle）、UI 缩写生硬（Rep / Sta / Bat / Snd on）、`Urge` 不是自然说法、一个翻译 bug（`Riding: Walk`）。

---

## 1. 必改（18 条）

### M01 骑车撑伞（桂姨的伞）
- 文件 / id：`data/events/merchant.json` · `evt_a_reg_gui_2`，选项 `take`；同故事见 `data/world/regulars.json` · `reg_auntie_gui` · bio[2]
- 原文：text「桂姨把伞塞给你」；`take`「收下，路上小心用」→「伞骨有点旧，却很稳。」en「Take it, use it carefully」/「The ribs are old but steady.」
- 类型：3 美化危险骑行（电动车撑伞）。严重度：必改
- 改后：把「伞」换成「旧雨披」，故事不变。
  - zh text：天阴得厉害，桂姨把一件旧雨披塞给你，自己去收门口的小板凳：“糖水怕潮，人更怕冷。”
  - zh `take`：收下，穿好再走 → 雨披有点旧，却很挡风。
  - en text：Heavy clouds. Auntie Gui hands you an old poncho and goes to haul in the stools. "Sweet soup hates damp. People hate cold more."
  - en `take`：Take it and put it on → The poncho is old, but it blocks the wind.
  - bio[2] zh：下雨那天她把一件旧雨披塞给你，自己淋着去收门口的小板凳。 / en：On a rainy day she hands you an old poncho and goes out to carry in the stools.

### M02 骑车撑伞（陌生人的雨伞）
- 文件 / id：`data/events/route.json` · `evt_b_route_umbrella_stranger`，选项 `take`
- 原文：「借用到下个路口」→「你把伞放回她门口，留了张便条。」en「Borrow it to the corner」
- 类型：3 美化危险骑行；同时有逻辑错：借到下个路口，却又把伞放回「她门口」。严重度：必改
- 改后：改成让你进屋檐躲雨。
  - zh text：屋檐下的大姐见你淋雨，招手：“进来躲一会儿。”
  - zh `thanks`：道谢，不进去了 → 她笑了：“那你快点送吧。”
  - zh `take`：进去躲两分钟 → 雨小了，你点头道谢再出发。
  - en text：A woman under an eave sees you in the rain and waves you over: "Come in out of the rain."
  - en `thanks`：Thank her, but keep going → She smiles: "Then hurry along."
  - en `take`：Step in for two minutes → The rain eases. You nod your thanks and head off.
  - 数值：`take` 保持 `timeMin-1, stamina+3`。

### M03 蓝牙耳机「一边骑一边接电话」
- 文件 / id：`data/world/equipment.json` · `eq_earbuds`
- 原文：name「蓝牙耳机」desc「一边骑一边接电话，语气更和气。」en「Take calls on the go and sound friendlier.」
- 类型：3 美化危险骑行（骑行戴耳机、骑行接电话）。严重度：必改
- 改后：
  - zh name「单耳蓝牙耳机」desc「停车时接电话更方便，骑行时请留意周围的声音。」
  - en name「One-Ear Earpiece」desc「Easier calls when you're parked. Keep your ears open while riding.」

### M04 台风预警：冒险选项奖励更高
- 文件 / id：`data/events/system_b.json` · `evt_b_sys_typhoon_alert`
- 原文：`short`（只接近的单：`timeMin-2, rating+1`）vs `brave`（照常跑：`stamina-8, tip+200`）
- 类型：3 / 9 台风里顶风出车得 ¥2 小费，比保守选项奖励高很多，等于奖励冒险。严重度：必改
- 改后（数值）：`brave` 去掉 tip，换成 `stamina-8, timeMin-1`；`short` 改 `timeMin-2, rating+2, tip+100`。
  - zh `brave` result：风很大，你一路压着速度，到家时腿还在抖。
  - en `brave` result：The wind is fierce. You crawl along carefully, and your legs still shake at home.
  - zh `short` result：今天少跑一点，顾客说“路上小心”。
  - en `short` result：A shorter day. A customer says "stay safe out there."

### M05 暴雨预警：冒险选项奖励更高
- 文件 / id：`data/events/system_b.json` · `evt_b_sys_storm_alert`，选项 `go`
- 原文：「穿好雨衣出发」`stamina-6, tip+100` →「雨中的订单，顾客多给了一点小费。」
- 类型：3 同 M04：暴雨预警下出发有额外小费，谨慎选项只有 `rating+1`。严重度：必改
- 改后（数值）：`go` 改 `stamina-6`（无小费）；`slow` 改 `timeMin-2, rating+1, tip+50`。
  - zh `go` result：你把保温箱捂得严严实实，一路走得很慢。 / en：You keep the box sealed tight and take it slow all the way.
  - zh `slow` result：走得慢但安全，顾客说：“不急，路滑。” / en：Slower, but safe. The customer says: "No rush. The road's slick."

### M06 借自己用过的筷子
- 文件 / id：`data/events/merchant.json` · `evt_a_forgot_chopsticks`，选项 `offer_mine`
- 原文：「把自己的筷子借给他」`rating+5, flag=lent_chopsticks` →「你用纸巾包好递过去，顾客感动。」
- 类型：5 常识（把自己用过的筷子给顾客，卫生问题）；9 该选项无成本且 `rating+5`，压过 `buy`（`money-100, rating+4`）。严重度：必改
- 改后：改成备用的新筷子，数值降到 +3。
  - zh label：把备用的一次性筷子给他 → 你从保温箱角落摸出一双没拆封的，顾客笑了。
  - en label：Hand over your spare, unopened pair → You dig a sealed pair out of the corner of your box. The customer smiles.
  - 数值：`rating+3`。

### M07 骑手性别称呼（玩家可选男女）
- 规划 2.2 写「可选男女」，`i18n` 有 `gender.f/m`，但下列文案把骑手固定叫「小哥 / 哥哥 / 小伙子」。
- 位置与改法（类型：1 / 8 性别预设；严重度：必改）：
  - `delivery.json` · `evt_a_video_call`：「谢谢小哥！」→「谢谢骑手！」；en「Thanks, delivery buddy!」→「Thanks, rider!」
  - `delivery.json` · `evt_a_dorm_aunt`：「小伙子不容易，喝口水。」→「这活儿不容易，喝口水。」；en「Not easy, this job」→「It's hard work. Have some water.」（同时去掉轻微同情口吻）
  - `delivery.json` · `evt_a_elder_phone`：「小伙子，你帮我点一下？」→「师傅，你帮我点一下？」；en「Young one, could you tap it for me?」→「Could you tap it for me, dear?」；text 里的 en「he/his」改 they。
  - `merchant.json` · `evt_a_owner_kid`：「哥哥，你的头盔好帅」→「你的头盔好帅，能摸一下吗？」（en 已中性，保持）
  - `route.json` · `evt_b_reg_wang_1`：见 M18（诗里的「小哥」一并去掉）
  - `route.json` · `evt_b_reg_wang_2`：「有进步的小伙子」→「有进步的读者」；en 已是 "A promising reader"（现在中英对不上，改完对齐）。
  - `regulars.json` · `reg_auntie_gui` bio[3]：黑板「骑手小哥，免费一碗」→「骑手专座，免费一碗」；en「Rider's bowl, on the house」可保留。

### M08 王老师性别前后矛盾
- 文件 / id：`data/world/regulars.json` · `reg_teacher_wang` bio[0] vs `route.json` · `evt_b_reg_wang_1/2`
- 原文：bio[0]「他的备注是一首四句小诗」en「his note」；事件卡「她回：“押韵！”」「她开门说」「她笑了」en「She」
- 类型：8 小传矛盾。严重度：必改
- 改后：统一为「她」（事件卡已有三处「她」）。bio[0] zh「她的备注是一首四句小诗」；en「her note is a short poem」；bio[3]「他把那首诗抄在一张红纸上」→「她把…」；en「he copies」→「she copies」；bio[1]「他的备注」→「她的备注」。

### M09 王老师小传里的平仄错误
- 文件 / id：`regulars.json` · `reg_teacher_wang` bio[1]
- 原文：「收到二字，四声皆平，甚好。」en「'Got it' has a gentle tone. Very good.」
- 类型：5 事实错误。「收」是阴平，「到」是去声，不是「四声皆平」，语文老师不会这么写。en 也没有对应「平仄」的意思。严重度：必改
- 改后：
  - zh：“收到”二字，一平一仄，干脆，甚好。
  - en："Got it" is two beats, one level, one falling. Crisp. Very good.

### M10 小米的地址前后矛盾
- 文件 / id：`regulars.json` · `reg_tenant_mi` bio[0] vs `notes.json` · `evt_b_reg_mi_1`
- 原文：bio[0]「写的是“新民楼 301”，其实是“新民楼 401”」；事件卡「写“新村4栋”，实际是“新村A栋”」。建筑表里 `bld_xincun_04` 是「新民楼」。
- 类型：8 矛盾。「4 和 A」的笑点也没解释为什么会错。严重度：必改
- 改后：事件卡跟小传走（新民楼 301 / 401）。
  - zh text：小米写“新民楼 301”，其实是“401”。你在三楼敲了一圈门，像在玩拼图。
  - zh `note` label：记下“401”再送 → 你把这个小习惯记在了心里。
  - en text：Mi wrote Xinmin House 301, but it's 401. You knock on every door on the third floor, like solving a puzzle.
  - en `note` label：Note "401" and go

### M11 小林的备注前后矛盾
- 文件 / id：`regulars.json` · `reg_coder_lin` bio[0] vs `desc` + `notes.json` · `evt_b_reg_lin_1/2`
- 原文：bio[0]「外卖单上永远只写“放前台”」；desc 和事件卡里备注是「别敲门，在开会」，咖啡放「门口」，「门后」传来谢谢。
- 类型：8 矛盾。严重度：必改
- 改后：
  - zh bio[0]：小林在 15 楼，外卖单上永远写“别敲门，在开会”。你第一次见他，他戴着耳机，对你比了个大拇指，没说话。
  - en bio[0]：Lin works on the 15th floor, and his orders always say "don't knock, I'm in a meeting." The first time you meet, he wears headphones and just gives you a thumbs-up.

### M12 陈姐「半夜」取单
- 文件 / id：`regulars.json` · `reg_mama_chen` bio[2]
- 原文：「她半夜出来取单，身上套着娃的小外套。」en「She comes out to get the order wearing her toddler's tiny jacket.」
- 类型：8 / 5 与排班冲突（午班 10:30–13:30、晚班 16:30–19:30，夜宵不做）；再加「叮嘱不要告诉别人 + 给自己买蛋糕过生日」，读起来有点孤单，偏卖惨。严重度：必改
- 改后：
  - zh：她傍晚出来取单，身上套着娃的小外套。她说今天是自己的生日，蛋糕是给自己买的，笑着让你保密。
  - en：She comes out for the order in the early evening, wearing her little one's jacket. It's her birthday, and the cake is for herself. She grins and asks you to keep it quiet.
  - 同一人物 en 的「baby / toddler」混用：desc en 改「even with a little one … "leave it at the door, the little one's asleep."」；bio[0] en「baby asleep」→「little one asleep」（zh 都是「孩子」，且后面孩子还做了饼干）。

### M13 阿豪英文名
- 文件 / id：`regulars.json` · `reg_vendor_hao`（name、bios）；`route.json` · `evt_b_reg_hao_1/2`
- 原文：「Aohao」。同类名字是 Aqiang、Acai、Aying、Afu（阿 + 拼音）。
- 类型：7 英文名错误（阿豪应是 Ahao）。严重度：必改
- 改后：全部「Aohao」→「Ahao」（name「Ahao the Stall Owner」；`evt_b_reg_hao_1` title「Ahao Shouts Your Name」）。

### M14 商家「阿强猪脚饭」与常客阿强重名
- 文件 / id：`data/world/merchants.json` · `mch_xincun_01`
- 原文：name「阿强猪脚饭 | Aqiang's Pork Knuckle Rice」boss「阿强大锅卤好，一勺下去就装盒」
- 类型：8 / 5 常客「猪脚饭阿强」是工地工人、顾客；商家老板也叫阿强，玩家会以为他在给自己做饭，小传（「请了一天假，想吃别的」）就说不通。严重度：必改
- 改后：商家改名。
  - zh name：阿旺猪脚饭；boss：阿旺大锅卤好，一勺下去就装盒。
  - en name：Awang's Pork Knuckle Rice；boss：Awang's big pot is braised ahead, so it's scoop and box.

### M15 「狗比你饿」指代错
- 文件 / id：`delivery.json` · `evt_a_dog_snatch`，选项 `apologize`
- 原文：「你自掏腰包补单，顾客说：“狗比你饿。”」en「"The dog was hungrier," says the customer.」
- 类型：6 / 7 中文指代说不通（顾客在说骑手比狗不饿？），中英意思也对不上。严重度：必改
- 改后：
  - zh：你自掏腰包补单，顾客笑着说：“没事，狗今天加餐了。”
  - en：You cover a replacement. The customer laughs: "It's fine. The dog got a bonus meal."

### M16 英文界面 `Riding: Walk`
- 文件 / id：`i18n/en.json` · `sheet.travelling`
- 原文：「Riding: {mode}」，`mode` 取 `veh.walk`「Walk」时变成「Riding: Walk」。
- 类型：7 英文错误。严重度：必改
- 改后：en「On the way: {mode}」；zh 保持「正在{mode}赶路」。另外 `route.walk`「Foot」与 `veh.walk`「Walk」统一成「Walk」。

### M17 「谢谢你轻轻的。」
- 文件 / id：`delivery.json` · `evt_a_reg_chen_1`；`regulars.json` · `reg_mama_chen` bio[1]
- 原文：「陈姐门口多了张小纸条：“谢谢你轻轻的。”」
- 类型：6 中文不通（「的」后缺成分，读不完整）。出现两处。严重度：必改
- 改后：zh「谢谢你，放得轻轻的。」（事件卡和小传都改）；en 保持「Thanks for being quiet.」

### M18 王老师的诗读不通
- 文件 / id：`route.json` · `evt_b_reg_wang_1`
- 原文：「春风不识路，劳烦小哥来。饭热人也暖，慢些莫摔台。」en「Spring wind lost the road, rider kind comes along. Warm meal, warm heart, mind your step.」
- 类型：6 / 7 「摔台」不成词；en 语法错乱（rider kind comes along）。「小哥」另见 M07。严重度：必改
- 改后：
  - zh：备注：“春风不识路，有劳骑手来。饭热人也暖，慢步上楼台。”你读了三遍。
  - en：The note is a poem: "Spring wind has lost its way; kind rider, please come. Warm meal, warm heart, take the stairs slow." You read it three times.
  - 另：`reply` 的结果「她回：“押韵！”」跟「回一句收到」接不上，建议改成「她回：“收到，也押了韵。”」/ She replies: "Got it, and it rhymed too."（建议级）

---

## 2. 建议（按类型）

### S1 选项显然最优或被压制（第 9 项）
这些卡有一个选项在所有维度不输别的选项，玩家会直接选。建议给每个「最优项」加一个小代价，或给次优项一个小好处。

| 文件 | id | 问题 | 建议 |
|---|---|---|---|
| delivery | `evt_a_barefoot_open` | `kick` 比 `warn`、`ignore` 全面好（`rating+5, tip+200`，无代价）；也把顾客默认成「他」 | `kick` 改 `rating+3, tip+100`，加 `timeMin-1`；zh「帮他把…」→「帮对方把拖鞋踢过去」 |
| delivery | `evt_a_door_number_dupe` | `guess` 比 `call` 差很多，没人会选 | `guess` 加一点好处：`tip+50`（「大爷塞给你一把花生」） |
| delivery | `evt_a_no_signal` | `text`（`timeMin-1, rating+1`）压过 `step_out`（`timeMin-2, stamina-3`） | `text` 去掉 `rating+1`，或 `step_out` 加 `rating+1` |
| delivery | `evt_a_reception_block` | `ask_help`（`timeMin-1, rating+2`）压过 `wait`（`timeMin-3, rating+1`） | `wait` 加 `stamina+2`（坐下歇脚） |
| delivery | `evt_a_card_lift` | `follow`（`timeMin-2, rating+2`）压过 `call`（`timeMin-3, rating+1`） | `follow` 改 `timeMin-2, rating+1`，`call` 改 `rating+2` |
| delivery | `evt_a_reg_zhou_2` | `wait` 四项都好（`rating+4, stamina+4`，只有 `timeMin-3`） | `stairs` 加 `rating+3`（准时到的成就感） |
| merchant | `evt_a_rush_queue` | `help`（`rating+2, timeMin-2`）压过 `wait`（`timeMin-3, rating+1`） | `wait` 加 `stamina+2` |
| merchant | `evt_a_order_lost` | `check` 无时间成本、`rating+3`，且没解决「单子找不着」 | 改成：先核对订单号确认是这单 `timeMin-1, rating+2` |
| merchant | `evt_a_double_ready` | `call`（`rating+3, timeMin-1`）压过其他两项 | `call` 改 `rating+2, timeMin-2` |
| route | `evt_b_reg_wu_2` | `wu` 全面好（`rating+1`，无体力损耗），`map` 全面差 | 给 `map` 加一点好处：`rating+1`，result「…老吴只笑不说话，递来一块冰糕」 |
| route | `evt_b_route_bike_scan_fail` | `again`（`timeMin-1`）压过 `next`（`timeMin-1, stamina-1`） | `next` 去掉 `stamina-1`，或 `again` 加 `timeMin-2` |
| system_a | `evt_a_system_bad_review_unfair` | `reply`（`rating+1`，评价还被删）压过 `appeal`、`accept` | `reply` 的结果改成「顾客没回复」，`rating+0`；删评价放到申诉成功里 |
| system_b | `evt_b_sys_swap_queue` | `chat` = `wait` + `rating+1` + 一条信息，`wait` 没有存在的理由 | `wait` 加 `stamina+3`（坐着歇一会儿） |

### S2 英文生硬、中英对不上（第 7 项）

| 文件 / id | 现状 | 改法 |
|---|---|---|
| `delivery` · `evt_a_stairs_six` | en「You made it, bless you.」（bless you 是打喷嚏后说的） | 「You made it. Thank you!」；en `rest` 里的 "The elder" → "An older neighbor" |
| 全局 | en 用 "elder"（stairs_six、door_number_dupe、elder_phone、reg_he）当名词，读着像奇幻文 | 统一为 "an older man / woman" 或 "the older resident"；zh「老人/大爷」不动 |
| `delivery` · `evt_a_in_shower` | zh「裹着浴巾」/ en「in a robe」 | en「wrapped in a towel」 |
| `delivery` · `evt_a_reception_block` | zh「十分钟后」/ en「A few minutes later」 | en「Ten minutes later」 |
| `delivery` · `evt_a_reg_chen_2` | zh `eat`「拍照回复」/ en「send a thumbs up」 | en「Eat one, snap a photo to reply」 |
| `notes` · `evt_b_note_quiet_doorstep` | zh「谢谢，辛苦」/ en「Thanks, you are the best.」 | en「"Thanks for your work."」 |
| `notes` · `evt_b_note_birthday` | en「"Received. Best gift today."」（Received 太像公文） | en「"Got it. Best gift today."」 |
| `merchant` · `evt_a_chef_shout` | en 用 "courier"，别处用 "rider" | 「the rider's!」 |
| `route` · `evt_b_route_peer_water` | zh「看你跑得急」/ en「You look like you need it.」 | en「You look like you're in a rush. Have a sip.」 |
| `route` · `evt_b_reg_hao_2` | en 漏译「你的餐就在摊后」 | 补「Your order is behind the stall.」 |
| `notes` · `evt_b_reg_yu_1` | 引号结构乱：「备注写了三遍“谢谢”…：“再加一杯…”」，en 丢了「谢谢」 | zh「小雨凑单，备注写：“再加一杯，给隔壁寝室。”后面跟了三个“谢谢”，一个比一个小。」en「Xiaoyu's note: "One more cup, for the next dorm." Three "thanks" follow, each smaller.」 |
| `notes` · `evt_b_note_no_cilantro` | zh「只见一片绿叶」，结果「你一片片夹走」单复数对不上 | zh result「你夹走那片叶子，顾客发来一个大拇指。」 |
| `world/order_templates` · `otpl_01` | zh「孩子睡了」/ en「The baby is asleep.」 | en「The little one is asleep.」 |
| `world/order_templates` · `otpl_17` | zh「写在窗台上」/ en「painted」 | en「written」 |
| `world/order_templates` · `otpl_19` | zh「老人家，请送到门口」，不清楚是谁说的 | zh「家里有老人，请送到门口」；en「An older person lives here. Please bring it to the door.」 |
| `system_a` · `evt_a_system_safety_quiz` | en「sends a battery swap coupon」，但效果是 `tip+100` | en 改「sends a little reward」，或把 effect 改成换电券 |
| `route` · `evt_b_reg_wang_2` | zh「有进步的小伙子」/ en「A promising reader」 | 见 M07 |

**术语和方言不一致（建议建一张统一表）：**

| 概念 | 现状 | 建议 |
|---|---|---|
| 电梯 | "lift"（多数事件、`bld.info`）/ "elevator"（`bld_jinrong_01`、`districts.jinrong`） | 统一一种。数据里已有 cilantro、popsicle、Mom（美式），建议统一为 "elevator"；`bld.info` 改「Elevator」，事件里 "lift" 全改 |
| 小区 | "estate"、"compound"、"complex" | 统一为 "complex"（Housing complex） |
| 出租房 | "flat" / "Flats"（英式） | "apartment"（`otpl_14`、`bld_laojie_05`） |
| 骑手 | "rider"（多数）/ "courier"（chef_shout） | 统一 "rider" |
| 口碑 | glossary 写 "rating"；UI 写 "Rep"；`rev` 写 review | UI 统一 "Rating"（HUD 位置不够用 "Rep" 也可，但 glossary 同步改） |
| 宿管阿姨 | glossary "dorm aunt" / 事件 "Dorm Matron" / "auntie" | 统一 "dorm aunt"（或 "dorm attendant"） |
| 保安/门卫 | zh `deliver.guard`「门卫」、glossary「保安室」、事件「保安」 | zh 统一「保安室」；en 统一 "Guardroom" |
| 外卖柜 | glossary "parcel locker"，UI "Locker" | 统一 "Locker" |
| 保温箱 | `eq_box_insulated` zh「保温箱」en「Insulated Box」，`eq_box_basic` en「Basic Delivery Box」，glossary「delivery box」 | `eq_box_insulated` zh 改「加厚保温箱」；en 统一 "Delivery Box" 系列 |
| 催单 | UI "Urge" / glossary "nudge the kitchen" | 「Nudge」（`btn.urge`、`merchant.hint`、`tut.wait.food` 同改） |
| 报备 | UI "Report" | 「Report delay」（`btn.report`），避免被读成举报 |
| 商家 | `tut.go` 先说 "shop" 又说 "restaurant" | 统一 "shop" |
| 阿强/阿财… | Aqiang、Acai、Aying、Afu、Aohao | 统一 A + 拼音（Aohao 见 M13） |
| 英文称谓 | "Guard Zhang" / "Uncle Zhang" / "Zhang"；"Reception Zhou" / "Zhou" | 可保留，但 Zhang 与 Zhou 英文长得太像，建议把小周的英文名写成 "Reception Zhou" 且正文也不要省略；老陈烧腊（Old Chen）与陈姐（Mama Chen）同姓，建议烧腊店改「老郭烧腊」|

**UI 英文缩写生硬**（`i18n/en.json`）：
- `hud.money`「Cash」对应 zh「收入」→「Income」；`hud.battery`「Bat」、`hud.stamina`「Sta」→「Batt」「Energy」；`hud.snd.on`「Snd on」→「Sound on」。
- `btn.select`「Pick」与 `btn.pickup`「Pick up」易混 →「Select」。
- `sheet.goMerchant.hint` 说「Tap Go」，按钮叫「Nav」，教程里又叫「Go to shop」→ 统一用 "Go to shop"。
- `phone.tab.active`「Mine」→「Active」。`btn.retrieve`「Get bike」→「Get ride」。`err.INSUFFICIENT`「Not enough」→「Not enough cash or battery」。
- zh：`btn.leave`「先走」含糊 →「先去别处」；`err.BAD_PARAMS`「参数不对」是程序员话，→「操作有误」。

### S3 笑点不笑、重复的梗（第 4 项）
- **「孩子睡了 / 别敲门」重复**：`evt_b_note_dont_knock`、`evt_b_note_quiet_doorstep`、`evt_b_note_call_first`、`evt_a_reg_chen_1`、`otpl_01`，并且三张都用同一个惩罚（按门铃 / 敲门 → 婴儿哭 / 狗叫）。建议 `quiet_doorstep` 换主题（改成「放门口，别踩到花盆」），惩罚形式换成「邻居开门看了你一眼」。
- **「洗澡」重复**：`evt_a_in_shower` 和 `evt_b_note_no_answer` 的 `wait` 结果都是「在洗澡」。后者改「手机在充电，没听到」。
- **「还有三天 + 黑眼圈」重复**：`evt_a_exam_student` 与 `evt_b_reg_yu_2`。前者改成问「今天星期几」，后者保留。
- **「一个人过生日」重复**：`evt_b_note_birthday`（一个人吃饭）与陈姐 bio[2]（自己给自己买蛋糕）。陈姐小传已改（M12）；`note_birthday` 可保留，但「一个人吃饭」改成「同事都出差了」，减少孤单感。
- **每张卡结尾都有 NPC 递东西**：20 张以「糖 / 饼干 / 橘子 / 冰棍 / 纸巾 / 西瓜 / 温水」收尾；玩家第 5 次就会预期。建议至少 6 张改成别的暖法（一句话、一个手势、一个玩笑），例如 `evt_a_stairs_six`、`evt_b_route_alley_laundry`、`evt_b_route_kite_dog`、`evt_a_rain_awning`、`evt_b_reg_wu_1`。
- **「像 X」比喻**：32 张卡的正文或结果里用「像…」（蒸笼、包子、小山、小旗、企鹅、小海龟、螺旋桨……），格式太统一。建议保留 10 张最好的，其余直接描述。
- **偏弱的笑点**：`evt_a_chef_shout`（「三号桌的好——哦不对，骑手的好了」没有反差）、`evt_b_reg_wang_1` 的 `reply`（「押韵！」）、`evt_a_system_order_king`（「你怎么这么拼！」，见 S5）、`evt_b_reg_mi_1`（见 M10，「4 和 A」不好笑）。

### S4 取笑 / 冒犯风险（第 1 项，整体很克制，下列为边缘项）
- `evt_a_elder_phone`：「戳了半天也没点到」「高兴得像考了满分」把老人写得像孩子。→ zh「他找了半天，没找到“确认收货”」；result「他点对了，笑着说：“比上次快多了。”」；en "The older man scrolls around but can't find…"; "He taps it and beams: "Faster than last time!"
- `evt_a_reg_he_1` + 小传 bio[1]：老人用手帕包零钱，数很久。风险：（a）有点把老人写成可怜的穷人；（b）订单应该在线付款，为什么还数零钱？label「说已经付过了，不用找」也不通。→ 改成她把一枚硬币当「小费」用手帕包着：text「何婆婆把一枚旧硬币用手帕包好，非要塞给你当小费。」`wait` 保留，`app` 改「说心意收到了，硬币留着买菜」；bio[1] 同步改。
- `evt_a_ex_colleague`：同事「愣了一秒」「你这工作挺自由」，容易被读成瞧不起骑手。可保留，建议他说「真羡慕你不用坐办公室」，去掉「愣了一秒」。
- `evt_b_sys_app_duck`：「旁边的人都在偷笑」→「旁边的人都回头看你」，以免像围观取笑骑手。
- `evt_a_seal_broken`：「不知道是不是路上被谁碰了」暗示有人动餐。→「像是被袋子角蹭到了」；en "It looks like it caught on a bag corner."
- `evt_a_soup_spilled`：`wipe` 的结果「顾客没看出来」奖励遮掩。→「袋子擦干净了，你还是跟顾客说了一声」，`rating+1` 保持，加 `tip+0`。
- `evt_a_reg_zhou_1/2`、`evt_a_tea_tower`：小周是女性「前台」，很正面，没问题。顾客默认「他」较多（`sleepy_open`、`exam_student`、`dorm_basket`、`barefoot_open`），建议其中 2–3 张改成「她」或「对方」，保持性别均衡。
- `evt_a_cookie_gift`：顾客说「没毒」en "Not poisoned"，建议改「保证好吃」/ "Promise it's good."

### S5 卖惨、阴郁、鼓励硬拼（第 2、3 项）
- `evt_a_system_order_king`：`screenshot` 的反馈「你怎么这么拼！」美化硬拼。→「朋友回：“47 名，不错嘛！”」；en "A friend replies: "Top 50. Not bad!""
- `evt_a_system_rest_reminder`：`go`「再坚持一单」，`stamina-5` 且无其他后果，等于没有风险。→ `go` 加 `rating-1`（疲劳出错），result「你差点按错单，赶紧停了停」。
- `evt_b_route_glass_glare`：`laugh`「笑着眯眼冲过去」，「冲」不应出现在强光场景。→「笑着眯眼，慢慢过去」；en "Squint and grin your way through slowly".
- `evt_b_route_typhoon_gust`：text「你得把它抱稳」，骑行中不能抱箱子。→「你得停下来把它按稳」；`hold` 改「停下压稳箱子」；en "Pull over and steady it".
- `evt_a_cookie_gift`、`evt_a_reg_chen_2`（`keep`/`save`）、`reg_teacher_wang` bio[3]（「路上念着玩」）：吃东西、读诗都放在「路上」，容易读成骑行分心。→ 改成「歇脚时」。
- `evt_b_route_sudden_rain`：`push`（`timeMin+1`）冒雨硬冲得到时间，`wait` 反而 `timeMin-2`。→ `push` 去掉 `timeMin+1`，换 `stamina-5, rating-1`。
- `evt_b_route_alley_laundry`：zh「头发被毛巾扫了一下」，骑手戴着头盔 →「头盔被毛巾扫了一下」。
- 结局：
  - `end_change_career`「这个月让你想明白了一些事」读起来像放弃、有点丧。→「这个月你认识了不少人。你把头盔挂在墙上，带着这些熟人去试试别的。」en "This month, you met a lot of people. You hang the helmet on the wall and take them with you into something new."
  - `end_moonlight` 的「钱却花在了路上的各种小意外里」略沉，且「月亮」暗示夜里跑单（夜宵不做）。→「单子跑了不少，钱花在了各种小意外上。下个月，你有数了。」
  - `end_go_home` 的「订了回家的车票」属正常，保留；`end_safe_sound`「钱没攒够」建议加「但下个月还有机会」。
- `reg_he` bio[2]（「孙子在外地」）和 `evt_a_reg_he_2` 是温暖的，但「独居 + 孙子在外地 + 数零钱」三项叠加偏孤苦。除 S4 的零钱改动外，建议 `evt_a_reg_he_2` 保持不变，但把 bio[3] 的「萝卜干」换成「她托你带一包给门口的保安」，让她有自己的社交。
- 其他一些轻微的「阴郁」词：`evt_a_dorm_aunt`（同情，见 M07）、`evt_b_reg_yu_2` 末句「杯子，好像更重了」→「杯子里的奶茶，好像也加了油」；`evt_a_system_bad_review_late` 的 `review`（`rating-2`）：只是看评价就被扣 2 分，不合理 → `rating0`，把扣分放在差评本身。

### S6 事实和常识（第 5 项）
- **「夜」与排班冲突**：游戏只有午班和晚班（到 19:30），夜宵不做。涉及：`mch_daxue_05`「深夜关东煮」→「夜市关东煮 / Night Market Oden」；`bld_daxue_02`「望江夜市」和事件里的「夜市」可以保留，但建议在 `districts.json` 写明「傍晚开市」；`reg_vendor_hao` bio[2]「一个下雨的晚上」→「一个下雨的傍晚」；`otpl_20` 可保留。
- **南方城市细节**：整体风格对（糖水、肠粉、烧腊、凉茶、骑楼、握手楼、台风）。个别：「烤冷面」「煎饼果子」是北方小吃，放在南方大学城可以（学生爱吃），但商家名「串串香炸串」把两种东西合成一个（串串香是麻辣锅，炸串是油炸），建议改「炸串铺」；`dish_pork_cabbage_dumplings` 在南方小区里也常见，没问题。
- **蛋糕店的芝士挞、面包店的菠萝包、凉茶铺的冬瓜茶**：类型对得上。
- **商家重名**：`茶小满` 与 `小满家常菜`，`邻里水饺` 与 `邻里面包坊`。建议各改一个：「茶小满」→「茶百味」；「邻里面包坊」→「街角面包坊」（en 已是 Corner Bakery，对得上）。
- **`evt_a_door_number_dupe`**：zh「左楼、右楼」，`bld_xincun_02` 的 trouble 是「三层和五层有两个 305」（同楼不同层）。事件说「两间 302 在左右两栋」。建议统一成「两栋楼各有一间 302」或「同楼两层都有 305」，选一个，并把 trouble 对上。
- **`evt_a_system_order_king`**：「单王榜第 47 位」而 `end_order_king` 是「站点榜单第一行」；两个榜单口径不同没关系，但建议事件里写「站点榜」，结局里也写「站点榜」，让玩家知道是同一个榜。
- **`reg_uncle_zhang` bio[3]**：保安把「快递代收点钥匙」给骑手，现实中不会，且有安全含义。→「老张在登记本上给你留了一行：“以后晚了，放这儿，我替你收着。”」
- **`reg_front_zhou` bio[3]**：「访客通行证…以后你来，我不用登记了」：前台做法不规范，也容易被读成「骑手可以免登记」。→「以后你来，我先把登记表给你备好。」en "Next time, I'll have the sign-in sheet ready for you."

### S7 中文错别字与标点（第 6 项）
- **引号不统一**：事件与小传用「“ ”」，`merchants.json` 的 boss、`buildings.json` 的 trouble 用「「 」」（「就好」「今天顺不顺」「找哪家公司」「红灯笼后面」）。→ 统一「“ ”」。
- **数字与汉字间空格不统一**：「第 47 位」「22 楼」「B 梯」「15 楼」有空格；「3栋」「4栋」「A栋」「302」没有。建议全部不加空格，或全部加；`font` 是 12px 点阵字，加空格会占位，建议不加。
- **数字写法**：「二十二楼」（`evt_a_reg_zhou_2` 结果）与「22 楼」（同卡 text）混用，统一「22 楼」。
- **`reg_teacher_wang` bio[3]**：「车箱」→「保温箱」（本游戏里叫保温箱）。
- **`evt_a_reg_he_1`**：「两人数到第三遍才对上数」→「两人数到第三遍才对上」。
- **`evt_a_reg_chen_1` / `evt_b_reg_hao_1` / `evt_b_note_birthday`**：感叹号和省略号都用全角，没问题；`ui.loading` zh「加载中…」/ en「Loading...」符号不同，建议 en 用「Loading…」。

### S8 小传前后矛盾（第 8 项，除必改外）
- `reg_uncle_zhang`：bio[1]「几天后他不再让你登记」，但 `evt_a_reg_zhang_1`（「昨天是昨天」，又要登记）。如果该卡属于第 1 章，没问题；若可能在第 2 章后触发，会矛盾。建议给该卡 `when` 加章节限制，或把 text 改成「你昨天刚填过。他说：“昨天是昨天，今天是今天。”」并写成「他偶尔还是要登记」。
- `reg_granny_he`：desc「耳朵不太灵，要敲三下」与 `evt_a_grandma_slow`（「拖鞋声，很慢很慢」）不冲突，但 `evt_a_reg_he_1` 里「你敲了三下」，bio[0] 也写「敲了三下，等了一分钟，门开了」，一致。
- `reg_coder_lin`：bio[3]「咖啡…还是冰的，因为你说你赶时间」不通（冰咖啡为什么更快？）。→「还是冰的，因为他算好了你会一路骑过来，需要降温。」en "…iced, because he figured you'd be hot from the ride."
- `reg_front_zhou` bio[2]「聊了点没用的事」→「聊了点闲话」。
- `reg_mama_chen`：desc 里是「toddler」，事件「baby」，bio[3]「孩子做的饼干」（会做饼干的孩子起码 4 岁）。已在 M12 里统一英文；同时建议 zh 改成「孩子睡午觉了」，让年龄对得上。

---

## 3. 对 8 位读者的快速印象

| 读者 | 印象 | 主要触点 |
|---|---|---|
| 骑手 | 整体亲切，罚款和惩罚真实；撑伞、戴耳机、暴雨出车拿奖励会被笑「外行」 | M01–M05；S5 |
| 程序员 | 小林的卡好笑，「今晚不崩」「今天的 bug 比你送得慢」到位 | M11 |
| 保安 | 老张很好，「登记，登记」可爱；但「给骑手代收点钥匙」不现实 | S6 |
| 学生 | 小雨、复习周、宿管阿姨都对味；「还有三天」重复 | S3 |
| 宝妈 | 陈姐系列温暖；「半夜取单」「自己给自己过生日」读着心酸 | M12 |
| 老人 | 何婆婆、慢开门、过马路都写得有敬意；「像考了满分」「戳了半天」稍有居高临下 | S4 |
| 商家 | 老板们都不错；「某个商家叫阿强」与顾客阿强重名会糊涂 | M14；S6 |
| 外语母语者 | 大部分顺；`Riding: Walk`、`Urge`、`bless you`、lift / elevator 混用、Aohao 会出戏 | M13、M16；S2 |

## 4. 数量汇总

- 必改：18（M01–M18）。其中安全 / 违章类 5（M01–M05），卫生与逻辑 1（M06），性别与小传矛盾 6（M07、M08、M10、M11、M12、M14），事实或中文错 4（M09、M15、M17、M18），英文 bug / 名字 2（M13、M16）。
- 建议：约 70 条（S1 13 条、S2 约 30 条、S3 约 8 条、S4–S8 约 40 条）。
- 超 60 字的正文：0。中英键集：`i18n/zh.json` 与 `i18n/en.json` 完全一致。
- 未检查：没有跑游戏看实际排版和 12px 点阵字溢出；`when` 表达式与章节触发顺序只读了字面，没有在引擎里验证（S8 的 zhang_1 章节问题需要作者确认）。
