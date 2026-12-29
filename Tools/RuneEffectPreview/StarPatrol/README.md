# 巡星 · 像素兵装与动态喷焰

主翼按[确认的轮廓](Reference/WingSilhouetteRefined.png)绘制，见[装配和飞行效果](Reference/WingDesign.png)。龙骑兵（独立浮游炮）见[八帧贴图与六机点射](Reference/DroneDesign.png)和[新旧滚转对照](Reference/DroneRoll.gif)。攻击方位参考[初版设定图](Reference/PixelDesign.png)，喷焰与时机参考[旧版演出录像](Reference/Timing.mp4)。像素版已加入[肉鸽实时预览](http://127.0.0.1:53174/#starPatrol)，独立预览仍保留旧版机体作对照。两者都未接入游戏。

## 网页像素版

在 KL 根目录执行 `node Tools/RuneEffectPreview/start.mjs --restart`，用上面的链接打开。整段 660 帧，建议先用 2× 看原速，再选片段用 4× 检查局部。默认选择猪鲨，也可以直接打开[训练靶](http://127.0.0.1:53174/?target=idle#starPatrol)。切换敌人保留片段、播放进度和倍率。两种演示共用点射、齐射、绕顶和两轮导弹的发射时机。

实时追逐中按 **X** 沿当前路线冲刺。暂停时可以按 X 后逐帧看，按 **R** 清除手动输入并重播当前片段。首次手动冲刺会接管后续的自动冲刺，回看和换靶保留输入。训练靶与无靶飞行保留原演示。

[运动参数](Pixel/PatrolMotion.cs.txt)按 60 帧/秒试调。横向每帧加速 0.5，纵向 0.6，分别封顶 14 和 9 像素/帧，斜飞合速约 16.64。松开或反向时先逐轴制动。按 X 当帧即以各轴上限的 1.6 倍冲刺，持续 24 帧，起手间隔 48 帧。横冲共 537.6 像素，比常态满速多飞 201.6 像素。持续同向时回到常态上限。无方向输入时沿原运动方向，静止时沿朝向。

**手动距离对照**　2× 下从第 76 帧按 X，看到第 99 帧。按 R 重播后不按 X，再看同一帧。猪鲨沿原航线冲锋，延迟感知额外位移，距离过大时加速追赶。镜头先让角色向前移动，再逐步跟上。启动检查还在第 355 帧反向复测，分别量玩家世界位移、双方间距和画面内位移。两组都在首次自动冲刺前完成。

[追逐脚本](Pixel/PatrolRoute.cs.txt)只排方向与冲刺输入。第 175 帧从猪鲨上方穿过，制动后逐渐向右提速。第 445 帧向左上冲刺，第 583 帧从悬停横冲。双翼共用[飞行版](Pixel/PatrolFlight.cs.txt)的反推、收翼、喷焰和翼尖历史轨迹。持枪时按目标方位收向身后，冲刺起步时翼片仍连续翻转。[导弹](Pixel/PatrolChase.cs.txt)从当拍翼隙发射，保留部分惯性，点火后追踪。点射期间炮群绕靶换边，绕顶时六条持续光束逐拍锁定目标。

运行 `node Tools/RuneEffectPreview/StarPatrol/check.cjs` 检查原速播放、X 键、冷却、倒放、换靶及重播复位，截图在 `.vissandbox/pursuit/`。启动时 [PatrolChecks](Pixel/PatrolChecks.cs.txt) 检查分轴速度、刹停、折返、冲刺和机位连续性。`--probe` 另逐帧尝试一次手动冲刺并重算两轮导弹。

| 片段 | 对照帧 | 观察点 |
| --- | --- | --- |
| 主翼 | 44、57、96 | 星形轴、收拢、导弹从翼隙抛出后点火 |
| 点射 | 181 | 三对独立浮游炮交替点射，主翼留在玩家身旁 |
| 齐射 | 211、226、244 | 外排与内排先分组发射，再六机齐射 |
| 绕顶 | 445、488 | 绕倾斜椭圆滚转，近侧机身遮住远侧光束，白芯锁定目标 |
| 推进 | 582、583、606、607、659 | 悬停、起冲、冲刺末帧、常态满速、停稳展翼 |

## 翅膀位与飞行演示

巡星按能替代普通翅膀、提供飞行能力的兵装设计。主翼尺寸固定，常驻蓝焰。起降和悬停时左右展开，横飞时两翼收向角色背后。速度决定收拢幅度，朝向决定收向哪边。战斗中按持枪瞄准方向判断，后撤不转身；飞行中取 `Travel.Facing`，制动展翼后再转身。前翼向纵深绕过肩后，露出侧壁再转出紫色背甲，最后停在近翼上方。喷口、翼尖和拖尾使用同一套投影。

[单翼旋转对照](Reference/WingTurn.gif) · [九角度静帧](Reference/WingTurn.png) · [过肩慢放](Reference/WingFlight.gif)。左为原来的像素挤出，右为当前翼甲。转台只改偏航和远翼权重，飞行则包含真实样片的倾斜、透视、角色遮挡与喷焰。

正面待机直接绘制原图集。转动时，[WingMesh](Pixel/WingMesh.cs.txt) 沿三条不同的截面线折出面甲棱线，背面另建带蓝槽的机械骨架。星轴的十字星始终取 `hub` 原图，跟随翼根位移和俯仰，不跟随翼片偏航、侧倾或明暗变化。星徽在本翼铰链前参与深度测试，远翼仍能被近翼和角色遮住。

[PatrolRig](Pixel/PatrolRig.cs.txt) 的 `Hinge` 分别控制深度、偏航提前角和侧倾；翼片、喷口与历史翼尖从同一姿态求值，反向播放不依赖上一帧。[WingVolume](Pixel/WingVolume.cs.txt) 用 FNA `BasicEffect` 和独立深度缓冲绘制，再以 `PointClamp` 叠回场景。接入游戏时注意切换渲染目标前保留已画的场景，或在绘制场景前先准备翼甲层。

在 KL 根目录运行 `node Tools/RuneEffectPreview/run.mjs --wings`，导出当前版本到 `.vissandbox/rune-effect-preview/wings/`：0°–180° 每 3° 一帧、完整 372 帧飞行和 35 张战斗采样。`WingStudy` 对照 `hub` 原图逐点检查 61 个角度的非透明像素，避免把圆形亮斑误判为十字星；在 75°–105° 另查单翼宽度与白芯覆盖。90° 无喷焰单翼的原生包围盒宽度由 13 px 增到 38 px；这不是装甲本身的厚度。原图集与 A/B 参考图不会被此命令覆盖。

[飞行片段](http://127.0.0.1:53174/#starPatrolFlight) 长 6.2 秒。起飞时双翼下偏，向右前冲时双翼收在左后方（133 帧），制动时展翼反推，向左折返时收在右后方（242 帧），落地前双翼短促增推。2× 看整段航迹；4× 镜头按真正显示的帧跟随，保留垂直方向的起伏。

`check.cjs --live` 在战斗第 600、639 帧检查持枪者身前和身后的白甲分布。飞行的 `flight-sweep.png` 依次对照 100、105、108、110、133、242 帧，另查起飞和左右横飞时的亮像素分布、倒序跳帧后的深度清空。

[PatrolFlight](Pixel/PatrolFlight.cs.txt) 的 `Position`、`At` 与跟拍坐标仅供样片。`Engine` 读取速度、加速度、升力、落地缓冲与离地空间，尾迹读取历史姿态。统一接入时再换成玩家运动状态；当前不注册装备、不改飞行物理，也未确定飞行时间和速度数值。

`node Tools/RuneEffectPreview/run.mjs --probe` 导出训练靶与猪鲨到 `.vissandbox/rune-effect-preview/probe/starPatrol/`。启动时检查导弹落点、机位和换阵间距。`node Tools/RuneEffectPreview/check.cjs --live` 检查原速播放、切段和跳帧复现。

## 另一台电脑从这里开始

双击本目录的 [Preview.cmd](Preview.cmd) 可回放 11 秒原演出。空格暂停，方向键逐帧，S 切换四分之一速，R 重播，1 和 2 分段循环，0 播放全段，Esc 退出。实时窗口无声，录像有声，960 × 540，60 帧/秒。精确比对用下面的 1080p 导帧命令。

在 KL 根目录运行。只画像素部件时，直接打开 [parts.png](Pixel/parts.png) 和 [标注](Pixel/parts.json) 即可。重烘焙与检查用 Node.js 22.2+，不需要安装 npm 包。

~~~powershell
node Tools/RuneEffectPreview/StarPatrol/Pixel/bake.mjs --check
node Tools/RuneEffectPreview/StarPatrol/preview.mjs --check
node Tools/RuneEffectPreview/StarPatrol/preview.mjs --frames 44,57,96,181,445,600,659
~~~

独立预览在 Windows 上用 .NET 8 SDK 或兼容 SDK、.NET 8 运行时、本机 tModLoader 的 FNA 和原版 Terraria 暗影套装。默认从 D:/Steam/steamapps/common 读取，其他位置给 preview.mjs 加 --tml 和 --content，分别指向 tModLoader 根目录与 Terraria/Content。也支持 TmlPath 和 TERRARIA_CONTENT 环境变量。构建、导帧及电影输出都在 KL/.vissandbox/star-patrol/，首次运行自动生成。--check 核对图集、导弹落点、光弹及脉冲数、机位和七个关键帧的导出。

## 像素主翼与装配

![瓷白翼甲、晶紫内刃与星轴，下方为 FNA 飞行片段第 0、133 帧](Reference/WingDesign.png)

- [parts.source.json](Pixel/parts.source.json) 是可直接改的调色板和逐行像素源。每个字符占 2 × 2 世界像素，句点透明。修改后运行 node Tools/RuneEffectPreview/StarPatrol/Pixel/bake.mjs 更新 PNG 和 JSON。只改 PNG 会被重烘焙覆盖。
- [parts.json](Pixel/parts.json) 中 `rect` 为图集左上角起算的 x、y、宽、高。`origin`、`tip`、`muzzle`、`nose`、`exhaust` 均从各自源矩形左上角起算，已转换为像素。PNG 为 264 × 128 的 RGBA 图，透明像素全零，其余像素不透明。像素层用 PointClamp，火焰层用 LinearClamp。
- [poses.json](Pixel/poses.json) 以右侧星轴为基准，相对玩家中心偏移 (36, −4)，左侧水平镜像。上翼、宽下翼、中炮和星轴均按常态角度独立绘制。`wingGuide` 由烘焙器按 `drawOrder` 拼成，单翼 70 × 92，双翼 182 × 92，不含喷焰。轮廓图 PNG 的 `right-wing-mask` 保存 35 × 46 格右侧剪影，`right-wing-origin` 标出星轴；剪影中的四芒星留白对应成稿的白色星芯。
- `normal` 是喷焰与导弹方向的基准角。平面贴图、横飞立体翼甲和翼尖都只旋转相对 `normal` 的差角，避免重复倾斜。改翼尖时同步更新各自的 `tip`，下翼取横向尖端，不取下垂的短鳍。
- 两侧各三枚主炮始终留在玩家身旁。炮间开合，导弹从空隙抛出后再追踪。六架独立浮游炮分批出击，回收时保持主翼完整。不要用外派机替换主炮。
- `drone0` 到 `drone315` 绕机身长轴每 45° 一帧。瓷白背甲上的四芒星在侧面收成一道光，翻到晶紫腹甲时露出冰蓝星芯。八帧均为 42 × 30，星芯中心 (15,15)、旋转原点 (19,15)、炮口 (39,15) 始终共线。滚转对照图用约半速展示贴图，机头在屏幕上的朝向另算。
- 六机依次演示左侧交替点射、斜上齐射和绕顶持续锁定。绕顶时以目标为中心走倾斜椭圆，深度决定前后遮挡与近大远小。光束白芯，彩色只沿边缘流动。旧版演出的星之雨仅作节奏参考。

## 像素版推进喷流

[喷焰与持枪后撤对照](Reference/JetComparison.png)使用同帧 FNA 画面。主翼与龙骑兵共用 [PatrolJets](Pixel/PatrolJets.cs.txt)，导弹仍由 [Missiles](Original/Missiles.cs.txt) 单独绘制。

- 每侧三个喷口：中间沿炮轴直喷，上下随翼缝开合。先投影喷口和方向，再沿同一条直线叠加蓝色外焰、冰蓝内焰和白芯。`JetSpread` 调整夹角，`JetRate` 和 `JetPulse` 控制沿轴流动和长度脉动。
- 只有主翼从翼缝的蓝焰中喷出[虹冕单发粒子](../PrismCrown/SwayParticle.cs.txt)。每个喷口每 5 帧发射一颗，各口错峰，常态冰蓝，增推时转为橙色。沿出生帧的喷口轴后移 `SparkSetback`（29 世界像素）。火星在玩家局部坐标中独立减速，全程跟随玩家平移，保留出生时的方向，不随翼片旋转或玩家转身翻面。
- `SparkClearance` 从当前星轴沿翼后方向量取，随透视缩短。收翼时若靠近旧火星，按彩晕包围盒收小整颗，过肩侧转时逐渐隐藏。暗底 2× 看飞行 F0–11 的翼缝、F108 的过肩、F133 和 F242 的左右横飞，再查猪鲨 F594–605 的后撤。运行 `--wings` 时固定翼姿和当前玩家位置，逐像素比较静止与斜向后撤的火星（`jet-idle.png`、`jet-retreat.png`）。
- 复用 [plume.png](Original/art/plume.png) 和 [soft.png](Original/art/soft.png)。喷焰先画，翼甲和角色随后遮挡，翼尖亮光最后合成。像素版不分配旧版的火流图集，也不逐帧生成噪声。

## 独立旧版火焰和时机

[Exhaust.cs.txt](Original/Exhaust.cs.txt) 与 [Scene.cs.txt](Original/Scene.cs.txt) 等文件共同组成独立 FNA 场景。前者拆出了喷焰，依赖后者的绘制辅助函数和时钟。不要把设定图的浅蓝色块画进机体贴图。更换外壳时，从 [Wings.cs.txt](Original/Wings.cs.txt) 的 Wings 方法入手，保留 DrawExhaust 调用和后续翼尖辉光。用新的星形轴、喷口、夹角校准位置，先喷焰、再机体、最后局部高光。

1. InitFlames 初始化固定噪声表与一张 256 × 480 动态纹理。Trails 在每次绘制时先调用一次 Burn，六条火流由帧号决定。Flame 同时服务主翼和外派机，使用 [soft.png](Original/art/soft.png) 的柔光和 [plume.png](Original/art/plume.png) 的拖尾。保留 AlphaBlend 下零 Alpha 的加色光。
2. DrawExhaust 接收世界坐标喷口、左右符号、朝向和开合角。常态保留蓝白焰芯、流动边缘和零星火花。导弹离架时 warm 短促升高，高速时 rush 拉长火流并混入金橙尾迹。尖端火舌在 Wings 中绘制。原版两翼喷口为枢轴水平外移 7 像素，三股流上下偏移 −3、0、3 像素。
3. 旧版的扰动是 CPU 每帧生成后上传。后续优化可按帧号缓存或移到着色器，先保留固定种子、透明混合和同帧可复现性。不要按六架机重复生成整张纹理。

| 参考帧 | 观察点 |
| --- | --- |
| 44 / 57 | 常态蓝焰、点射收拢。翼隙变窄时火焰仍从喷口发出 |
| 96 | 大幅开翼。左右各三枚导弹依次点火，翼根有短促暖光 |
| 181 | 主翼保留，独立浮游炮急停、后坐与换位 |
| 445 | 原版星之雨与侧翼同时开火，检查光束遮挡 |
| 600 / 659 | 高速蓝焰拉长、橙色火舌，随后熄火收束 |

[Scene](Original/Scene.cs.txt) 定义开合曲线、玩家位置和外派轨迹，[Missiles](Original/Missiles.cs.txt) 负责限转追踪，[Battle](Original/Battle.cs.txt) 负责弹道、命中及镜头，[Host](Original/Host.cs.txt) 管理窗口、帧号、导出。原版静态纹理已入库。仅在重做原版素材时需要 Python、NumPy、Pillow 和 [Art.py](Original/Art.py)。要重新生成带音效的 1080p 视频，给 preview.mjs 传 --movie，另需 Python、NumPy 和带 libx264 的 FFmpeg，可用 --python 与 --ffmpeg 指定完整路径。[Sound.py](Original/Sound.py) 默认复现参考录像的混音。后期另做的导弹与加速音效也保留了，可在临时输出目录单独运行 Sound.py --extended 生成另一版 fx.wav。

## 后续接入边界

网页宿主编译 `Pixel` 和 `Original` 的 `.cs.txt`，排除独立 `Host`。网页不加载录像或整段帧序列。[PatrolRig](Pixel/PatrolRig.cs.txt) 读取装配表、姿态和炮口，绘制时只收部件状态。[PatrolBeams](Pixel/PatrolBeams.cs.txt) 中的 `PrismaticBeam` 接收端点、色相与强度。限转追踪、命中和速度线复用旧版源码。

[StarPatrolScene](Pixel/StarPatrolScene.cs.txt) 的片段、移动靶、按帧取样与单独刷新 Bloom 只供预览。统一接入时把 `Scene` 中用到的绘制辅助方法和素材一起迁移，实际玩家朝向、目标、历史轨迹及触发事件取代脚本输入，改用游戏视图和 KL 公共请求时机。固定贴图须按[共用绘制约定](../../../Drawing/VFX_DESIGN.md)预制打包。
