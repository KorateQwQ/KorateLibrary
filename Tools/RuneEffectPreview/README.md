# KL 肉鸽特效预览

[战斗特效手册](../../Drawing/VFX_DESIGN.md) · [光线消融标准](../../Drawing/VFX/Dissolve.md) · [启动实时预览](#实时预览) · [虹冕消融回归](#虹冕的随机断裂基准)

双击 [启动实时预览.cmd](启动实时预览.cmd)，浏览器会打开[本机预览](http://127.0.0.1:53174/)，默认播放「腐化 · 噬魔虫群」。右下角显示「FNA 实时渲染」与每秒实际更新的画面数。也可以直接看[黑日](http://127.0.0.1:53174/#blackSun)。

[棱彩 · 巡星](http://127.0.0.1:53174/#starPatrol)默认演示猪鲨追逐。按 **X** 沿当前路线冲刺，按 **R** 恢复自动演示。第 175 帧制动后换向，第 445 帧斜向冲刺，第 583 帧从悬停起步。2× 看完整编队，4× 看局部。在「敌人」中可切回[训练靶](http://127.0.0.1:53174/?target=idle#starPatrol)。[飞行参数与回归](StarPatrol/README.md)

[巡星 · 飞行](http://127.0.0.1:53174/#starPatrolFlight) 单独演示翅膀移动，不带武器和靶。2× 看起降路径，4× 自动跟随玩家，拖动可调整跟随位置。

[棱彩 · 虹冕](http://127.0.0.1:53174/#prismCrown) 是法师毕业铭牌的动态设计稿。展翼、单挂、折光、折射、雪崩和串联共用一条时间轴。1× 看全场，2× 看圆镜至主门的光路，4× 检查镜面。

[棱彩 · 万仞](http://127.0.0.1:53174/#swordCourt) 是战士毕业棱彩的御剑设计稿。手动选 4× 可跟随角色与锁定点，适合看护手、上下穿刺和终斩错位。[节奏与检查方法](#棱彩--万仞)

「棱彩 · 天龙座」只有一个下拉项。在右侧「演出」切换[飞行](http://127.0.0.1:53174/#draco)、[转向](http://127.0.0.1:53174/#dracoTurn)、[裂空龙爪](http://127.0.0.1:53174/#dracoClaw)、[星辰龙炎](http://127.0.0.1:53174/?target=pass#dracoFlame)和[星骸龙炮](http://127.0.0.1:53174/#dracoCannon)。切换演出时从头播放，镜头重新居中，保留当前倍率、背景、播放速度和龙爪、龙炎选过的目标。

## 实时预览

按共用手册的[目标与弹幕的绘制顺序](../../Drawing/VFX/Preview.md#目标与弹幕的绘制顺序)检查遮挡。服务启动后，在 KL 根目录运行 `node Tools/RuneEffectPreview/check.cjs --live --targets`。脚本用 1× 深色全景检查龙炮 F53、龙炎穿身 F58 和虹冕双门 F270，确认目标所在的不透明束芯仍然连续。

使用 Node.js、.NET 8 SDK、ASP.NET Core 8 运行时和本机 Terraria、tModLoader 资源。无需启动游戏或预先导帧。日常只用 `启动实时预览.cmd`（53174）。启动时会比对[绘制源码及资源](liveInputs.mjs)与运行中服务的版本；一致才复用，否则自动重新编译并重启。已打开的旧页需要刷新。`重建预览.cmd` 和 `index.html` 是离线导帧入口，不会更新实时服务。服务只监听 127.0.0.1，关闭所有实时页 30 分钟后自动退出。日志位于 KL 的 `.vissandbox/rune-effect-live/server.log`。生成物均在打包排除目录。

在 KL 根目录执行以下命令。第一条按需启动或更新后台服务；第二条无条件重启，例如更换本机 Terraria 资源或 tModLoader 安装后使用。第三条用本机 Playwright 和 Chrome 做实时回归。只改网页时刷新即可。

~~~powershell
node Tools/RuneEffectPreview/start.mjs
node Tools/RuneEffectPreview/start.mjs --restart
node Tools/RuneEffectPreview/check.cjs --live
~~~

也可用 `node Tools/RuneEffectPreview/run.mjs --live` 在终端直接运行并用 Ctrl+C 停止，支持下文的安装路径参数。手动关闭后台服务时，在 `.vissandbox/rune-effect-live/live/` 下新建空文件 `stop`。

[Live.cs.txt](Live.cs.txt) 在隐藏的 FNA 主线程按帧号调用与导出相同的绘制方法。启动时预热黑日、撕咬与铭牌。虫群预先计算体节轨迹，按需绘制各帧。服务通过同源 WebSocket 发送非空像素区段，包含零 Alpha 的叠色光。[live.js](live.js) 只保留当前画面和附近少数帧，按浏览器单调时钟播放，暂停后切背景、缩放和拖动都能在本地完成。切换演出时先等新首帧，再推进时间。多个页面共享一个图形设备。

实时检查覆盖切换耗时、黑日一轮内的不同帧数、最长间隔、跨演出拖动、暂停换背景时的请求数、虫群组合、镜头和窄屏布局，并检查未请求 WebP 图集。

## 看演出

- 「特效与演出」切换噬魔虫群、[棱彩 · 黑日](index.html#blackSun)、铭牌悬浮、[棱彩 · 巡星](index.html#starPatrol)和[巡星 · 飞行](index.html#starPatrolFlight)。噬魔虫群可切换猪鲨、石巨人、毁灭者。黑日从头顶向右贯穿画面，主演出 2 秒，计入余烬共 2.6 秒。
- **打开、刷新或重置预览均为 1×**，包括直达演出、目标和片段的链接。1× 显示 1920×1024 世界像素。在「镜头」手动选择 2× 或 4× 可放大到 960×512 或 480×256 的局部，并可拖动画面。切换镜头保留时间和播放速度，切换特效、演出、敌人或片段保留当前倍率。
- 当前魔力 100、150、200 分别吞噬 20、30、40 点，孵出 2、3、4 只。切换目标、魔力或背景保留时间位置和播放状态。
- 「完整」包含 6 秒虫群和 0.4 秒碎鳞余迹。「轮咬」截取前两轮，可以看到同一只虫横冲穿过目标、掉头、反向回咬。「孵化」「退场」可单独对照。时间从所选片段起点计算，帧号始终从完整演出的第 0 帧起算。
- 空格或点击画面播放、暂停，左右键逐帧，Shift 加左右键跳到相邻扑咬。点击下方扑咬次数也能跳到下一次。R 从片段开头重播，F 切换全屏。

## 离线导出与检查

需要分享时，双击 [重建预览.cmd](重建预览.cmd) 导出图集和单文件版。直接打开本地 [index.html](index.html) 会播放已导出的帧，右下角可切换到已启动的实时服务。离线输出在 `.vissandbox/rune-effect-preview/`。

在 KL 根目录运行。导帧需要 Node.js、.NET 8 SDK 或兼容 SDK、本机 Terraria 与 tModLoader。默认安装目录为 D:/Steam/steamapps/common。使用其他目录时，给 run.mjs 传入 --tml 和 --content，分别指向 tModLoader 根目录与 Terraria/Content。

~~~powershell
node Tools/RuneEffectPreview/run.mjs --probe
node Tools/RuneEffectPreview/run.mjs
node Tools/RuneEffectPreview/bundle.mjs
node Tools/RuneEffectPreview/check.cjs
~~~

第一条只导出诊断 PNG 到 probe。第二条构建独立 FNA 宿主，导出 frames 下的图集和清单，并生成单文件版 `.vissandbox/rune-effect-preview/肉鸽特效预览.html`。只改网页时可以单独用第三条更新单文件版。最后一条可选，需要 Node 能解析 playwright 包并已安装 Chrome，截图在 checks 下。离线观看无需运行服务、安装 Playwright 或启动游戏。

## 天龙座 · 飞行

只演示空中姿态，未接入模组、飞行物理或攻击。[像素稿](Draco/pixels.json)的一格占 2×2 个世界像素。[图集](Draco/Draco.png)为 256×136 直通 RGBA8（136 KiB），包括八种部件、白点和柔光。加载时转预乘，实体以 `LinearWrap` 在 576×320 的临时目标上按世界像素 1∶1 拼合，避免在旋转前后反复缩放。头、甲片、背甲和星核共用图集。星光交给 KL Bloom，最后画角色。

[姿态](Draco/DracoPose.cs.txt)以中段背甲为原点，沿固定节长向龙首、龙尾推算三维脊线。斜飞只改变前后两段的俯仰。[转向](Draco/DracoTurn.cs.txt)时，龙首先抬高绕过角色，再低头探出。每节用 24 帧转身，按脊线弧长推迟起转，弯势从头传到尾需 34 帧。尾尖从背甲下方扫过前景，再回摆接入斜飞。[星尘](Draco/DracoWake.cs.txt)保留出生坐标。[预览宿主](Draco/DracoFlight.cs.txt)在跳转时重建最近的位移。每段 6 秒。常态看第 12、242 帧，左转看第 112、120、129、137、146 帧，右转对应帧号加 180。启动时逐帧检查背甲偏移、骨节长度和头尾连续性，另查双向转身时龙首、腰、尾的换向顺序、前后景和龙吻与尾尖间距。正式接入时应由实际速度和转身状态替换[演示路线](Draco/Steering.cs.txt)。

在 KL 根目录运行 `node Tools/RuneEffectPreview/Draco/bake.mjs --check` 比对像素源稿。修图后去掉 `--check` 重建。按上文启动实时预览后，用 `node Tools/RuneEffectPreview/Draco/check.cjs` 检查全程主体取景、倒序跳转、三种背景和原速播放。脚本需要 sharp、Playwright 和 Chrome，可追加本机端口号。对照图与两段 30 帧每秒的 `Draco.webp`、`Turn.webp` 保存到 `.vissandbox/draco/`，只用于离线分享。

## 天龙座 · 裂空龙爪

[出屏版（默认）](http://127.0.0.1:53174/#dracoClaw) · [入屏版](http://127.0.0.1:53174/?target=fishron#dracoClaw) · [穿身](http://127.0.0.1:53174/?target=pass#dracoClaw) · [群怪](http://127.0.0.1:53174/?target=group#dracoClaw)。2× 看双向连击，4× 近看指节。按 Shift 加左右键跳到落爪，再退一帧对比蓄势与落点。只在 FNA 预览器中演示，不接游戏伤害或铭牌触发。

出屏版主体已确认。后续细调和点缀以[当前收势](Draco/Reference/Claw/upstroke.webp)为准，保留三道爪痕的弧度、掌背角度和向斜上方收势的动作。

[四张参考原图与逐帧对照](Draco/Reference/Claw/) · [F89 弯道修改前后](Draco/Reference/Claw/arc.png) · [第二击四倍慢放](Draco/Reference/Claw/slow.webp)

![首击抬腕、出刃、收势，原生像素分帧取景](Examples/claw-strike.png)

- [起手](Draco/claw.json)时爪尖迎向镜头，[收势](Draco/claw-palm.json)时掌背在前，爪尖朝上伸向屏幕深处。[Claw.png](Draco/Claw.png) 上下各一张姿势，每格 136×120。前六列为腕、远指、反爪、中指、近指和掌，指名按起手时的远近固定。下排后三列依次为远指、中指和近指的金爪。近指的金爪只从指节侧边露出一小截，拇指只画藏在掌后的蓝色指节。改图后运行 `node Tools/RuneEffectPreview/Draco/bake.mjs`，核对[指节、爪根和爪尖](Draco/ClawStrike.cs.txt)的原画格坐标。
- 第一击 F18 开隙，F30 展指，F39–41 抬腕到位。F42 翻腕，三爪往屏幕内抓。[ClawSweep](Draco/ClawStrike.cs.txt) 从上一帧的爪尖出发，从下方绕过外侧弯道，在 `Contact` 穿过命中平面，中爪穿过靶心。F43 起手腕沿上弧继续前送，指节扣紧，爪尖星芒随 `Tip` 移动。已划过的轨迹固定在世界中。
- [刀光](Draco/ClawInk.cs.txt)先铺刃间透光的橙色拖影，再画三道金刃和白色亮边。F42 弯道亮起，细尾从起手端收短，F45 宽刃掠过手背，F49 露出掌甲，F58 刀光消失，F61 清场。`RakeWidth` 控制刃宽，`UpperExit` 和 `LowerExit` 控制两侧爪痕的末端位置。
- 入屏版 F89 看最下面一道爪痕的左缘。旧版弯点两侧的控制柄都竖直，但入弯过急、出弯近乎笔直，白边像被削平。现在用 `TurnRadius` 反求两侧柄长，保证投影后的曲率衔接，再沿投影切线的法向铺刃。启动时检查三爪弯点两侧的半径。实时页在 F42、F89 量外刃白边，中间一行应比上下各隔 24 像素的两行都向外凸出 3–9 像素。
- 出屏版的起手和三道刃绕命中点的水平轴转 180°。翻腕后只投影掌心，手掌保持原尺寸。用 `OutwardRoll` 调掌背倾角，`OutwardOffset` 调掌心相对位置。刃尖到位后，`OutwardHandle` 和 `OutwardFinish` 控制掌心向外上挑的二次曲线。F43 看掌背角度，F49、F96 看左右两击的掌甲宽度和上指位置。[第一击慢放](Draco/Reference/Claw/upstroke.webp)
- F42、F89 看上方细尾，`OutwardSlope` 只调第一根控制柄的高度。实时回归在距靶心水平 0、65、109 像素处量白边，弧顶要高过两侧并向爪尖回落。[F89 修正前后](Examples/claw-outward.png)
- [演示靶与取景](Draco/ClawScene.cs.txt)只读当前及此前的位置。F89 看反向翻腕，F136 看穿身时命中点是否留在世界原位，F277 看龙首与落爪的间距。启动时检查四种演示共 48 次落爪的手腕朝向、指尖深度、三道刃的顺序、锁点与收势。`node Tools/RuneEffectPreview/Draco/bake.mjs --check` 校验图集和收势指甲。`node Tools/RuneEffectPreview/Draco/check-claw.cjs` 在 F42、F89 数远端细痕，在 F45、F92 量掌前刃宽，在 F49、F96 查三道回扫，另查清场、逆序跳转与原速播放。截图在 `.vissandbox/draco/claw/`。

## 天龙座 · 星辰龙炎

[猪鲨穿身](http://127.0.0.1:53174/?target=pass#dracoFlame)看敌人冲到背后时，龙向原方向喷完最后一口火。[猪鲨](http://127.0.0.1:53174/#dracoFlame)看逆向飞行，[群怪](http://127.0.0.1:53174/?target=group#dracoFlame)看五个高度的扫掠。2× 同看角色和目标，1× 看整片火浪，4× 跟随龙口。每段 10 秒，前半向右，后半向左。

- 第 8 帧起势，星核从尾到头点亮。第 56 帧蓄力球达到起射点，第 57–205 帧张口扫掠。穿身演示第 132 帧猪鲨越过骑手，余下 74 帧继续向前喷吐。第 206 帧停火，合颌后从第 224 帧开始向屏幕内转身。第二轮加 300 帧。
- [锁向与俯仰](Draco/DracoBreath.cs.txt)在每次起势时用 DracoAim.Begin 记录朝向，随后每帧调用 Advance。目标进入颌下、越过骑手或丢失时保留最后一次有效仰角。回到前方才限速跟随，扫掠节奏独立推进。玩家位移保留，转向请求在收火后才生效。
- [颈部曲线](Draco/DracoBreath.cs.txt)把收颈与后坐位移施加到龙首，嘴部铰点和喷射轴跟随龙首。鞍座到龙头的曲线沿上颌方向收尾，向镜头方向弯曲以容纳剩余弧长。启动时检查双向喷吐全程的头颈折角，超过 15° 会报告场景和帧号。
- [龙口与光轴](Draco/Starfire.cs.txt)直接复用特效实验室的[青焰凝聚](../EffectLab/FlameGather.cs.txt)和[火焰喷射](../EffectLab/FlameJet.cs.txt)，共用 JetFlow、两份 XNB 和一次 KL Bloom 捕获。实验室的起射前段映射到 48 帧蓄力，龙首提前张颌，球心跟随上下颌的实际夹角中线。调 `CoreDepth` 改球心距铰点的距离，`CoreRadius` 改凝聚半径，`GatherSpan` 单独控制周围来流。第 56 帧锁定口内球心，下一帧从该处起射，接下来 12 帧焰根过渡到持续喷口。第 29 帧看聚闪，58 帧看粉白束头，67 帧看青焰追上白芯，71 帧后看靛紫外焰和焰舌。
- 持续喷射时，火球跟着两颌中线移动，在 `RiseTicks` 帧内从半径 6.2 放大到 `FiringRadius` 的 11.2。调 `ReturnSpeed` 改火舌、暗焰和烟雾往后流动的速度，`ReturnStretch` 控制长度和末端宽度。第 96、147、205 帧看回流越过鬃毛，396 帧看反向。停火后球随合颌熄灭，离口焰流沿最后的光路收束。持续回流使用共用材质的 FiringHeart、FiringShell，天龙座起射和持续喷射都关闭 `NozzleGlow`。实验室保留原来的喷口光和凝聚层。
- [前后遮挡](Draco/DracoInk.cs.txt)在龙炎独立捕获里按回流外壳的深度分两面绘制。先画远侧、蓝球和主焰，按当帧龙身画布的 Alpha 扣除被挡住的部分，再画 NearShell。近侧从球面后方开始，火舌和烟雾用独立的噪声相位掠过脸颊和鬃毛。这个遮挡步骤只作用于龙炎，接入其他场景时需隔离同层其他特效。
- [喷口受光](Draco/DracoFlameLight.cs.txt)和遮挡共用一次 `LinearWrap` 绘制。JawLight 沿口内球心方向采样邻格，向光的牙尖和颌缘亮于暗面。调 `ReflectedLight`、`FlashGain`、`ChargeLight` 控制持续、后坐和聚能时的受光。喉口白芯与短光沿喷射轴展开，共用一次 KL Bloom。第 55、60 帧看球在颌间，96、396 帧检查颌缘受光、金鬃遮挡和近侧焰流。
- [发力动作](Draco/DracoBreath.cs.txt)在第 51 帧收颈，57 帧探头张颌，61 帧后坐，76 帧回稳。调 `BraceDistance`、`RecoilDistance` 和 `JawFlare` 控制收颈、后坐和张口幅度。[喷口前射](Draco/DracoMuzzle.cs.txt)在点火时的世界坐标迸发一次，用实验室 ImpactSpikes 的 520.G 行。第 60 帧看五根侧刺与五片窄片，64 帧看从根部蚀断，68 帧看清空。
- 喷射长度 `Range` 为 1620，持续截面倍率 `Width` 为 1.14。起喷宽度单独控制，避免加长时白芯遮住侧刺。以当前龙口为起点，取最多 `Lag` 帧前的喷射方向，按沿程距离平方施加侧移。调 `Inertia` 控制滞后幅度。第 85、96、134、147 帧看反向扫掠时的弯势。束身和白芯共用细分带，焰舌沿曲线切向飞出。实验室的直喷仍走原面片。
- [演示](Draco/BreathScene.cs.txt)的 1× 镜头按 `FramingSpan` 取景，独立于火焰长度。第 71、119、171 帧及左向对应帧，在深色背景下检查青紫外焰是否触及画面边缘。2× 保留骑手与目标的取景。第 206 帧起沿最后一次喷射的世界坐标收细、断开，235 帧清空。接触闪光按白芯和青焰的近似轮廓触发，停供后已有火花自行消退。未接入伤害、装备或飞行物理。

在 KL 根目录运行 `node Tools/RuneEffectPreview/start.mjs`。只有改动共用 FX 时才需要先用 `node Tools/RuneEffectPreview/bake.mjs --draco` 重编实验室的两份材质。启动检查覆盖双向扫掠、穿身、逆飞、丢失与重新锁定、凝聚球在两颌之间、喷口历史重放、双向弯曲、探头与后坐距离、骑手站位和收招转向。再运行 `node Tools/RuneEffectPreview/Draco/check-flame.cjs`，用 Playwright 和 Chrome 检查三种目标、三种镜头、不同背景、起喷侧刺的展开与蚀断、球心与白芯交接、口内蓝球与外晕、背向火舌与烟雾、青焰与收束、倒序跳转和原速播放。截图保存在 `.vissandbox/draco/starfire/`。

## 天龙座 · 星骸龙炮

[完整演出](http://127.0.0.1:53174/#dracoCannon)共 6 秒。炮位原地亮起十字星闪，星芒收起时露出俯视龙首。金角向后分叉，双眼分列鼻梁两侧，长吻指向目标。蓝色瞄准线转金时锁定方向，龙首张口开炮，沿光轴后坐。2× 同看双方，4× 跟拍发射口。按 Shift 加左右键跳到前后一次开炮。

| 片段 | 关键帧 | 观察点 |
| --- | --- | --- |
| 显形 | 6、11、15、25 | 炮位先空出，十字星闪在额心达到最亮，随后露出双角和鼻尖。连射、齐射也各自在炮位显形。 |
| 单发 | 38、48、53、56、58、60 | 锁定后开炮，先贯穿目标，再沿光轴依次膨胀、回缩。1× 看最宽处推进到画面右端。第 66 帧停供，第 68 帧起在原光路上随机断裂。 |
| 连射 | 142、166、190 | 右上、左上、左下依次射击。下一门蓄力时，上一束的残光独立消融。 |
| 交叉齐射 | 278、288、294 | 两门同时锁定猪鲨，交叉点保持在锁定位置，靶继续移动。 |

第 25 帧用 2× 同看本体和龙首。俯视稿沿用[本体](Draco/pixels.json)的后掠金角、鬓边星纹、青蓝鬃鳍和双色龙须，金白眼纹保持连贯，不加黑色瞳孔。角尖至吻端约 42 格，和侧面稿共用 `DracoInk.HeadScale`，每格两像素。龙首直接在世界坐标中旋转绘制，单发、连射与齐射的口径差异不改变龙首大小。

[俯视龙首原画](Draco/cannon.json)与坐骑共用色板，独立烘焙为 [Cannon.png](Draco/Cannon.png)。运行 `node Tools/RuneEffectPreview/Draco/bake.mjs --check` 核对坐骑、龙首和龙爪图集，去掉 `--check` 重建。[张口动画](Draco/DracoCannon.cs.txt)用 12 张 74×92 的完整原画。前 32 行原画格共用额角和双眼，最后 10 行逐张画吻部、嘴角和受光。运行时按炮龄取整帧，锚点固定在 (37, 61)。龙须根部和束根跟随当帧的嘴角和鼻尖。张口到收口用同一倍率，整头随瞄准旋转、随后坐移动。

单发从第 0 帧起算，每帧约 16.67 毫秒。第 27、31、34、37、40、44 帧依次切到原画 1–6，第 48 帧换击发稿 7，第 53 帧换持续稿 8，第 66、69、72 帧用收口稿 9–11，第 76 帧回到原画 0。连射、齐射按各自开火帧平移。修改帧序时同步检查 `Frame`、`TipRow`、`WhiskerRoot` 和 [浏览器回归](Draco/check-cannon.cjs)，用第 38、48 帧相同朝向和位置的金角检查是否误缩放。

[星闪与蓄力](Draco/CannonLight.cs.txt)复用 KL 的 [Cross.png](../../Effects/Tex/Sparkle/Cross.png)。额心十字星沿用伊蕾娜天雷开场的快速扩张与减速旋转，四道渐短的残光随转速淡出。第 8、11、16 帧检查星芒转过正向并收起。蓄力期间，星核从吻下移到发射点，蓝色外晕和白芯填满口部，不单画下颌。第 45、47 帧检查鼻尖遮住球体后缘，48 帧看白芯接入束根，65 帧看收细的光束仍接在吻下。

[凝聚粒子](Draco/CannonDust.cs.txt)以 110 像素为基准距离，24 像素等宽细芯和柔晕均只加光。单发从第 16 帧至 34 帧每 3 帧出生一条，各飞行 14 帧。用 `MoteInterval`、`MoteLife`、`MoteLength` 和 `MoteWidth` 调整节奏和形状。第 22、25、28 帧跟踪右下方同一条线。[合成](Draco/CannonScene.cs.txt)先完成所有炮束、星核、泛光与龙首，再统一叠起射光刺、凝聚线和命中火花。起射光刺直接复用特效实验室的 [ImpactSpikes](../EffectLab/Assets/ImpactSpikes.fx) 材质。RGB 已乘覆盖率与消融强度，用 One + One 加法混合并保留目标 Alpha。所有炮口共用一次局部 KL Bloom，强度与实验室打击粒子一致。命中火花也只加光。第 50、52 帧检查光刺交叉处与白芯融为一体，束外蓝光在第 56 帧消退，第 293 帧检查双炮交叉处。

[贯穿与截面](Draco/CannonPulse.cs.txt)共用 1760 像素射程。前缘按 `Speed` 推进，`SwellSpeed` 控制膨胀峰的移动，`Pressure` 控制鼓起的幅度，`Rise` 和 `Fall` 控制各截面的展开与回缩。[龙炮材质](Draco/CannonPulse.fx)把白热点留在龙口，粉色内芯延伸到远处，蓝紫弧光贴着最宽处移动。收束沿用 `LightFracture`，按原截面的覆盖率同步消去内芯、彩边与光晕。改动 FX 后运行 `node Tools/RuneEffectPreview/bake.mjs --cannon`，再启动实时预览。[演示靶与镜头](Draco/CannonScene.cs.txt)只用于预览，尚未接入游戏伤害或铭牌触发。

启动实时预览后运行 `node Tools/RuneEffectPreview/Draco/check-cannon.cjs`。检查单一下拉项、演出切换、片段与开炮标记、镜头和背景、近远四处的宽度变化、远端断光、倒序定位及连续两轮播放。截图在 `.vissandbox/draco/cannon/`。飞行和转向仍用 `Draco/check.cjs`，龙炎用 `Draco/check-flame.cjs`。

## 棱彩 · 万仞

名字暂定。只有[本机实时预览](http://127.0.0.1:53174/#swordCourt)，未注册正式铭牌、伤害或飞行能力。十把剑在背后一侧排成单翼，脚下另有一把，只读已有的飞行状态。[直接循环剑阵](http://127.0.0.1:53174/?shot=剑阵#swordCourt)以 1× 全景开场。直接选片段时仍从完整排程还原现场，2× 看位置关系，4× 跟拍，空格暂停后用左右键检查连续帧。

[穿斩追逐](http://127.0.0.1:53174/?shot=穿斩#swordCourt)中，玩家朝右出剑，向左御剑撤退。看 456–478 帧，猪鲨从相距 462 像素冲到 176 像素，467 帧首刀命中。接着看 489–517 帧，玩家继续拉开距离，第二刀切过后飞剑追上背翼。[天坠](http://127.0.0.1:53174/?shot=天坠#swordCourt)期间约第 210、390 帧两次错身换边。天坠、穿斩和剑阵共用这条追逐路线，每 90 帧一次冲锋，猪鲨沿玩家 16 帧前的高度切入。这里用可复现的演示轨迹，未模拟原版 AI。

[镜头](SwordCourt/CourtScene.cs.txt)在绘制时投影世界位置，战斗状态只接收当帧玩家和猪鲨的位置。腐化背景按实际显示帧分别移动远山和近景，深浅纯色底保留同样的世界运动。剑阵聚束时镜头上抬，连斩前平滑拉远，1× 看留在身后的斩痕和回飞，2× 看双方同框，4× 看猪鲨受击。

| 片段 | 观察位置（60 帧/秒，帧号从 0 开始） |
| --- | --- |
| 剑翼、御剑 | 0 帧看背侧五长五短交错的剑羽，60 帧起飞，103 帧看脚下剑和两缕尾迹；背剑离体后继续踏剑。 |
| 天坠 | 150 帧起每 5 帧一把。首剑向上加速，159 帧完全离开上沿，在目标上方从画外切入，168 帧刺穿，护手后的长尾沿剑轴收尖。出击和贯穿不淡出；185–195 帧在背后的剑翼位置渐显，不从下沿回飞。 |
| 穿斩 | 战斗第 5 秒（450 帧）起，每 7 帧一剑从背后出击。近侧短弧直切，远侧分上下两路绕入。491–529 帧看各方位交错围斩；启动检查以命中前 3 帧的剑尖位置核对整轮来向。突进 10 帧，每刀 14 帧，两刀之间顺势转弯 9 帧。首剑 467、490 帧命中，497–517 帧沿弧线飞回移动中的翼位。末剑看 560–580 帧。剑身全程可见，中途失去目标也从当前位置飞回。十剑共 20 刀，580 帧续接天坠。[刀面](SwordCourt/Crescent.cs.txt)前宽后尖，换向与回飞不画弹道。 |
| 聚剑下劈 | 750 帧十剑升空，765 帧从画外聚束入场，771–779 帧向上回提。四帧加速劈下，783 帧命中，继续沿竖痕下冲，逐帧减速，791 帧在痕底刹停。竖痕长 871 px，下端固定，上端用 21 帧向下收短 20%，截面用 24 帧收细至零。两者从命中起按二次缓出先快后慢，795 帧剩 1/4 宽，不淡出。 |
| 旋转展开 | 791–825 帧从痕底抬升，剑尖朝下，边旋转边向外散开。808 帧走到一半，825 帧达到完整半径。阵位每帧逆时针转 1.5°，出击时空位继续转，回剑追上自己的阵位。 |
| 剑阵追斩 | 852 帧首剑转向，860–868 帧反抽，871 帧命中，876 帧到裂口末端。877–888 帧剑尖和护手沿原刀痕直冲减速，889 帧才开始侧转。十剑依次接刀，前一剑仍在前冲时下一剑已切入。看 906–928 帧猪鲨冲近时，[阵位随靶，剑离阵追击](SwordCourt/CourtMotion.cs.txt)，过靶后剑的惯性段和[裂口、回锋、碎光](SwordCourt/Severance.cs.txt)不再被阵位拖走。 |
| 连斩衔接与终斩 | 925、931、938、945 帧看第 9 至 12 刀连续命中，952、958、963 帧逐渐加密。主剑在上一刀出刃时完成反抽，971 帧命中，976 帧裂口完全展开。977–988 帧主剑沿裂口向右上方冲出，989 帧起绕下转身；裂口只收细、褪色，两端不回缩。 |
| 收阵与归翼 | 1012 帧主剑回阵，十剑从各自阵位沿穿斩的返航弧线飞回，1022 帧看回飞中段，1032 帧贴合移动中的背翼。全程只画剑本体，不交叉淡入淡出。 |
| 完整 | 两招同时到期先开阵，1033 帧补穿斩。下一轮在 1050 帧到期，首剑归翼后于 1100 帧出击，后排仍走完上一轮的双斩和回飞。冷却仍从到期帧算。1230 帧停攻，1268 帧落地。 |

[战斗状态](SwordCourt/SwordDance.cs.txt)按完整取景高度确定天坠行程，逐拍接收角色、朝向、飞行标记和可空目标中心；[演示宿主](SwordCourt/CourtScene.cs.txt)负责假靶、轨迹、回放、贴图预乘和 KL 合成。正式接入时替换演示输入，对应目标的前后分别画[远近半阵](SwordCourt/Severance.cs.txt)，按实际目标帧、翻转和变换适配[裂面折射](SwordCourt/Refraction.cs.txt)。普通剑光、踏剑与近阵共享一次 Bloom，角色最后绘制。[银白剑母版](SwordCourt/Blade.svg)、[楔形刀面、白锋与晶面折光](SwordCourt/Sweep.svg)由[生成器](SwordCourt/bake.py)烘焙为 [Glass.png](SwordCourt/Glass.png)（1024×1024 直通 RGBA），不含演出序列。[参考图](SwordCourt/Reference/)中 12、13 是刀光参考，16、17 只参考分层和楔形映射，18 是旧版粗尾反例。

在 KL 根目录运行。只有改剑图或光学截面时才需第一条（Pillow、resvg_py）。服务启动检查出剑次序、双斩折角、移动归翼、中断收剑、穿靶、同拍优先级和脚下剑。剑阵另测贯穿刹车、抬升时的实际阵心与半径、全程公转、逐剑反抽、直冲减速、剑尖和护手相对刀痕的侧移与剑身转角、回飞朝向、高速追击和逐拍瞬移。首剑突进至终斩完全展开之间，每帧必须有剑在突进或切割，不把蓄力、惯性、回飞和残光算作接刀。最后一条用 Chrome 和 Playwright 测实际网页，检查片段直达、停帧、切换、原速显示、地表位移、边缘截断和倒放一致性。只留静态 PNG，输出到 `.vissandbox/sword-court/checks/`。可用 `--dark`、`--light` 或 `--frames=783,787,791,808,825,892,1012,1022,1032` 对照。`--dark` 另存[六格静态对照](../../.vissandbox/sword-court/万仞-关键帧.png)。

~~~powershell
python -B Tools/RuneEffectPreview/SwordCourt/bake.py
node Tools/RuneEffectPreview/start.mjs
node Tools/RuneEffectPreview/SwordCourt/check.cjs --play
~~~

## 棱彩 · 虹冕

「敌人」选择[猪鲨](http://127.0.0.1:53174/#prismCrown)或[群怪](http://127.0.0.1:53174/?target=group#prismCrown)。选择贯穿整段，切换保留帧位、片段、倍率和播放状态。两者共用武器命中、暴击、折射和积雪排程。猪鲨在第 320 和 770 帧附近与玩家错身，玩家改变撤退方向，猪鲨冲过后再掉头追上。对比[猪鲨折射](http://127.0.0.1:53174/?shot=折射#prismCrown)与[群怪折射](http://127.0.0.1:53174/?target=group&shot=折射#prismCrown)，前者向左追瞄，后者扫过五个目标。

[雪崩追逐](http://127.0.0.1:53174/?shot=雪崩#prismCrown)和[串联追逐](http://127.0.0.1:53174/?shot=串联#prismCrown)共用[万仞的撤退和冲锋路线](FishronPursuit.cs.txt)。2× 看猪鲨追近和玩家拉开，4× 跟拍追击。两轮齐射期间，猪鲨还会从相反的方向上下穿插。追逐只用于实时预览，未模拟原版 AI。

[折光双门](http://127.0.0.1:53174/?target=group&shot=折光#prismCrown)相距 680 px（`GateSpan`），跟随目标中心，开火当帧锁定世界位置。单独播放折光时，2× 按两镜中点取景，停供后逐渐转回目标。折射三角门和雪崩五边门随玩家移动，入射圆镜与主门共用一条光轴。当前[转速上限](PrismCrown/CrownResponse.cs.txt)为每帧 1.2°，按 60 帧每秒计算为 72°/秒。出镜后飞弹按各自的出生位置和方向飞行，转向限制只作用于镜组。折射断光和飞弹命中的余迹留在当时的位置。

[法师飞行](PrismCrown/CrownFlight.cs.txt)从最近 3 帧的世界位移取速度，与 7 帧前的速度比较。加速时身体向移动方向倾斜，羽片收窄，碎光沿飞过的路线散开。制动时脚先送向前方，上下羽张开，羽尖稍后回收。背环在转身时经过背心，杖柄跟着手臂转动，瞄准和射击仍按原排程。用 2× 镜头看[折光](http://127.0.0.1:53174/?shot=折光#prismCrown)第 306–330 帧和[雪崩](http://127.0.0.1:53174/?shot=雪崩#prismCrown)第 754–780 帧的两次反向加速，串联第 1232–1264 帧看减速收翼。

运行 `node Tools/RuneEffectPreview/PrismCrown/check.cjs` 检查展翼、折光、折射、雪崩和串联的 2× 原速播放、切换背景和倒放一致性。截图保存在 `.vissandbox/prism-crown/chase/`。启动检查另测两次制动与加速、背环过肩、落地收翼、逐拍瞄准、镜距、双门锁位、猪鲨持续追击和每发飞弹的出射及命中位置。

[展翼与回收慢放](PrismCrown/Reference/WingSweep.gif) · [第 67、72、76 帧对照](PrismCrown/Reference/WingSweep.png)。左侧为原版，右侧为曲面光羽。[光翼](PrismCrown/PrismLight.cs.txt)的上羽、下羽与游羽分别控制转角、侧倾和弧深，六条收尖羽棱使用原图集的线条横截面。过肩时不再随投影宽度淡出。完全展开和横飞收定沿用原来的羽纹、透明度和投影。

`node Tools/RuneEffectPreview/check.cjs --live --fan` 也检查展翼原速播放、71–74 与 1264–1267 帧的远翼覆盖和反向定位。在实时预览运行时，`node Tools/RuneEffectPreview/PrismCrown/share.mjs --wings` 用 FFmpeg 按原生像素截取 0–104 帧及最后 61 帧，依次保存到 `.vissandbox/prism-crown/wings/`，加 `--light` 检查浅底。连续帧仅供对照，不参与网页播放。

旧的[折射链接](http://127.0.0.1:53174/#prismFan)直接选中虹冕的折射片段，不再注册第二个演出。下表使用完整时间轴的帧号。`share.mjs --fan` 单独导出折射时仍使用片段内帧号，默认猪鲨，加 `--target group` 切到群怪。

虹冕使用 1920×1024 的完整画幅。旧版仅渲染中央 960×512，即使加长光束也会在内框截断。用 `node Tools/RuneEffectPreview/check.cjs --live --fan` 检查单入口、片段切换、原速播放、回看一致性及 1× 第 525 帧的六处出屏亮区。

[多边形镜面](PrismCrown/PolygonLens.cs.txt) 复用折光双门的玻璃、花边、光瞳和双层游弧。[光锥与入射圆镜](PrismCrown/RefractionFan.cs.txt) 读取光路快照和年龄；[折射片段](PrismCrown/FanScene.cs.txt) 读取选中的目标。启动实时服务后用 `node Tools/RuneEffectPreview/PrismCrown/share.mjs --fan --movie --valley` 导出折射到 `.vissandbox/prism-fan/share/`。

只在预览里模拟武器命中、暴击及积雪，不替换黑日，不接入正式装备、伤害或触发。暗影套、红宝石法杖和腐化敌群按原版尺寸绘制。光翼只属于玩家。背环显示积雪和触发闪光，单挂在命中时取一次玩家位置。镜面自行出光，不需要法杖或背环向它供光。

| 片段 | 检查重点 |
| --- | --- |
| 展翼、单挂 | 玩家起飞、横移、制动。第 118、154、190 帧命中后在身后上方开镜。第 123 帧第一发穿过两靶向画外延伸。129–132 帧沿用原 `Spectrum` 束身，收细时同步消融。`check.cjs --live --fan` 检查暗底 1× 下第一帧余光没有变粗，远端亮段逐帧缩短。 |
| 折光 | 第 234 帧暴击，[双门](PrismCrown/RefractionGate.cs.txt)跟随目标反向加速旋转。第 263 帧左右外侧小圆镜同时向内射出细光，各前进 82 px，266 帧穿门后放大为粗光柱，279 帧起断裂。第二次暴击在 336 帧。 |
| 折射 | 第 469 帧背镜起射，472 帧穿三角门，483 帧开始分束，542 帧完全展开，604 帧保持开度断光。525–528 帧看亮带沿白芯向外移动，556–580 帧看主靶上移后光轴如何追上。 |
| 雪崩 | 第 812 帧积满八层，玩家身旁展开一扇五边门。824 帧圆镜射入，828–882 帧连续喷出 149 枚飞弹。68° 扇面内分区取角，直飞 5–7 帧再逐帧追踪[猪鲨](PrismCrown/FishronChase.cs.txt)。842、856、869 帧对照上冲、俯冲和飞弹折返。 |
| 串联 | 第 1094 帧暴击并积满，1126 帧双门爆发，1139 帧断光时接上身旁的五边门，至 1204 帧连续喷出 238 枚飞弹，对照 1125–1127 帧双门锁位和 1154、1179 帧猪鲨上下穿插。 |

三角门、五边门和双门都使用 `CrownBeam.MirrorGap`。转向时保持圆镜与主门间距。雪崩每十枚匀去一枚，不缩短齐射时间；启动检查逐发核对命中位置、猪鲨纵移和余波回收。

[场景](PrismCrown/CrownScene.cs.txt)模拟战斗、移动靶和跳帧重放，启动时检查两靶贯穿、连暴分离、积雪、镜距、出镜扇面、直飞后 180° 折返、两组追踪命中及余波回收。[触发与快照](PrismCrown/CrownResponse.cs.txt)保存每次出光的世界坐标；[镜阵](PrismCrown/PrismField.cs.txt)为[光路](PrismCrown/OpticalRoute.cs.txt)和[飞弹与光柱](PrismCrown/LightAttack.cs.txt)提供相同的镜位和出弹点。

射线与[镜面和光翼](PrismCrown/PrismLight.cs.txt)共用[透明图集](PrismCrown/Optics.png)，一次 KL Bloom 合成后再画玩家。改图集时在 KL 根目录运行 `python -B Tools/RuneEffectPreview/PrismCrown/atlas.py`（Pillow、resvg_py），再重启实时预览。旧 `design.py` 只重建早期像素稿；[历史参考图](PrismCrown/Reference/)仅作对照。

在实时服务运行时用 Node 24 和 FFmpeg 导出对照（不驱动浏览器）。输出在 `.vissandbox/prism-crown/share/`，默认六帧分别对应六个片段。`--light` 换浅色底，`--valley` 使用静态腐化布景（需能加载 `skia-canvas`），追逐滚动见实时页，`--detail` 放大中央 2× 取景，`--frames 264,265,266,267` 指定连续帧。`--port`、`--ffmpeg` 可指定本机端口及编码器路径。

~~~powershell
node Tools/RuneEffectPreview/PrismCrown/share.mjs
node Tools/RuneEffectPreview/PrismCrown/share.mjs --movie --valley
node Tools/RuneEffectPreview/PrismCrown/share.mjs --review --valley
~~~

### 虹冕的镜口喷发

在[群怪单挂](http://127.0.0.1:53174/?target=group&shot=单挂#prismCrown)看 F123–126、159–162、195–198。每次开火，细芒和打击尖刺同时从锁定的镜心向前喷出，共用虹冕这次 Bloom 捕获。

- [PierceJet](PrismCrown/LightAttack.cs.txt) 保留每侧 8 个角度分区中靠外的 5 个，合计 10 颗。细芒沿用原轨迹，离光轴 10.5° 到 18°，飞出后收成小亮点。
- [MuzzleImpact](PrismCrown/MuzzleImpact.cs.txt) 复用 [EffectLab 喷口前射](../EffectLab/README.md#打击粒子)的 5 支尖刺和 5 枚窄片，全部固定为 `520g`（`ImpactStreaks.png` 第四行）。按原样例 0.48 倍尺寸、2.1 倍速度播放。F127–129 看上侧尖刺从根部蚀开，残尖继续外移。这套素材仅供工具预览。

镜口细芒和束身飞屑共用白芯、彩晕和收点曲线。镜口细芒单独用 `PierceJetRange` 290 px 和 `PierceJetDrag` 0.43 控制冲量，`PierceJetStretch` 把长芒拉到 2.15 倍，白芯后端最多回到镜口。额外辉光在 3 帧内退去，`PierceJetAgeRate` 1.32 让镜口余星先于束身飞屑收完。

`check.cjs --live --fan` 检查上下两侧都喷出亮芒，跟踪上侧细芒 F124–128 的前进与收短，并核对 520.G 侧叉从展开到消失及切换种子后回看的画面。用 `PrismCrown/check.cjs` 在猪鲨场景核对 F128 白芯和外晕。下图保留早期散角对照，当前单挂细芒的总散角为 36°。

![早期单挂 F162 左侧沿用双门散角，右侧收窄到 28°。](Examples/crown-spray-angle.png)

折光和串联的两扇主镜各向内喷一簇，分别用独立种子。每扇镜保留 10 颗细芒，出射方向偏离光轴约 29°–51°。520.G 尖刺沿轴缩至样例的 0.62 倍，横向放到 1.14 倍，白芯外圈和余星偏紫。外侧小圆镜到主镜的 82 px 入射段不变。

![早期串联 F1130 的固定短火星与位移亮痕对照，保留作历史参考。](Examples/crown-spray-speed.png)

用 `node Tools/RuneEffectPreview/check.cjs --live --fan` 检查折光 F265、268、278 两侧镜口的起喷与收短。串联 F1130–1133 追踪左门右上方同一根亮痕的前尖和长度。用 `PrismCrown/check.cjs` 检查猪鲨追击时折光 F266、368 两侧主镜在 2× 下的取景。

### 虹冕单发的喷射型粒子

先看[群怪单挂循环](http://127.0.0.1:53174/?target=group&shot=单挂#prismCrown)，再对照[喷射型粒子教学](../../Drawing/VFX/Particles.md#喷射型粒子)。三发分别在 F130、166、202 开始断裂。回放保留到 F233，和折光片段的开头重叠，完整演出不加帧。

单挂束身按固定种子抽去约 15% 的飞屑（`PierceSkipRate`），保留其余粒子的原位置和轨迹。下图为减量前的运动参考。

![群怪第一发 F125–161。看上侧的蓝白长芒怎样减速并收成亮点。](Examples/crown-jet.webp)

| 观察时刻 | 看哪里 | [单发分支](PrismCrown/SwayParticle.cs.txt)的当前取值 |
| --- | --- | --- |
| F127–129 起喷 | 光束仍然连着，沿线已经几乎同时飞出长芒 | `PierceLead` 提前 4 帧，`PierceDelayRange` 让出生时间错开最多 1.25 帧 |
| F130–138 减速 | 细屑沿射向前进，向各自一侧散开。长芒很快收成短芒 | `Surge` 85 和 `Spread` 52 是随机变化前的前冲和侧向距离。`Drag` 0.105 控制减速，`Glide` 保留每帧 2.3 px 的前进速度 |
| F145 余星 | 光束已退，剩下的亮点仍有白芯和彩晕 | `DustCoreLight` 1、`DustHaloLight` 0.94，单发全程保持这两个强度。`PierceDustHalfWidth` 1.4、`DustHaloRadius` 13 分别控制白芯半宽和基础晕光半径 |
| F154–157 收尾 | 只有零星火星还在飘，各自缩至零 | 寿命约 26–35 帧。`DustCollapseTicks` 让半径从最后 12 帧起匀速收小，`DustPointTicks` 让最后 5 帧只剩圆点 |

**想让这版看起来更快**，先加大 `DustBurstHalfLength`（当前基础半长 34 px）。`DustBurstShare` 0.76 决定初始长度中快速回收的比例，`DustBurstDecay` 0.32 决定这部分收得多快。`Exposure` 只决定单发取哪段位移计算中心和朝向。改变初始长度不必改飞行轨迹。

束身飞屑保持恒定发光强度。镜口的短闪在同一批中额外叠一层局部光晕，单独按年龄退去。[Shine](PrismCrown/PrismLight.cs.txt) 会把强度限制到 1，直接把常态强度调到 1 以上不会继续变亮。

双门沿用单挂的减量、喷射时机和收点曲线，两半光路分别向中间前冲。六色折射仍按各处覆盖率降到一半的时刻释出，保留 `Sway` 和 `TurnPeriod` 控制的回摆。单发共用 [EffectLab 的轮廓](../EffectLab/Assets/Filament.png)，彩晕由 [atlas.py](PrismCrown/atlas.py) 烘焙。修改遮罩后重跑图集脚本。

**复现动图**时按上文启动实时服务，用 `share.mjs --target group --frames` 指定以逗号分隔的 F125–161 帧号。取深色 1× 原图左上角 (1376, 565) 起的 540×292 px，按每帧 50 ms 回看。`check.cjs --live --fan` 检查 F129 沿线四段都有粒子飞出，再追踪 F135–146 的一颗短芒，检查收短、前进、侧向减速和反向定位。折射 F619 检查原紫束只剩离散短芒，F647 验证清空。

### 虹冕的随机断裂基准

单挂第一发是[共用光线消融标准](../../Drawing/VFX/Dissolve.md)的基准场景。下面的帧号、材质、测量位置和命令只用于重现与验证虹冕。

![加入喷射型粒子前的单挂第一发远端原生像素基准，左至右、上至下为 F129、130、131、132、135、138。](Examples/crown-release.png)

旧版在 F130 撤掉 `Spectrum`，用两层 `Profile` 重画残线。虽然中心线没动，远端发光宽度却从约 6.7 px 反弹到 9.5 px，整段亮线又停了几帧。现在 [Pulse](PrismCrown/LightAttack.cs.txt) 继续画原束身，[LightFracture](PrismCrown/LightFracture.cs.txt) 只返回覆盖率和收窄比例。`Lead` 让停供第一帧就能看到局部消融，不提前改变仍在供能的画面。沿线三种尺度的寿命由本次发射的种子确定，不能按帧重抽。

| 检查片段 | 看什么 |
| --- | --- |
| 单挂 F129–132、135、138 | F130 两处小缺口中间仍有短芒，两侧是长段。缺口原位扩大，后续还会在长段内部开口。不要逐段匀速收短。 |
| 双门 F278–282、串联 F1138–1144 | 主束沿用 `Spectrum`，束芯连续穿过靶心。旧光柱消融和五边门出弹可同时发生，不能等残光清空才接招。 |
| 折射 F603–607、619 | [FlowLine](PrismCrown/RefractionFan.cs.txt) 保留 F603 的六个投影、深度、流纹相位和各自色相。门可以继续转，缺口不跟着转。已暗下去的入射短束不重亮。 |
| 雪崩 F895–905、串联 F1217–1227 | 末击后在原三层拖尾上消融，沿真实折线累计距离，拐点不单独起一轮消融。检查末击闪光和残线各自结束。 |

在 KL 根目录运行 `node Tools/RuneEffectPreview/start.mjs`，再运行 `node Tools/RuneEffectPreview/check.cjs --live --fan`。暗底 1× 检查单挂远端亮列数、长短段共存，双门收束厚度和折射紫束保色、清空。固定截段与阈值只用于这个镜头。参考图来自 `.vissandbox/rune-effect-preview/checks/crown-release.png`，更新前先核对原速、亮暗底与连续帧，再复制到 `Examples/`。只改收束时，额外对比改动前后各次停供前的帧，确认发射与命中不变。

## 棱彩 · 黑日

黑日用于观察[起射与前后弧](../../Drawing/VFX/Beams.md#前后弧与遮挡)，其[断口余烬](../../Drawing/VFX/Particles.md#特例黑日的断口余烬)是专属表现，不是新光束的默认退场。[KL Bloom 渲染说明](../../Drawing/BLOOM_RENDERING.md)记录当前管线。运行 `check.cjs` 后，`checks/sun-opening.png` 和 `checks/sun-release.png` 分别展示深色背景下的发射口和残线。更新指南插图时，先确认帧号与取景仍有代表性，再将这两张图复制到本目录的 `Examples`。

[BlackSun.cs.txt](BlackSun.cs.txt) 和 [BlackSun.fx](BlackSun.fx) 按 120 帧主演出与 36 帧余烬延时预览，共 156 帧。第 0 帧出光，第 2 帧达到闪光峰值，前 6 帧展开，再用 12 帧回落到稳定宽度。束头沿长轴为 73 像素的半椭圆从日缘展开，远端伸到视野外。第 94 帧开始收窄，第 103 帧细线还连着时已有余烬离开光轴，第 105 帧断口张开。日面仍从第 107 帧开始收缩。没有充能、锁敌或伤害逻辑。调整 FX 后，依次运行 `node Tools/RuneEffectPreview/bake.mjs`、`node Tools/RuneEffectPreview/run.mjs` 和 `node Tools/RuneEffectPreview/check.cjs`。

- 冲击环共用一个椭圆，按局部短轴分成前后两弧。日晕、日冕、束边和远弧先用 KL 的 RequestBloom 做五级采样，再覆盖暗芯。近弧和粒子在束芯上方单独做三级泛光，最后覆盖黑色日面。起射的放射纹取自 KL 的 `Burst/144839pgy7wrtr2g79w2g2.png`，冲击环向外扩散，亮带沿光轴前进。
- C# 按出生时间、初速度和飞行时间重建每一颗粒子，再由 SpriteBatch 批量绘制 RunePlaqueParticles 图集。起射的 184 颗粒子分为日缘放射和前向喷射两簇，拖尾长度受已飞过的距离限制，沿束飞行的粒子依次从发射口上下射出，束宽只影响束身。收尾从第 101 帧开始错开各段的断裂时刻，线段从两端向内蚀退。火星离开断口时获得向外的冲量，减速后仍持续远离光轴。侧风只沿光轴推移，细长的亮芯和柔光顺着最近 5 帧的位移偏摆。每颗独立存续约 35～48 帧，按自身年龄渐隐。`BeamTicks` 控制主演出，`Length` 按最晚消散时间计算，延长余烬不会推迟收束或延长原有飞屑的寿命。
- 噪声来自 KL 的 PerlinX，内外两层流纹取 T_Trail73 与 T_VFX_Trail_1，日晕取 T_Circle_03。预览器沿流纹横截面将原图面积平均到 64 行，保留顺轴的细节。[BlackSunSpectrum.png](BlackSunSpectrum.png) 是横向循环采样的 16 色色带。
- 导出时将 KL 后缓冲和场景一同扩至 1440×512，保持玩家落脚点。剔除左侧和上下的透明留白后，每帧 1408×448，每页纵向放 4 帧。普通层和加色层并排保存。两种 HTML 入口都可在地址末尾加 `#blackSun` 直接打开该演出。
- 仅离线版选中或换背景时，播放器优先显示当前帧，再预合成这一段的 39 页。全部就绪后才开始计时。循环和缩放复用合成结果，像素数据约 375 MiB，切走时释放。实时版不做整段预合成。

## 单侧撕咬

[BiteWaveMask.png](BiteWaveMask.png) 来自提供的透明底帧图。512×512 像素按 4 列 2 行排列，8 格按从左至右、从上至下播放。每格播放 2 个游戏帧，第 3 格对齐命中。第一只虫在第 65 帧出波，第 69 帧横穿目标，第 105 帧掉头，第 141 帧反向撕咬。选择 100 点魔力、2× 镜头和慢放，较容易跟踪同一只虫。

[BiteWave.cs.txt](BiteWave.cs.txt) 将原图向下伸出的齿尖转向本次冲刺方向。格内原点固定，保留向前突刺和末端碎散。贴图的 RGB 存储亮度，Alpha 保留原始覆盖率。[BiteWave.fx](BiteWave.fx) 的 Impact 按亮度映射黑紫、紫色和淡紫色，输出预乘色。只将这一次单侧撕咬交给 KL 的 RequestBloom。导出时 [bloom.mjs](bloom.mjs) 从当前 KL 源码提取相关绘制方法，使用 KL 的 Bloom.xnb、ReColor.xnb 和绘制请求队列。

通常直接使用附带的灰度 PNG 和编译后的 XNB。仅修改 FX 时需重新编译。转换新素材时指定同样排布的原图，Grayscale 会覆盖 BiteWaveMask.png，并检查每个像素的亮度和透明度。最后重启实时服务或重新导出网页。

~~~powershell
node Tools/RuneEffectPreview/bake.mjs
node Tools/RuneEffectPreview/run.mjs --probe --mask "原始帧图.png"
node Tools/RuneEffectPreview/run.mjs
~~~

## 试做范围

[噬魔虫群方案](../../肉鸽系统策划案.md#噬魔虫群接入说明)的轮次尚未定稿。当前以 60 帧每秒、第 69 帧首咬、72 帧一轮试播四轮。每只每轮一次，同一轮内按虫数均匀错开。第 360 帧停止攻击，虫身逐节碎散。调节 [ManaSwarm.cs.txt](ManaSwarm.cs.txt) 的时长、大小、身段、配色和弧线后重启实时服务或重新导出。两种预览均独立于游戏进程。

- 噬魂虫直接从本机原版内容读取 DevourerHead、DevourerBody、DevourerTail。每条保留头、三节身体和尾巴。各自从目标上下分路，沿水平方向加速穿过目标，拉开距离后弧线掉头。KL 铭牌粒子图集用于吞魔、拖尾与碎屑。
- [Stage.cs.txt](Stage.cs.txt) 提供暗影套站立玩家、原版猪鲨第一阶段游动帧、石巨人身体与头拳、缩短为九个身节的毁灭者。毁灭者以头部为受击点。猪鲨和毁灭者的位移为演示路线。未模拟 NPC AI、光照、武器触发、转火、伤害结算和联机。
- [Preview.cs.txt](Preview.cs.txt) 复用 KL 的 RunePlaqueVisual.Draw 绘制铭牌悬浮。[Frames.cs.txt](Frames.cs.txt) 用 FNA 离屏绘制并由 tModLoader 自带的 libwebp 导出无损图集。撕咬光晕和悬浮演出中超出覆盖率的颜色分量单独保存，在浏览器加回。静态腐化峡谷由 [landscape.js](landscape.js) 提供。

## 镜头与画幅

1× 时，FNA 动态层以每世界像素一个画布像素居中合成，腐化背景延伸到完整视野。网页仍自适应窗口大小。铭牌悬浮也按物品自身的 1× 导出。虫群沿用原有的体节大小与扑咬时序。切换片段只在 4× 下对准对应片段的观察点，倍率由「镜头」统一控制。

单文件回归用深色背景下第 69 帧的原始图集独立合成参考图，逐像素检查 1×、2× 的原点和缩放。另测 4× 拖动、重置、片段切换、速度与镜头相互独立，以及窄屏时的控件命中。

## 新增效果

在 Preview.Draw 中注册绘制和清单。需要敌人的演出复用 Stage.Targets 与 Stage.At，输出路径为“效果 ID/目标 ID”，独立演出用“效果 ID/idle”。自定义敌人列表用 `targets=true` 和 `enemies` 提供目标、跟拍与背景位移。命令行和网页的目标 ID 保持一致。有选项时在末尾加“-选项 ID”。每个组合由 Register 交给 Live.Add 实时绘制或 Frames.Export 离线导出。清单中的宽高、帧数、片段和标记使用相同的参数源。viewer.js 读清单生成选择器和时间轴，bundle.mjs 根据同一清单收集图集。

需要通用后处理时，在 FNA 端复用 KL 当前的 [DrawSystem](../../Drawing/DrawSystem.cs)、LayerDrawRequestSystem 及 [RadialBlurPass](../../Drawing/RadialBlurPass.cs) 对应入口和正式 XNB。网页只合成和播放结果。依赖场景底色的处理要把场景一起送入对应绘制流程。

## 离线验证

每只虫逐轮校验横冲前的位置、虫尾穿出目标外缘、两次撕咬间的单次掉头和下一次命中方向。检查图集各格有内容且边界透明。浏览器另查第 69 帧的轮廓外辉光、两轮标记和第 141 帧的回咬定位。

隐藏窗口 RunOneFrame 重放 9 组虫群共 3456 帧、铭牌 240 帧和黑日 156 帧。检查孵化阈值、体节间距、画面边界、错开轮咬及目标范围。Chrome 验证目录和单文件入口的切换、定位、循环关闭、倍速、平移、全屏和重置，完整解码 347 张图集。检查 1366×768、1920×1080（125%）、3840×2160（200%）及窄屏截图。

黑日另测完整一轮的真实耗时、图集等待次数、循环复用及预加载中切换演出。在浅色背景下检查最右一列仍有暗芯，并逐帧对比稳定照射时原图中段和右边缘的不透明宽度。深色背景下检查第 10、12 帧前后弧在束芯内的遮挡关系、起射与稳定期的高亮面积、远端粒子到达、细线断口和余烬消散。第 103～105 帧采样光轴两侧，确认连续三帧都有更多亮点飘离。比较第 119、123、130 帧亮芯到光轴的平均距离，检查第 123 帧的亮芯长宽比，以及最后一帧是否完全清空。上述检查仅覆盖 FNA 离线演出与网页。

加入黑日前的 KL 完整构建使用隔离存档，检查 369 个包内条目，未包含预览工具或导出物。未在游戏内运行虫群。
