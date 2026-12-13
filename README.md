# 余烬对决（ember-duel）

元素反应卡牌对战：火 / 水 / 雷 / 土四元素牌互相反应，**同回合内的出牌顺序**决定连锁倍率。双方 30 点生命，谁先把对手打到 0 谁赢。

> **一句话卖点**：四种元素接成连锁，一回合就能打穿对手的 30 点生命——出牌顺序，就是你的胜负手。

- **技术栈**：原生 ES Modules + DOM + Canvas 2D（零 npm、零构建、零 CDN）
- **版本**：v1.0.0（P3 发布）
- **线上**：<https://3shisan3.github.io/ember-duel/>
- **仓库**：<https://github.com/3shisan3/ember-duel>

![桌面对局：触发「助燃」反应，连锁 ×1.5](docs/promo/desktop-battle.png)

## 宣传素材

三张真实对局截图，PNG 原图（2× DPR），可直接用于发布，路径相对于仓库根目录：

| 文件 | 内容 |
| --- | --- |
| `docs/promo/desktop-battle.png` | 桌面 1440×900 激战：触发「助燃」，连锁 ×1.5，双方血量与手牌同屏 |
| `docs/promo/mobile-hand.png` | 390×844 竖屏手牌与行动力、连锁槽 |
| `docs/promo/result.png` | 结算页：9 回合、39 伤害、最佳连锁 ×2.0 |

截图由 `docs/capture-promo.py` 用 Playwright 实际打一局时抓取，不是合成图；重新生成：

```bash
python docs/capture-promo.py
```


## 玩法

1. 双方 30 点生命。每回合开始获得 3 点行动力并抽 1 张牌；**首回合只有 2 点行动力且不抽牌**。手牌上限 7，牌库抽空后弃牌堆会洗回牌库。
2. 点击手牌打出。攻击、防御、治疗、抽牌、灼烧、荆棘、破甲、元素灌注都由卡牌结算。
3. **连锁**：同回合里，上一张元素牌会留下「余韵」。下一张元素牌如果能与余韵反应，就会触发元素反应并累积连锁：
   - 第 1 次反应 ×1.5
   - 第 2 次反应 ×2.0
   - 第 3 次反应起 ×3.0
   - 倍率作用于反应本身的伤害 / 治疗 / 护甲。打出无法反应的元素牌或中性牌会中断连锁。
4. 元素反应是有方向的，例如「火 → 雷 = 爆燃」「水 → 雷 = 传导」「土 → 火 = 熔岩」「水 → 火 = 蒸发」。完整 4×4 矩阵在游戏内「规则说明」里。
5. 卡牌上的小标签会提示「这张牌会触发什么反应、当前连锁会到几倍」，这是本作的主要决策信息。
6. 「转化」牌会让**下一张牌视为指定元素**，用来把不同元素的牌接成连锁。

## 操作

- 触屏 / 鼠标：点击手牌直接打出；点「结束回合」把回合交给烬影。
- 键盘：`1–7` 打出对应手牌，`空格` / `回车` 结束回合，`P` / `Esc` 暂停或继续。
- 开始页选难度（新手 / 熟练 / 精算，默认熟练），可查看「规则说明」或直接开战。
- 对战中「暂停」会冻结手牌与对手行动；切到后台自动暂停，回来点「继续对决」。
- 「音效」按钮可随时静音，设置保存在 localStorage。
- 结算页可「再战一局」或「返回标题」；开始页与结算页都会显示局数、胜场、最高连锁、最快取胜回合。

## 本地运行

无需安装依赖，任意静态服务器即可（ES Modules 不能用 `file://` 直接打开）：

```bash
cd E:\WorkSpace\games\ember-duel
python -m http.server 8000
# 浏览器打开 http://localhost:8000/
```

## 零构建发布

仓库根目录就是产物：`index.html` 直接引用 `css/`、`js/`、`assets/` 下的本地文件，**没有 npm、没有打包、没有 CI**。改完源码提交到 `main`，GitHub Pages 从分支根目录直接发布，刷新即生效：

```bash
git add -A
git commit -m "docs: ..."
git push origin main
```

`docs/`（宣传截图与抓图脚本）不参与运行时加载，仅用于仓库展示；发布时不需要删除，也不会被打包进游戏。


## 代码结构

```
index.html              开始 / 规则 / 对战 / 结算四态
css/style.css           布局、卡牌、面板、动效、横竖屏适配
js/main.js              界面控制器：渲染、交互、回合调度、自动验收
js/core/battle.js       战斗核心（纯逻辑）：牌堆 / 手牌 / 行动力 / 状态 / 胜负
js/core/storage.js      战绩 / 最高连锁 / 最快取胜 / 难度 / 引导标记持久化（localStorage）
js/data/cards.js        30 张卡牌数据（4 元素 × 6 + 6 中性）
js/data/reactions.js    9 条元素反应 + 连锁倍率
js/ai/ai.js             三档 AI：新手（随机乱打）/ 熟练（序列搜索凑连锁）/ 精算（更深搜索 + 血量 + 留牌）
js/render/emblems.js    自绘 SVG 元素徽记与类型图标
js/render/fx.js         Canvas 2D 余烬与反应粒子
js/audio.js             按需懒加载音效，可静音
assets/                 第三方素材，按包组织（boardgame / ui / borders / icons / audio / fonts）
docs/promo/             宣传截图（不参与运行时加载）
docs/capture-promo.py   Playwright 抓图 + 桌面/移动各打一局的回归脚本
LICENSES.md             素材来源、许可与 SHA-256
```

### 素材分包与懒加载

素材按来源包分目录，便于终局体量超过 1MB 后按包拆包：

- `assets/boardgame/`：卡背、筹码、卡面纹理（Kenney Boardgame Pack）
- `assets/borders/`：面板与卡框九宫格（Kenney Fantasy UI Borders）
- `assets/ui/`、`assets/icons/`：按钮底图与结算图标（Kenney UI Pack / Game Icons）
- `assets/audio/interface|rpg|oga/`：UI、翻牌、命中、反应音效
- `assets/fonts/`：Kenney Future（数字与英文标题）

图片按 CSS / DOM 引用按需加载；音效在首次用户点击后才创建 `Audio` 对象并预取，不在首屏加载全部音频。运行时零外链请求。

## 验收记录（P1）

- 三档 AI 镜像对局（Node 直跑核心逻辑，每档 240 局、交换先后手）：新手对熟练胜率 3.3%，熟练对精算 34.6%（即精算 65.4%），差异稳定可感知。
- 390×844 与 844×390 用 Playwright 各跑一局：无横向溢出，0 console error / 0 pageerror，0 外链请求。
- 首次引导只弹一次，跳过/看过写入 localStorage；刷新后不再自动弹。
- 暂停冻结状态（对手行动期间暂停 1.6 秒，局面不变），继续后从当前回合接着来。
- 三档各自动打完一局，结算页显示难度与战绩；刷新后开始页保留 3 局记录、最高连锁、最快取胜回合与静音状态。
- 素材与许可见 [LICENSES.md](./LICENSES.md)。

## 验收记录（P2）

- 390×844 与 844×390 均为纯点击打完一整局（不调自动验收接口）：出牌、结束回合、AI 回合、结算、返回标题全链路可用，无横向溢出。
- 性能压力：手牌区同屏 30 张卡 + 每 120ms 一次反应粒子，连续 3.2 秒平均 60.1fps、0 个 long task、最差单帧 16.8ms（Playwright Chromium，390×844）。
- 边界：连点卡牌/结束回合、对手行动中快速重开、暂停中退出、键盘 `P`/`Esc`/数字键与鼠标混用、对战中横竖屏切换均无报错、无脏状态。
- 开始页、结算页战绩与难度、静音状态刷新后保留；切后台自动暂停。

## 验收记录（P3）

- 版本三处对齐：页面页脚、`js/main.js` 的 `APP_VERSION`、`status.json` 均为 **v1.0.0**。
- 线上回归（GitHub Pages）：桌面 1440×900 与移动 390×844 各完整打完一局（出牌 → AI 回合 → 结算 → 再战），0 console error / 0 pageerror，移动端无横向溢出。
- 宣传截图 3 张，见上方「宣传素材」；`docs/capture-promo.py` 可重跑复现。
- 运行时体量见 `status.json` 的 `footprint`，量测口径：`python E:\WorkSpace\money\ops\measure-game-footprint.py E:\WorkSpace\games\ember-duel`。

## 许可

- 代码与自绘内容：MIT。
- 第三方素材：CC0 1.0，逐文件来源、作者与 SHA-256 见 [LICENSES.md](./LICENSES.md)。
