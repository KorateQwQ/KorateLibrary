# KL 肉鸽特效预览

双击 [启动实时预览.cmd](启动实时预览.cmd)，浏览器会打开[本机预览](http://127.0.0.1:53174/)，默认播放「腐化 · 噬魔虫群」。右下角显示「FNA 实时渲染」与每秒实际更新的画面数。也可以直接看[黑日](http://127.0.0.1:53174/#blackSun)。

直接打开[棱彩 · 巡星](http://127.0.0.1:53174/#starPatrol)。建议用 2× 看完整编队，4× 分看主翼、点射、齐射、绕顶和推进。[设定图与复现](StarPatrol/README.md)保留白紫像素部件、浮游炮翻滚图集和独立旧版演出。

[巡星 · 飞行](http://127.0.0.1:53174/#starPatrolFlight) 单独演示翅膀移动，不带武器和靶。2× 看起降路径，4× 自动跟随玩家，拖动可调整跟随位置。

[棱彩 · 虹冕](http://127.0.0.1:53174/#prismCrown) 是法师毕业铭牌的动态设计稿。展翼、单挂、折光、折射、雪崩和串联共用一条时间轴。1× 看全场，2× 看圆镜至主门的光路，4× 检查镜面。

[棱彩 · 万仞](http://127.0.0.1:53174/#swordCourt) 是战士毕业棱彩的御剑设计稿。直达链接以 2× 开场；4× 跟随角色与锁定点，适合看护手、上下穿刺和终斩错位。[节奏与检查方法](#棱彩--万仞)

## 实时预览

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
- 「镜头」默认 1×，视野为 1920×1024 世界像素。2× 保留首版虫群的 960×512 取景，4× 查看 480×256 的局部。2×、4× 均可拖动画面。切换镜头保留时间和播放速度，切换片段、敌人或演出保留倍率。重置恢复 1×。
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

第一条只导出诊断 PNG 到 probe。第二条构建独立 FNA 宿主，导出 frames 下的图集和清单，并生成 [单文件 HTML](../../.vissandbox/rune-effect-preview/肉鸽特效预览.html)。只改网页时可以单独用第三条更新单文件版。最后一条可选，需要 Node 能解析 playwright 包并已安装 Chrome，截图在 checks 下。离线观看无需运行服务、安装 Playwright 或启动游戏。

## 棱彩 · 万仞

名字暂定。只有[本机实时预览](http://127.0.0.1:53174/#swordCourt)，未注册正式铭牌、伤害或飞行能力。十把剑在背后一侧排成单翼，脚下另有一把，只读已有的飞行状态。[直接循环剑阵](http://127.0.0.1:53174/?shot=剑阵#swordCourt)以 1× 全景开场。直接选片段时仍从完整排程还原现场，2× 看位置关系，4× 跟拍，空格暂停后用左右键检查连续帧。

| 片段 | 观察位置（60 帧/秒，帧号从 0 开始） |
| --- | --- |
| 剑翼、御剑 | 0 帧看背侧五长五短交错的剑羽，60 帧起飞，103 帧看脚下剑和两缕尾迹；背剑离体后继续踏剑。 |
| 天坠 | 150 帧起每 5 帧一把。首剑向上加速，159 帧完全离开上沿，在目标上方从画外切入，168 帧刺穿，护手后的长尾沿剑轴收尖。出击和贯穿不淡出；185–195 帧在背后的剑翼位置渐显，不从下沿回飞。 |
| 穿斩 | 战斗第 5 秒（450 帧）起，每 7 帧一剑从背后出击。近侧短弧直切，远侧分上下两路绕入。491–529 帧看各方位交错围斩；启动检查以命中前 3 帧的剑尖位置核对整轮来向。突进 10 帧，每刀 14 帧，两刀之间顺势转弯 9 帧。首剑 467、490 帧命中，497–517 帧沿弧线飞回移动中的翼位。末剑看 560–580 帧。剑身全程可见，中途失去目标也从当前位置飞回。十剑共 20 刀，580 帧续接天坠。[刀面](SwordCourt/Crescent.cs.txt)前宽后尖，换向与回飞不画弹道。 |
| 聚剑下劈 | 750 帧十剑升空，765 帧从画外聚束入场，771–779 帧向上回提。四帧加速劈下，783 帧命中，继续沿竖痕下冲，逐帧减速，791 帧在痕底刹停。竖痕长 871 px，下端固定，上端用 21 帧向下收短 20%，截面用 24 帧收细至零。两者从命中起按二次缓出先快后慢，795 帧剩 1/4 宽，不淡出。 |
| 旋转展开 | 791–825 帧从痕底抬升，剑尖朝下，边旋转边向外散开。808 帧走到一半，825 帧达到完整半径。阵位每帧逆时针转 1.5°，出击时空位继续转，回剑追上自己的阵位。 |
| 剑阵追斩 | 852 帧首剑转向，860–868 帧反抽，871 帧命中，876 帧到裂口末端。877–888 帧剑尖和护手沿原刀痕直冲减速，889 帧才开始侧转。十剑依次接刀，前一剑仍在前冲时下一剑已切入。看 903–914 帧靶折返：[阵位随靶，剑离阵追击](SwordCourt/CourtMotion.cs.txt)，过靶后剑的惯性段和[裂口、回锋、碎光](SwordCourt/Severance.cs.txt)不再被阵位拖走。 |
| 连斩衔接与终斩 | 925、931、938、945 帧看第 9 至 12 刀连续命中，952、958、963 帧逐渐加密。主剑在上一刀出刃时完成反抽，971 帧命中，976 帧裂口完全展开。977–988 帧主剑沿裂口向右上方冲出，989 帧起绕下转身；裂口只收细、褪色，两端不回缩。 |
| 收阵与归翼 | 1012 帧主剑回阵，十剑从各自阵位沿穿斩的返航弧线飞回，1022 帧看回飞中段，1032 帧贴合移动中的背翼。全程只画剑本体，不交叉淡入淡出。 |
| 完整 | 两招同时到期先开阵，1033 帧补穿斩。下一轮在 1050 帧到期，首剑归翼后于 1100 帧出击，后排仍走完上一轮的双斩和回飞。冷却仍从到期帧算。1230 帧停攻，1268 帧落地。 |

[战斗状态](SwordCourt/SwordDance.cs.txt)按完整取景高度确定天坠行程，逐拍接收角色、朝向、飞行标记和可空目标中心；[演示宿主](SwordCourt/CourtScene.cs.txt)负责假靶、轨迹、回放、贴图预乘和 KL 合成。正式接入时替换演示输入，对应目标的前后分别画[远近半阵](SwordCourt/Severance.cs.txt)，按实际目标帧、翻转和变换适配[裂面折射](SwordCourt/Refraction.cs.txt)。普通剑光、踏剑与近阵共享一次 Bloom，角色最后绘制。[银白剑母版](SwordCourt/Blade.svg)、[楔形刀面、白锋与晶面折光](SwordCourt/Sweep.svg)由[生成器](SwordCourt/bake.py)烘焙为 [Glass.png](SwordCourt/Glass.png)（1024×1024 直通 RGBA），不含演出序列。[参考图](SwordCourt/Reference/)中 12、13 是刀光参考，16、17 只参考分层和楔形映射，18 是旧版粗尾反例。

在 KL 根目录运行。只有改剑图或光学截面时才需第一条（Pillow、resvg_py）。服务启动检查出剑次序、双斩折角、移动归翼、中断收剑、穿靶、同拍优先级和脚下剑。剑阵另测贯穿刹车、抬升时的实际阵心与半径、全程公转、逐剑反抽、直冲减速、剑尖和护手相对刀痕的侧移与剑身转角、回飞朝向、高速折返和逐拍瞬移。首剑突进至终斩完全展开之间，每帧必须有剑在突进或切割，不把蓄力、惯性、回飞和残光算作接刀。最后一条用 Chrome 和 Playwright 测实际网页，检查片段直达、停帧、切换、原速显示、边缘截断和倒放一致性。只留静态 PNG，输出到 `.vissandbox/sword-court/checks/`。可用 `--dark`、`--light` 或 `--frames=783,787,791,808,825,892,1012,1022,1032` 对照。`--dark` 另存[六格静态对照](../../.vissandbox/sword-court/万仞-关键帧.png)。

~~~powershell
python -B Tools/RuneEffectPreview/SwordCourt/bake.py
node Tools/RuneEffectPreview/start.mjs
node Tools/RuneEffectPreview/SwordCourt/check.cjs --play
~~~

## 棱彩 · 虹冕

[展翼与回收慢放](PrismCrown/Reference/WingSweep.gif) · [第 67、72、76 帧对照](PrismCrown/Reference/WingSweep.png)。左侧为原版，右侧为曲面光羽。[光翼](PrismCrown/PrismLight.cs.txt)的上羽、下羽与游羽分别控制转角、侧倾和弧深，六条收尖羽棱使用原图集的线条横截面。过肩时不再随投影宽度淡出。完全展开和横飞收定沿用原来的羽纹、透明度和投影。

`node Tools/RuneEffectPreview/check.cjs --live --fan` 也检查展翼原速播放、71–74 与 1264–1267 帧的远翼覆盖和反向定位。在实时预览运行时，`node Tools/RuneEffectPreview/PrismCrown/share.mjs --wings` 用 FFmpeg 按原生像素截取 0–104 帧及最后 61 帧，依次保存到 `.vissandbox/prism-crown/wings/`，加 `--light` 检查浅底。连续帧仅供对照，不参与网页播放。

旧的[折射链接](http://127.0.0.1:53174/#prismFan)直接选中虹冕的折射片段，不再注册第二个演出。下表使用完整时间轴的帧号。`share.mjs --fan` 单独导出折射时仍使用片段内帧号。

虹冕使用 1920×1024 的完整画幅。旧版仅渲染中央 960×512，即使加长光束也会在内框截断。用 `node Tools/RuneEffectPreview/check.cjs --live --fan` 检查单入口、片段切换、原速播放、回看一致性及 1× 第 525 帧的六处出屏亮区。

[多边形镜面](PrismCrown/PolygonLens.cs.txt) 复用折光双门的玻璃、花边、光瞳和双层游弧。[光锥与入射圆镜](PrismCrown/RefractionFan.cs.txt) 读取光路快照和年龄；[折射片段](PrismCrown/FanScene.cs.txt) 提供五个移动靶。启动实时服务后用 `node Tools/RuneEffectPreview/PrismCrown/share.mjs --fan --movie --valley` 导出折射到 `.vissandbox/prism-fan/share/`。

只在预览里模拟武器命中、暴击及积雪，不替换黑日，不接入正式装备、伤害或触发。暗影套、红宝石法杖和腐化敌群按原版尺寸绘制。光翼只属于玩家。背环显示积雪和触发闪光，单挂在命中时取一次玩家位置。镜面自行出光，不需要法杖或背环向它供光。

| 片段 | 检查重点 |
| --- | --- |
| 展翼、单挂 | 玩家起飞、横移、制动。第 118、154、190 帧命中后在身后上方开镜。第 123 帧第一发穿过两靶向画外延伸，130 帧起断成多段，碎粒离轴。 |
| 折光 | 第 234 帧暴击，[双门](PrismCrown/RefractionGate.cs.txt)跟随目标反向加速旋转。第 263 帧左右外侧小圆镜同时向内射出细光，各前进 82 px，266 帧穿门后放大为粗光柱，279 帧起断裂。第二次暴击在 336 帧。 |
| 折射 | 第 469 帧背镜起射，472 帧穿三角门，483 帧开始分束，542 帧完全展开，604 帧保持开度断光。515、525、536 帧对照旋转，525–528 帧看亮带沿白芯向外移动。 |
| 雪崩 | 第 812 帧积满八层，玩家身旁展开一扇五边门。824 帧圆镜射入，828–882 帧连续喷出 149 枚飞弹。68° 扇面内分区取角，直飞 5–7 帧再逐帧追踪[猪鲨](PrismCrown/FishronChase.cs.txt)。844、856、868 帧对照上冲、俯冲和折返。 |
| 串联 | 第 1094 帧暴击并积满，1126 帧双门爆发，1139 帧断光时接上身旁的五边门，至 1204 帧连续喷出 238 枚飞弹，猪鲨反向冲刺。 |

三角门、五边门和双门都使用 `CrownBeam.MirrorGap`。固定主门与出射轴，只缩短圆镜入射段。雪崩每十枚匀去一枚，不缩短齐射时间；启动检查逐发核对命中位置、猪鲨纵移和余波回收。

[场景](PrismCrown/CrownScene.cs.txt)模拟战斗、移动靶和跳帧重放，启动时检查两靶贯穿、连暴分离、积雪、镜距、出镜扇面、直飞后 180° 折返、两组追踪命中及余波回收。[触发与快照](PrismCrown/CrownResponse.cs.txt)保存每次出光的世界坐标；[镜阵](PrismCrown/PrismField.cs.txt)为[光路](PrismCrown/OpticalRoute.cs.txt)和[飞弹与光柱](PrismCrown/LightAttack.cs.txt)提供相同的镜位和出弹点。[断光](PrismCrown/LightFracture.cs.txt)作用于贯穿束、双镜光柱和命中时冻结的折线拖尾。与[镜面与光翼](PrismCrown/PrismLight.cs.txt)共用[透明图集](PrismCrown/Optics.png)，一次 KL Bloom 合成后再画玩家。改图集时在 KL 根目录运行 `python -B Tools/RuneEffectPreview/PrismCrown/atlas.py`（Pillow、resvg_py），再重启实时预览。旧 `design.py` 只重建早期像素稿；[旧光路演示](PrismCrown/Reference/PrismCrown.mp4)仅作对照。

在实时服务运行时用 Node 24 和 FFmpeg 导出对照（不驱动浏览器）。输出在 `.vissandbox/prism-crown/share/`，默认六帧分别对应六个片段。`--light` 换浅色底，`--valley` 复用网页腐化布景（需能加载 `skia-canvas`），`--detail` 放大中央 2× 取景，`--frames 264,265,266,267` 指定连续帧。`--port`、`--ffmpeg` 可指定本机端口及编码器路径。

~~~powershell
node Tools/RuneEffectPreview/PrismCrown/share.mjs
node Tools/RuneEffectPreview/PrismCrown/share.mjs --movie --valley
node Tools/RuneEffectPreview/PrismCrown/share.mjs --review --valley
~~~

## 棱彩 · 黑日

[共用特效设计指南](../../Drawing/VFX_DESIGN.md)解释起射、前后分层和退场的设计。[KL Bloom 渲染说明](../../Drawing/BLOOM_RENDERING.md)记录当前管线。运行 `check.cjs` 后，`checks/sun-opening.png` 和 `checks/sun-release.png` 分别展示深色背景下的发射口和残线。更新指南插图时，先确认帧号与取景仍有代表性，再将这两张图复制到本目录的 `Examples`。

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

在 Preview.Draw 中注册绘制和清单。需要敌人的演出复用 Stage.Targets 与 Stage.At，输出路径为“效果 ID/目标 ID”，独立演出用“效果 ID/idle”。有选项时在末尾加“-选项 ID”。每个组合由 Register 交给 Live.Add 实时绘制或 Frames.Export 离线导出。清单中的宽高、帧数、片段和标记使用相同的参数源。viewer.js 读清单生成选择器和时间轴，bundle.mjs 根据同一清单收集图集。

需要通用后处理时，在 FNA 端复用 KL 当前的 [DrawSystem](../../Drawing/DrawSystem.cs)、LayerDrawRequestSystem 及 [RadialBlurPass](../../Drawing/RadialBlurPass.cs) 对应入口和正式 XNB。网页只合成和播放结果。依赖场景底色的处理要把场景一起送入对应绘制流程。

## 离线验证

每只虫逐轮校验横冲前的位置、虫尾穿出目标外缘、两次撕咬间的单次掉头和下一次命中方向。检查图集各格有内容且边界透明。浏览器另查第 69 帧的轮廓外辉光、两轮标记和第 141 帧的回咬定位。

隐藏窗口 RunOneFrame 重放 9 组虫群共 3456 帧、铭牌 240 帧和黑日 156 帧。检查孵化阈值、体节间距、画面边界、错开轮咬及目标范围。Chrome 验证目录和单文件入口的切换、定位、循环关闭、倍速、平移、全屏和重置，完整解码 347 张图集。检查 1366×768、1920×1080（125%）、3840×2160（200%）及窄屏截图。

黑日另测完整一轮的真实耗时、图集等待次数、循环复用及预加载中切换演出。在浅色背景下检查最右一列仍有暗芯，并逐帧对比稳定照射时原图中段和右边缘的不透明宽度。深色背景下检查第 10、12 帧前后弧在束芯内的遮挡关系、起射与稳定期的高亮面积、远端粒子到达、细线断口和余烬消散。第 103～105 帧采样光轴两侧，确认连续三帧都有更多亮点飘离。比较第 119、123、130 帧亮芯到光轴的平均距离，检查第 123 帧的亮芯长宽比，以及最后一帧是否完全清空。上述检查仅覆盖 FNA 离线演出与网页。

加入黑日前的 KL 完整构建使用隔离存档，检查 369 个包内条目，未包含预览工具或导出物。未在游戏内运行虫群。
