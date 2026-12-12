# 余烬对决（ember-duel）

元素反应卡牌对战：火 / 水 / 雷 / 土四元素牌互相反应，**同回合内的出牌顺序**决定连锁倍率。双方 30 点生命，谁先把对手打到 0 谁赢。

- **技术栈**：原生 ES Modules + DOM + Canvas 2D（零 npm、零构建、零 CDN）
- **版本**：v0.1.0（P0 可玩骨架）
- **线上**：<https://3shisan3.github.io/ember-duel/>
- **仓库**：<https://github.com/3shisan3/ember-duel>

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
- 键盘：`1–7` 打出对应手牌，`空格` / `回车` 结束回合。
- 「音效」按钮可随时静音，设置保存在 localStorage。
- 开始页可查看「规则说明」，也可直接跳过开战；结算页可「再战一局」或「返回标题」。

## 本地运行

无需安装依赖，任意静态服务器即可（ES Modules 不能用 `file://` 直接打开）：

```bash
cd E:\WorkSpace\games\ember-duel
python -m http.server 8000
# 浏览器打开 http://localhost:8000/
```

线上部署为 GitHub Pages：`main` 分支根目录直接发布，无构建步骤、无 CI。

## 代码结构

```
index.html              开始 / 规则 / 对战 / 结算四态
css/style.css           布局、卡牌、面板、动效、横竖屏适配
js/main.js              界面控制器：渲染、交互、回合调度、自动验收
js/core/battle.js       战斗核心（纯逻辑）：牌堆 / 手牌 / 行动力 / 状态 / 胜负
js/core/storage.js      战绩与最高连锁持久化（localStorage）
js/data/cards.js        30 张卡牌数据（4 元素 × 6 + 6 中性）
js/data/reactions.js    9 条元素反应 + 连锁倍率
js/ai/ai.js             简单 AI：枚举序列，按伤害 / 治疗 / 护甲 / 连锁 / 留牌评分
js/render/emblems.js    自绘 SVG 元素徽记与类型图标
js/render/fx.js         Canvas 2D 余烬与反应粒子
js/audio.js             按需懒加载音效，可静音
assets/                 第三方素材，按包组织（boardgame / ui / borders / icons / audio / fonts）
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

## 验收记录（P0）

- 本地 `python -m http.server` 完整打完一局：胜利 1 次、败北 1 次，结算与一键重开均正常。
- Playwright（Python）390×844 与 844×390 均可操作，无横向溢出，0 console error / 0 pageerror，0 外链请求。
- 战绩与最高连锁写入 localStorage；刷新后开始页仍显示。
- 素材与许可见 [LICENSES.md](./LICENSES.md)。

## 许可

- 代码与自绘内容：MIT。
- 第三方素材：CC0 1.0，逐文件来源见 [LICENSES.md](./LICENSES.md)。
