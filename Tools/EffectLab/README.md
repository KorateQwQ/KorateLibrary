# EffectLab · 实时特效实验室

隔离演示一种运动，便于暂停、逐帧和开关 Bloom。通用做法见[战斗特效手册](../../Drawing/VFX_DESIGN.md)。

## 选一个实验

| 查询参数 | 暂停后看什么 | 继续阅读 |
| --- | --- | --- |
| [受击飞散](http://127.0.0.1:53175/?effect=hit)（默认） | 追一颗向左下方飞出的亮芒，看它收短后沿原方向继续飘散。 | [摇曳粒子](#摇曳粒子) |
| [火焰余烬](http://127.0.0.1:53175/?effect=hit&mode=flame) | 追踪火源附近刚亮起的小点，看它随暖流缓缓升起。 | [摇曳粒子](#摇曳粒子) |
| `?effect=strike&frame=19` | 两击相隔 14 个游戏帧。对比第一击已下坠的橙色余烬和新一击的亮芯。 | [SparkStudy 的图集、参数与离线连击](../SparkStudy/README.md) |
| [光线消融 F130](http://127.0.0.1:53175/?effect=line&frame=130) | 虹冕单挂第一发。F129–132 看收细与开口，F135–138 看长段继续断开。 | [光线消融标准](../../Drawing/VFX/Dissolve.md) |
| [打击粒子 F5](http://127.0.0.1:53175/?effect=impact&frame=5) | 从受击点反喷，白芯和外色一起从根部蚀开。切到「消融对照」追一颗。 | [通道与消融](#打击粒子) |
| [火焰喷射 · 完整演出](http://127.0.0.1:53175/?effect=breath) | F104 从球心起射，F116 交接完成，F338 开始收束。 | [完整演出](#完整演出) |
| [仅喷射](http://127.0.0.1:53175/?effect=jet) | F4 看白芯抵达远端，F11 看青焰追上束尖，F234 起看焰流收细、断开。 | [火焰喷射](#火焰喷射) |
| [青焰凝聚](http://127.0.0.1:53175/?effect=gather) | F40 检查四周来流，F46 聚闪，F66 后单看球心。切换分层和斜视保留当前进度。 | [青焰凝聚](#青焰凝聚) |

## 演示入口

双击 [启动特效演示.cmd](启动特效演示.cmd) 打开实时预览。需要 Node.js、.NET 8 SDK 及本机 tModLoader 的 FNA；安装目录可用 `TmlPath` 指定。所有实验只在工具里，读取 KL 现有泛光合成，不接入游戏。

顶部切换独立样例，空格暂停，左右键移动一个细分步。查询参数 `frame` 定位并暂停。

光线沿用[虹冕第一发](../RuneEffectPreview/README.md#虹冕的随机断裂基准)的帧号和原速，直接调用 [BeamBody](../RuneEffectPreview/PrismCrown/LightAttack.cs.txt)，不画镜面、粒子与目标。关闭「KL Bloom」可单看原束身。

## 摇曳粒子

原速每秒 60 帧，一轮约 2 秒。暂停后切换两种运动会保留帧号。

- **受击飞散**（`mode=burst`）从同一命中点向四周迸射。每颗有自己的出射角和初速，`Drag` 控制冲量衰减。减速后沿原方向以 `HitGlide` 为基准继续前进，侧摆始终垂直于自己的出射方向。
- **火焰余烬**（`mode=flame`）持续从火源附近浮起。每颗从静止开始，在 `FlameFadeIn` 帧内渐亮，先随暖流斜向右上方升起，再逐渐显出各自的侧摆和浮速差异。`Wind` 和 `Rise` 决定横移和上浮速度，`Gust` 控制风速起伏。出生时间错开分布在整轮中，跨过 F122 时仍在空中的粒子继续飘移。

两版共用 [Scene.cs.txt](Scene.cs.txt) 中的 `LiftFrames`（漂移渐入）、`Sway`（侧摆速度）与 `TurnFrames`（基准周期）。细芒朝向取最近 `Exposure` 的真实位移。

火焰复用 [StrikeSparks.png](Assets/StrikeSparks.png) 的两层遮罩。出生时按 `FlameStreakShare` 选出细芒，用上半张的尖梭形，长短与粗细分别由 `FlameStreakLength` 和 `FlameStreakWidth` 控制。其余粒子用下半张的柔边光斑，按 `FlameDotSize` 等比缩放成星点。两类在整个寿命内保持各自的轮廓，调整长度不改变飘移速度。受击版继续与[虹冕单发的喷射型粒子](../RuneEffectPreview/README.md#虹冕单发的喷射型粒子)共用 `Filament.png`。

`check.cjs` 追踪单颗的漂移方向和急转次数，检查受击散布与暂停切换。火焰另查出生后 5 帧的位移、跨循环的相邻帧差异，以及关闭 Bloom 后在六个时刻能否同时分辨细芒和星点。

## 完整演出

「火焰喷射」默认播放 `?effect=breath`。同一入口的「仅凝聚」「仅喷射」保留各自的局部帧号。完整演出从四周聚能，凝核后镜头平移，为射线留出空间。`Scene` 在起射前锁定同一个喷口，`FlameGather.Fire` 是喷射局部 F0；接下来的 12 帧中球心、暗烟与青焰继续播放，白芯画在上面，两段共用一次 Bloom 合成。没有插入空帧，也不依赖导出视频。

从 KL 根目录运行 `node Tools/EffectLab/start.mjs`，再运行 `node Tools/EffectLab/check_breath.cjs --export`。检查完整循环、单段切换、浅底与 Bloom、起射前后每 1/4 帧的喷口和束身，以及停供清空。导出目录为 `.vissandbox/effect-lab/breath`。

## 青焰凝聚

参考录屏的相对节奏，按可组合的模型、材质和粒子重建，不读取视频或外部游戏素材。仅凝聚时的末尾留白不进入完整演出。

[球心近看](http://127.0.0.1:53175/?effect=gather&layer=smoke&bg=light&frame=78)用同一模型放大绘制。`layer=core / shadow / flame / smoke` 逐层增加蓝球、暗壳、青焰和外烟；`view=oblique` 切到斜视。`bg=light` 在 FNA 合成前铺浅底，保留烟尘对底色的遮挡。暂停看同帧，再用 0.25× 看纹理从右下圆头向左上开口移动。

- [FlameGather.cs.txt](FlameGather.cs.txt)：`Inclination` 为胶囊朝向。`Shadow`、`Flame`、`Smoke` 分别设置直段长度、根部半径、末端半径和回流速度，单位为基准球半径和秒。`Vanes`、`Twist` 和 `PhaseLag` 控制四周薄面的数量、弯曲与到达时间差。
- [FlameGather.fx](Assets/FlameGather.fx)：`CapVS` 将规则网格卷成半胶囊，以子午线弧长采样。`CapPS` 用不同速度和阈值处理三层。`Wind` 在不同轨道平面上弯曲光带，按投影深度分到球体前后。亮部、暗部和烟层在同一次 KL Bloom 前合成。噪声复用 `JetFlow.png`。

从 KL 根目录执行，`--export` 额外保存黑底侧视、斜视和浅底火核特写至 `.vissandbox/effect-lab/gather`。检查两轮播放、暂停跳转、分层差异、四个象限来流、Bloom 切换和清空帧。特写比较 F78 和 F81 的亮焰和远烟位移。

```powershell
node Tools/RuneEffectPreview/bake.mjs --gather
node Tools/EffectLab/start.mjs
node Tools/EffectLab/check_gather.cjs --export
```

## 火焰喷射

[完整演出 F146 · 浅底](http://127.0.0.1:53175/?effect=breath&bg=light&frame=146)和[仅喷射 F42](http://127.0.0.1:53175/?effect=jet&frame=42)使用相同的 [FlameJet](FlameJet.cs.txt) 和 [Shader](Assets/FlameJet.fx)，取景不同。起射后喷口和朝向固定，青焰从根部向前流动，远端自由散开。

起射按 2026-12-29 21-41-33 的原速录屏校正，略去前导镜头。约 9.277 秒首次看到宽的粉白束头，9.427 秒已收成细芯，期间青焰从两侧露出。以 60 fps 的 F2 与 F11 对应这两个采样点。`Reach` 控制白芯伸展，`FrontDelay` 和 `Sustain` 控制青焰前沿。

`JetPS` 用 [JetFlow.png](Assets/JetFlow.png) 的三通道周期噪声绘制靛紫外焰和青色内焰，`MantleSpeed` 与 `CoreSpeed` 分别控制流速。`DrawLips` 叠加短焰舌，`OpeningFlash` 在 F15 前覆盖束心。`Release` 后先收细截面，再按固定空间位置断开。仅喷射的末帧是 F271，完整演出为 F375。

从 KL 根目录运行。前两行按需重建贴图（Pillow）和 FX。回归使用 Playwright 与 Chrome，检查白芯覆盖、喷口位置、青焰颜色与末帧清空。去掉 `--export` 只取关键帧。

```powershell
python Tools/EffectLab/bake_jet.py
node Tools/RuneEffectPreview/bake.mjs --jet
node Tools/EffectLab/start.mjs
node Tools/EffectLab/check_jet.cjs --export
ffmpeg -y -framerate 60 -i .vissandbox/effect-lab/jet/f%03d.png -frames:v 272 -an -c:v libx264 -crf 14 -pix_fmt yuv420p -movflags +faststart .vissandbox/effect-lab/jet/FlameJet.mp4
```

## 打击粒子

![打击粒子，FNA 实际导帧，半速依次演示命中、落雷、喷口。](Examples/impact.gif)

对照输入 GIF（从 0 计）：F28–49 白色长刺分向张开，F50–56 靠近命中点的一端先开口，F59–65 留下仍在外移的断尖。本例只画尖刺，不叠入射线、黑色放射纹、伤害数字或镜头运动。这里的时间轴是单独安排的，不是对原作引擎帧率的推断。

- [命中反喷](http://127.0.0.1:53175/?effect=impact) 取攻击反方向，向左散开；[落雷反喷](http://127.0.0.1:53175/?effect=impact&mode=lightning&color=009aff) 将同一扇面转向上方；[喷口前射](http://127.0.0.1:53175/?effect=impact&mode=muzzle&color=ff6708) 向右，窄扇面、长主刺。外色可改，白芯不随之染色。
- F5 看主刺刚拉开，F8–14 看缺口，F17 看残尖。F28 从同一点换种子再来一簇。[单颗](http://127.0.0.1:53175/?effect=impact&view=single&frame=9) 只画同一组里的第一颗，暂停、后退、换外色不会重抽。下拉框可锁定任一轮廓或换回原创图集。
- [消融对照 F14](http://127.0.0.1:53175/?effect=impact&view=compare&texture=08b&frame=14) 左边是实际采样的消失顺序，暗处先退，青线标出当前阈值；右边是同一颗的成图。左边不参与 Bloom。可按方向键每次移动 0.25 帧。

![同一颗 08.B，切口从右侧根部向左侧尖端推进。](Examples/impact-clock.png)

### 原图通道与试切

[Streak](Assets/Streak) 只保留用户提供的四张《崩坏：星穹铁道》3.7 贴图原文件，限工具实验，游戏不加载。下表是观察和本例选择，**不是对原作 Shader 绑定的确认**。启动、绘制和重建图集都不依赖外部素材盘。

| 原图 | 能观察到什么 | 本例用途 |
| --- | --- | --- |
| `Eff_Streak_08.png` | G 是多叉剪影，B 是长三角侧刺。R 在 G 内部大致从左向右变暗，直接提高阈值会先丢尖端，反转后切面又太平。 | G 和 B 分别做两颗可抽选的轮廓，不把 RGB 当最终颜色。 |
| `Eff_Streak_08_05.png` | G 的分叉较少、形状更利落。 | 第三种轮廓。 |
| `Eff_Streak_520.png` | G 是完整外形，R 在轮廓内从根向尖逐渐变亮，等亮度线有折角和凹口。 | G 作第四种轮廓，R 参与四种轮廓的消融。 |
| `Eff_Streak_06_ds.png` | RGB 全白，A 才是窄条起伏。后缀本身不能确认原始用途。 | 将长轴对齐飞行方向，用 A 扰动消融边界，不直接乘整颗的透明度。 |

在原始像素值 128 处分割，`08.B` 与 `515.A` 的轮廓交并比为 99.96%，`08.G` 与 `508.A` 为 99.43%。`512` 则能直接拆出填充、描边和网点。它们不像常规 RGB 法线图。对照脚本也按 `2 × RGB − 1` 检查向量长度与 Z 正负，这个检验**不能排除双通道法线、特殊编码或另外的用途**。仅凭蓝紫色不能断言 `15_2` 是法线图，也不能从贴图证明原作使用了哪种面片。

### 复现

运行时只读两张已烘焙图集和一个 [Shader](Assets/ImpactSpikes.fx)。图集每行一颗，**烘焙后的 R** 是有符号轮廓距离，**G/B** 是两种消融先后，不等同于原图的通道语义。Streak 版将 `520.R`、沿程坐标和局部缺口合成，再用 `06_ds.A` 产生两组变化。[粒子实例](ImpactSpikes.cs.txt) 在出生时固定行号、翻转、混合权重、射程和寿命。阈值随年龄推进，白芯与外缘共用同一处缺口。轮廓与消融各自计算像素宽度，避免细尖退场时轮廓外出现虚线。

以下从 KL 根目录运行。烘焙和诊断需 Pillow，Streak 还需 NumPy；编译 Shader 复用 KL 的 XNA 工具链。最后一行是可选的完整素材库横向分析，只在 `.vissandbox/effect-lab/streaks/` 保存拆色与阈值对照。

```powershell
python Tools/EffectLab/bake_streaks.py
python Tools/EffectLab/bake_impact.py
node Tools/RuneEffectPreview/bake.mjs --impact
node Tools/EffectLab/start.mjs
node Tools/EffectLab/check.cjs --export
python Tools/EffectLab/impact_examples.py
python Tools/EffectLab/inspect_streaks.py 'E:\特效资源\星穹铁道3.7贴图'
```

## 复查

在 KL 根目录执行。宿主只监听本机，关闭全部页面后空闲 30 分钟退出。修改 C# 后重新执行启动命令并刷新页面。

```powershell
node Tools/EffectLab/start.mjs
node Tools/EffectLab/check.cjs             # 需要 Playwright 与 Chrome
node Tools/EffectLab/check.cjs --export    # 可选：1×、60 fps 对照序列
node Tools/EffectLab/start.mjs --stop
```

导帧、截图和粒子轨迹叠图 `traces.png` 放在 `.vissandbox/effect-lab/tail/`，页面不读图序列。`python Tools/EffectLab/bake.py` 可用 Pillow 重建预览遮罩 `Assets/Filament.png`。橙色图集由 `python Tools/SparkStudy/study.py --bake` 重建。
