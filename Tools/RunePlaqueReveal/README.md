# 铭牌选取与拾取预览

在资源管理器打开 `KL\.vissandbox\rune-reveal\play`，双击 `RunePlaqueReveal.exe`。这个目录带有字体、示例数据、贴图和 FNA 运行库，只需本机安装 .NET 8 运行时。移动时保留整个 `play` 目录。也可双击 [play.cmd](play.cmd)，它优先运行已生成的程序，尚未生成时才尝试构建。启动异常的原始堆栈写到 EXE 旁的 `error.log`。

这是独立 FNA 预览，不需要进游戏，也不会生成掉落、改变存档或修改抽取规则。

| 场景 | 演示内容 | 选择发生在哪一步 |
| --- | --- | --- |
| F1 棱彩星陨 | 孤王（地牢）、黑日（地狱）、双子星（高空）依次翻开 | 「前往」只模拟到达倒影处。可返回改选，确认领取后另外两张才散成星点。 |
| F2 环境拾取 | 神圣铭牌浮起，展开为「神圣之剑」 | 已经拿到，直接阅读，不再选一次。 |
| F3 环境试选 | 折光棱镜、神圣之剑、琉璃火 | 用同一批神圣环境效果比较先选再领的手感。仅为备选方案，不代表正式规则。 |
| F4 物品版 | 已有图稿的环境效果，先显示「神圣之剑」 | 展开后按 `←` / `→` 循环换牌，按 `R` 从当前环境的掉落物重播。`F2` / `F4` 可原位对比两版神圣之剑。 |

鼠标悬停或 `←` / `→` 切换焦点，点牌进入确认，点底部按钮或按 `Enter` 推进。`Esc` / 右键在确认时返回，在浏览时离开，在阅读时收起。读卡没有倒计时，收起时卡面缩回像素铭牌并飞向左上角。`R` 重播当前场景；收起后按 `Enter` 重开，按 `Esc` 退出。视频中的自动推进只用于录制。

## 环境铭牌像素稿

**新画或重绘中心图标先读[铭牌图标规范](../../RoguelikeSystem/RunePlaques/ICON_GUIDE.md)，参照[「鲨鱼伏击」青色暗面版](Art/Studies/sharkAmbushShade.png)。** 每个效果独立画 43×41 格像素图，白色主形配一档环境色暗面，关键部位透明镂空。牌框和排版继续沿用「神圣之剑」物品版。

### 中心图标样稿

[三版同底对照](Art/Studies/sharkAmbushComparison.png)最右的青色暗面版已用于[正式图标](../../RoguelikeSystem/RunePlaques/Assets/Icons/sharkAmbush.png)、[分层包](Textures/Icons/sharkAmbush.png)和[无字合成牌](Textures/Cards/sharkAmbush.png)。[鲨鱼绘制函数](Art/sharkAmbush.mjs)复用[白色主形](Art/Studies/sharkAmbush.mjs)。[试稿脚本](Art/Studies/sharkAmbushLayers.mjs)也调用这个函数，仅在需要重建对照稿时运行。日常烘焙保留已选的 `sharkAmbushShade.png` 作为独立校验基准。

- [取色](Art/paper.mjs)先验证物品原色，再按环境选择暗面色号与 Alpha。图标保存未预乘 RGBA。用 `w` 画亮部，`s` 画暗面，`-` 擦成透明，`.` 保持底层像素不变。
- [烘焙](bake-cards.mjs)要求每张图恰有这两种可见颜色和全透明三种像素。所有 Alpha 大于零的格子都计入剪影，鲨鱼另与基准逐像素比较。一次烘焙同步写入 [Assets/Icons](../../RoguelikeSystem/RunePlaques/Assets/Icons) 与 [Textures/Icons](Textures/Icons)。F4 从前者复制资源。
- [导出](export.py)核对正式、分层包和 F4 三处图标，按 FNA 的预乘、混合和取整方式叠到牌底，再逐像素比较无字合成牌与 4× 截图。镂空一起检查，仅排除独立动画闪星实际覆盖的格子。图标与闪星重叠会报错。

### 现有环境牌的识别点

F4 收录 47 张环境牌。[铭牌图鉴](../RunePlaqueWiki/README.md) 另有 5 张棱彩和 14 张无相牌，全部 66 张牌都有独立图标。

| 环境 | 效果 | 图案识别点 |
| --- | --- | --- |
| 腐化 | 噬魔虫群 | 双角、独眼、甲翅和两只幼虫 |
| 神圣 | 神圣之剑 | 外展双翼、镂空星芒和向下的剑锋 |
| 猩红 | 鲜血圣杯 | 悬空血滴、双耳杯和杯口月牙形留白 |
| 丛林 | 蜂巢 | 蜂房、垂蜜、托起蜂巢的两片叶子 |
| 暴风雪 | 雪崩 | 雪峰、顺坡滚下的雪浪 |
| 沙尘暴 | 沙暴之眼 | 旋卷的沙带、风中竖瞳 |
| 地狱 | 熔核 | 开裂的岩壳、熔亮的核心、上窜火舌 |
| 海洋 | 海妖之歌 | 卷角琴、三根琴弦、波浪和音符 |
| 地牢 | 禁书残页 | 残破书页、骷髅印、青色鬼火 |
| 高空 | 星之雨 | 保留原下落星芒图稿，效果改为逐道瞄准的贯穿脉冲激光 |

同一环境内的轮廓区分：

| 环境 | 其余效果的主体和识别点 |
| --- | --- |
| 腐化 | 饥饿之炎用张嘴的诅咒焰，百病缠身用毒雾裹住颅骨，倒生荆棘用倒钩围住一滴毒液，寄生用破壳而出的节虫。 |
| 神圣 | 折光棱镜有一道入射光和分开的出射光。琉璃火用晶焰包住菱形火种，裁决之矛用一柄主矛和两柄侧矛。 |
| 猩红 | 血肉之心的心跳、沸血的气泡和血滴、骨冠的尖骨和菱形宝石、血刃的弯刀与滴血。 |
| 丛林 | 野性本能的爪印、蜜酿的蜜罐和小蜂、惊蛰的闪电和新芽、箭毒木的叶羽箭和毒液。 |
| 暴风雪 | 冰带的蜿蜒冰路、冻伤的冰牙、寒冷刺骨的骨头和冰刺、霜蚀的破碎冰晶与法杖。 |
| 沙尘暴 | 风蚀是被沙流削去一角的盾。蚁狮之颚用两片带倒齿的大颚夹住留白，头甲镂空露出斜眼。流沙弹从沙浪上扇形射出，三枚大弹头之间和两侧各有小弹。 |
| 地狱 | 余火的烬堆和火苗、焚魂契约的锁链和亡魂、烙印的灼热烙铁、熔甲的滴熔头盔。 |
| 海洋 | 长潮是海浪药瓶，回澜是回卷的治疗浪，鲨鱼伏击突出尖牙和背鳍，潮雷是带气泡尾流的鱼雷。 |
| 地牢 | 禁术抄本用阖上的独眼厚书和书签，与单张残页区分。永夜之刃的锋刃斜穿青色月弧。招魂用镂空的双眼和卷尾表现幽魂，两侧有青色的魂影。[力量契约](../../RoguelikeSystem/RunePlaques/Assets/Icons/powerPact.png)是弯角骷髅头盔，青色眼焰、镂空额印和两侧颊甲衬出骨齿。 |
| 高空 | 归雁取飞雁展开的双翼，顺风取带翼短靴，鹰眼突出压低的眉骨和钩喙。 |

### 贴图与索引

在 [Textures/index.json](Textures/index.json) 按效果 ID 找资源。静态展示直接使用 `card` 指向的 105×139 透明 PNG，按像素绘制，把名称、类别、玩家短文案、共鸣与品质作为单独文字层。不从截图裁字当贴图。动态展示按 `frame`、`icon`、`star` 依次叠放：主图左上为 `(31,12)`，两对闪星左上为 `(51 ± high,14)` 和 `(51 ± 26,36)`。每张牌只有一枚主图，不叠加背包物品图。

新增环境效果时，在 [Art/cards.mjs](Art/cards.mjs) 添加 F4 的短文案。各类新牌都在对应模块中以效果 ID 为函数名导出像素稿。用 [pixels.mjs](Art/pixels.mjs) 的整数坐标和字符色号画图。[paper.mjs](Art/paper.mjs) 管理色板、牌框和闪星。[marks.mjs](Art/marks.mjs) 汇总以下模块。

- [腐化、猩红](Art/cursed.mjs) · [神圣、高空](Art/light.mjs) · [丛林、海洋](Art/wild.mjs) · [暴风雪、沙尘暴](Art/storms.mjs) · [地狱、地牢](Art/depths.mjs)

- [棱彩](Art/prismatic.mjs) 的巡星、孤王、恒星、黑日和双子星分别从棱彩物品菱印取绿、紫、金、红、蓝。巡星以镂空的四芒星为中心，两翼各有三枚浮游兵装。新棱彩牌在 [paper.mjs](Art/paper.mjs) 的 `facets` 选取主色，每张单独烘焙牌框和闪星。
- [无相](Art/formless.mjs) 的常驻和条件效果共用银灰牌框。图鉴从编辑器数据生成无相牌的触发条件和数值。

`bake-cards.mjs` 读取十个环境池、棱彩和无相的效果 ID，检查取色点、绘制边界、透明度、闪星与去色后剪影。每个环境只烘焙一套牌框和闪星。烘焙不改变物品或抽取池。图鉴的分类、简述与关联见 [entries.js](../RunePlaqueWiki/entries.js)。更改图稿后重新[导出图鉴单文件](../RunePlaqueWiki/README.md#重建与分享)。

### 神圣之剑的牌框与排版

以[神圣铭牌](../../RoguelikeSystem/RunePlaques/Assets/神圣铭牌.png)为参照，32×32 物品图中可见区域为 21×29。105×139 的卡面保留单格墨线、浅金印边与角花、斜分的两块蓝底。中央 43×41 格留给独立图标，周围给闪星与标题留白。文字用实际字体单独绘制。其他环境从各自物品取色，不把整张小贴图拉伸成卡面。

两版使用同一份玩家文案、同一场景和拾取时间轴。[像素稿](Art/paper.mjs) 从物品原图取色，按整数格绘制底板和闪星，再叠放[翼剑](Art/light.mjs)。用点采样绘制这些图层，画字前切回线性采样。

## 重建与导出

在 KL 根目录执行。需要 Windows、Node.js、`sharp`、.NET 8 SDK 和 tModLoader 的 FNA、ReLogic 与原生库。`art.mjs` 可使用本机 Codex 运行时的 `sharp` 或 Node 项目中的同名依赖。默认 tModLoader 路径是 `D:/Steam/steamapps/common/tModLoader`，可用 `--tml` 指定其他安装目录。

```powershell
# 重建正式中心图标，同步 Textures 下的分层 PNG、无字合成牌及索引
node Tools/RunePlaqueReveal/bake-cards.mjs
# 后台构建、回归和原生尺寸截图，不显示窗口
node Tools/RunePlaqueReveal/run.mjs
# 可选：用 Python 3 和 Pillow 校验 4× 实际图标，导出透明成牌、总览和资源包
python Tools/RunePlaqueReveal/export.py
# 单独验证已经生成的 EXE，不调用 Node、重建或显示窗口
Tools\RunePlaqueReveal\play.cmd --smoke
# 改过源码或数值后重新构建并手动交互；可加 --scale 1.125 试用非整数 UI 缩放
node Tools/RunePlaqueReveal/run.mjs --play
# 指定支持 libx264 的 FFmpeg 可执行文件，分别录制原版与单卡对照版
node Tools/RunePlaqueReveal/run.mjs --video 'C:/Tools/ffmpeg/bin/ffmpeg.exe'
```

预览输出位于 `KL/.vissandbox/rune-reveal/`：

- `bake-cards.mjs` 输出环境特写 `marks.png` 和图鉴全集特写 `marks-all.png`，`marks-check.png` 用于核对全部效果的原尺寸、翻转、明暗底和剪影。
- `run.mjs`：`Sheets/` 下每页两行，每行同环境最多五张，避免将整套牌一次性绘入超大渲染目标。单张截图以效果 ID、宽度和 UI 倍率命名，例如 `starRain-1920-1.png`。`compare.png` 是神圣之剑两版对照。指定 `--video` 时再生成 `reveal.mp4` 和 `item.mp4`。
- `export.py`：`gallery.png` 按环境展示图标与牌名，`environments.png` 拼接所有 FNA 整页。`Ready/` 是从 1920×1080 / 100% 截图按原牌 Alpha 裁出的 420×556 带字透明牌，仅供审阅。`environment-cards.zip` 包含这些预览、分层贴图、无字底图与索引。正式中心图标以 `RoguelikeSystem/RunePlaques/Assets/Icons/` 为准。

## 制作与验收

- **像素版**按[中心图标样稿](#中心图标样稿)制作。像素物品复用 KL 的 `RunePlaqueVisual` 与已有贴图，文字使用 KL 的 HarmonyOS Sans SC 和 Noto Serif SC。中心图标随 KL 打包，牌框、闪星、合成牌和独立预览仍保留在 `Tools/`。
- **星轨版**沿用[王冠](Art/crown.svg)、[日蚀](Art/eclipse.svg)、[双星](Art/twins.svg)、[棱镜](Art/lens.svg)和[火焰](Art/flame.svg)的白色 SVG 母版，只读复用[神圣之剑](../RunePlaqueWiki/art/wingedSword.svg)。`art.mjs` 分开烘焙图标、星空、卡框和装饰。
- **数值与短文案：** `run.mjs` 按共鸣 7 级、品质 100% 从 `RunePlaqueBalance/environments.json` 和 `model.mjs` 读取名称并计算、格式化 `{值}`。触发条件、固定数值和 `|` 分行由预览维护，策划变更后须手工核对，不直接展示策划案长文。环境样牌包含尚未实装的候选，不代表实际投放范围。
- **调参：** `Sequence.cs.txt` 管理布局、命中、阶段和时长；`Renderer.cs.txt` 管理字号、颜色、运动幅度和过渡曲线。实时预览每次更新只采样一次 `Stopwatch`，失焦、最小化与隐藏期间不累计时间。`Preview.cs.txt` 中的录制和离线截图才按指定时间推进。
- **回归：** 默认命令用隐藏窗口的 `RunOneFrame()` 检查独立时钟（零、极小和重复的缓存帧间隔）、失焦恢复、三条路径、命中、返回、连击、长时间阅读、F2/F4 保持同一次拾取、重播和收起。按 1920×1080 / 100%、1366×768 / 100%、1920×1080 / 112.5%、3840×2160 / 200% 导出，目视核对文字、图标和动画关键帧。`--smoke` 走相同的资源加载、输入回归与窗口后缓冲绘制，不执行 `Game.Run()`、截图或录制。这里只验证独立预览，不涵盖正式 SUI 输入、联机、物品授予或完整模组构建。
