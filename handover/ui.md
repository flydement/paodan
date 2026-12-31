# handover: ui + audio + i18n

## 做了什么
- **画面**(全部画在 480x270 canvas,走 `render/font.js`):标题页(新游戏/继续/存档位/设置/中英切换/骑手性别)、HUD(班次时间条、电量、体力、口碑、金额、赛季目标、天气、交通、班次)、手机屏(新单/在手两页签,订单卡含商家/菜品/地址/备注/距离/时限色条/单价,接/跳,导航/电话,最多 3 单)、底部行动面板(去商家、商家等餐含小票+催单/报备/核单/取餐/先走、路线与交通选择、停车换乘、换电、行驶中、交付 5 种方式)、事件弹窗(插画位+选项+后果提示+结果页)、日结(结算/装备店/评价申诉/常客)、空闲页(开班/评价/存档)、结局页、设置(语言/字号/色弱/减弱动效/音量/静音/重放引导)。
- **第一天引导**:`js/ui/tutorial.js`,由 state 推导步骤(接单→去店→核单→取餐→路线→交付→完成),高亮对应按钮,可跳过。无状态,不会和引擎失步。
- **输入**:鼠标+触屏(pointer events,拖出取消)、键盘(方向键/Tab 选、Enter/Space 确认、1-3 选事件项/订单页签、A/S 接/跳、G 出发、U/C/E 催/核/取、D 按门铃、P 手机、L 语言、M 静音、Esc 菜单)、滚轮翻页。
- **存档**:`paodan.save.v1` 内放 3 个存档位;新游戏占第一个空位,日结/班末自动存到当前位。设置在 `paodan.settings.v1`。
- **音频**:`js/audio/synth.js`(纯合成)+`audio.js`。9 个音效(bell ding horn dog rain cash click ebike market)+3 段 chiptune(peak/night/rest,按班次与 18:30 切换)。首次手势后才建 AudioContext;静音/音量可存。订阅引擎事件触发音效。
- **i18n**:`i18n/zh.json`/`en.json` 197 键,代码里无中文字面量(测试检查)。数据文案用 `tr({zh,en})`。
- **假引擎**:`js/ui/mock-engine.js`,按 CONTRACT 的 state/action/事件造的,`?mock=1&speed=40&days=2` 可点完一季。

## 接缝点(给集成者)
- UI 只用 `getState/dispatch/on`;`createUI(game,{data,palettes,maps,audio,factory})`,`factory.create/load` 由 main 提供(新游戏/读档时换引擎实例,`ui.game()` 取当前实例,main 每帧用它 tick)。
- **到店/到楼判定**:UI 用 `rider.location`(node→map 节点 `ref`;或 `{kind:'building',id}`)+ 最近一次 `rider:arrived{target}`。需要引擎:到店后 `rider.travel===null` 且 location 指向商家节点(或发 `rider:arrived` 且 target 为 `{kind:'merchant'|'building', id}`)。
- 订单时限条:`deadlineMin - clock.minute` 比 `order.totalMin`(UI 读,缺省按 35 分)。**建议引擎在订单上补 `totalMin`**(接单时的总时限),否则条形比例是估计值。
- 事件 `state.event={instanceId,cardId}`;UI 选后弹结果页并 `pause`(UI 持有暂停,关闭后恢复)。
- `ui.safeArea()` 返回被常驻 UI 占用后的可见世界区,渲染可据此居中镜头。
- 渲染:`renderer.render()` 返回调色板;UI 用 `pal[0..23]` 画底色/文字。事件插画目前是 UI 内置占位(`ui/illustration.js`),渲染出 `ill_*` 后替换该函数体即可。
- 设置变化会派发 `window` 事件 `paodan:settings`(detail=设置),渲染可据此响应"减弱动效"。

## 测试
- `tests/ui/i18n.test.mjs`(键一致/占位符一致/代码引用的键存在/无中文字面量)、`tests/ui/mock-flow.test.mjs`(假引擎 2 天跑通)—都在 `node tools/run-tests.mjs` 内。
- `node tests/ui/browser-smoke.mjs --shots`:无头 Chrome(随机端口、只杀自己的进程),桌面 1280x720 与手机横屏 844x390(触摸事件),用真实指针点完标题→设置→存档→一整季(含事件、日结、装备店、评价、常客、结局)→设置;检查引导步骤全覆盖、离线渲染 9 音效+3 配乐非静音、控制台零报错。截图在 `handover/ui-shots/`。加 `--real` 用真引擎(未验证,引擎仍在开发)。

## 已知缺口
- 语义色(绿/黄/红条)是 6 个固定 hex,不在 24 色调色板内(色弱模式换成蓝/橙/白);若像素检查把 UI 算入,需把它们加进 palettes.json。
- 手机 844x390 下渲染器整数缩放只有 1x,按钮实际 ≈16px 高,偏小。建议渲染放宽触屏小屏缩放策略(或把 `resize` 允许 CSS 缩放到整数倍之间)。
- "字号"设置:点阵字不能缩放,只对事件/结局长文本用整数 2x(放不下自动回退 1x)。
- "电话"按钮只记录"交付时优先打电话"的偏好并提示,没有对应引擎动作;交付仍按所选按钮发 `deliver`。
- 音效按事件卡 id 关键词(dog/rain/honk/jam/market)匹配;天气雨声循环由 `weather:changed` id 含 rain/storm/typhoon 触发。
- 未对真引擎端到端验证(引擎未完成);事件选项的 `when` 不在 UI 求值,不可选时靠引擎返回 NOT_ALLOWED 提示。
- 多个 worker 共用一个工作树,我只提交了自己归属的路径。
