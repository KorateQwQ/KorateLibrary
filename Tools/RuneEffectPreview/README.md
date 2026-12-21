# KL 肉鸽特效预览

双击 [index.html](index.html) 直接观看，默认播放「腐化 · 噬魔虫群」。页面与单文件版都能离线使用。首次检出还没有帧时，双击 [重建预览.cmd](重建预览.cmd)。生成物在 KL 的 .vissandbox/rune-effect-preview/ 下，仅供本机检查，不进入模组包。

## 看演出

- 「特效与演出」切换噬魔虫群、[棱彩 · 黑日](index.html#blackSun) 与铭牌悬浮。噬魔虫群可切换猪鲨、石巨人、毁灭者。黑日从头顶向右贯穿画面，固定照射 2 秒。
- 「镜头」默认 1×，视野为 1920×1024 世界像素。2× 保留首版虫群的 960×512 取景，4× 查看 480×256 的局部。2×、4× 均可拖动画面。切换镜头保留时间和播放速度，切换片段、敌人或演出保留倍率。重置恢复 1×。
- 当前魔力 100、150、200 分别吞噬 20、30、40 点，孵出 2、3、4 只。切换目标、魔力或背景保留时间位置和播放状态。
- 「完整」包含 6 秒虫群和 0.4 秒碎鳞余迹。「轮咬」截取前两轮，可以看到同一只虫横冲穿过目标、掉头、反向回咬。「孵化」「退场」可单独对照。时间从所选片段起点计算，帧号始终从完整演出的第 0 帧起算。
- 空格或点击画面播放、暂停，左右键逐帧，Shift 加左右键跳到相邻扑咬。点击下方扑咬次数也能跳到下一次。R 从片段开头重播，F 切换全屏。

## 重建和检查

在 KL 根目录运行。导帧需要 Node.js、.NET 8 SDK 或兼容 SDK、本机 Terraria 与 tModLoader。默认安装目录为 D:/Steam/steamapps/common。使用其他目录时，给 run.mjs 传入 --tml 和 --content，分别指向 tModLoader 根目录与 Terraria/Content。

~~~powershell
node Tools/RuneEffectPreview/run.mjs --probe
node Tools/RuneEffectPreview/run.mjs
node Tools/RuneEffectPreview/bundle.mjs
node Tools/RuneEffectPreview/check.cjs
~~~

第一条只导出诊断 PNG 到 probe。第二条构建独立 FNA 宿主，导出 frames 下的图集和清单，并生成 [单文件 HTML](../../.vissandbox/rune-effect-preview/肉鸽特效预览.html)。只改网页时可以单独用第三条更新单文件版。最后一条可选，需要 Node 能解析 playwright 包并已安装 Chrome，截图在 checks 下。普通观看无需运行服务、安装 Playwright 或启动游戏。

## 棱彩 · 黑日

[共用特效设计指南](../../Drawing/VFX_DESIGN.md)解释起射、前后分层和退场的设计。[KL Bloom 渲染说明](../../Drawing/BLOOM_RENDERING.md)记录当前管线。运行 `check.cjs` 后，`checks/sun-opening.png` 和 `checks/sun-release.png` 分别展示深色背景下的发射口和残线。更新指南插图时，先确认帧号与取景仍有代表性，再将这两张图复制到本目录的 `Examples`。

[BlackSun.cs.txt](BlackSun.cs.txt) 和 [BlackSun.fx](BlackSun.fx) 只演示 120 帧定向照射。第 0 帧出光，第 2 帧达到闪光峰值，前 6 帧展开，再用 12 帧回落到稳定宽度。束头沿长轴为 73 像素的半椭圆从日缘展开，远端伸到视野外。第 94 帧开始收窄，第 105 帧只剩亮丝，第 107 帧起逐段断开，最后由断口脱落的余烬向外飘散。没有充能、锁敌或伤害逻辑。调整 FX 后，依次运行 `node Tools/RuneEffectPreview/bake.mjs`、`node Tools/RuneEffectPreview/run.mjs` 和 `node Tools/RuneEffectPreview/check.cjs`。

- 冲击环共用一个椭圆，按局部短轴分成前后两弧。日晕、日冕、束边和远弧先用 KL 的 RequestBloom 做五级采样，再覆盖暗芯。近弧和粒子在束芯上方单独做三级泛光，最后覆盖黑色日面。起射的放射纹取自 KL 的 `Burst/144839pgy7wrtr2g79w2g2.png`，冲击环向外扩散，亮带沿光轴前进。
- C# 按出生时间、初速度和飞行时间重建每一颗粒子，再由 SpriteBatch 批量绘制 RunePlaqueParticles 图集。起射的 184 颗粒子分为日缘放射和前向喷射两簇，拖尾长度受已飞过的距离限制，沿束飞行的粒子依次从发射口上下射出，束宽只影响束身。收尾按每段亮丝的长度和断裂时间从两端向内缩短，断口经过粒子的出生位置时才释放它。
- 噪声来自 KL 的 PerlinX，内外两层流纹取 T_Trail73 与 T_VFX_Trail_1，日晕取 T_Circle_03。预览器沿流纹横截面将原图面积平均到 64 行，保留顺轴的细节。[BlackSunSpectrum.png](BlackSunSpectrum.png) 是横向循环采样的 16 色色带。
- 导出时将 KL 后缓冲和场景一同扩至 1440×512，保持玩家落脚点。剔除左侧和上下的透明留白后，每帧 1408×448，每页纵向放 4 帧。普通层和加色层并排保存。两种 HTML 入口都可在地址末尾加 `#blackSun` 直接打开该演出。
- 选中或换背景时，播放器优先显示当前帧，再预合成这一段的 30 页。全部就绪后才开始计时。循环和缩放复用合成结果，像素数据约 289 MiB，切走时释放。这个开销属于 HTML 播放器。

## 单侧撕咬

[BiteWaveMask.png](BiteWaveMask.png) 来自提供的透明底帧图。512×512 像素按 4 列 2 行排列，8 格按从左至右、从上至下播放。每格播放 2 个游戏帧，第 3 格对齐命中。第一只虫在第 65 帧出波，第 69 帧横穿目标，第 105 帧掉头，第 141 帧反向撕咬。选择 100 点魔力、2× 镜头和慢放，较容易跟踪同一只虫。

[BiteWave.cs.txt](BiteWave.cs.txt) 将原图向下伸出的齿尖转向本次冲刺方向。格内原点固定，保留向前突刺和末端碎散。贴图的 RGB 存储亮度，Alpha 保留原始覆盖率。[BiteWave.fx](BiteWave.fx) 的 Impact 按亮度映射黑紫、紫色和淡紫色，输出预乘色。只将这一次单侧撕咬交给 KL 的 RequestBloom。导出时 [bloom.mjs](bloom.mjs) 从当前 KL 源码提取相关绘制方法，使用 KL 的 Bloom.xnb、ReColor.xnb 和绘制请求队列。

通常直接使用附带的灰度 PNG 和编译后的 XNB。仅修改 FX 时需重新编译。转换新素材时指定同样排布的原图，Grayscale 会覆盖 BiteWaveMask.png，并检查每个像素的亮度和透明度。最后重新导出网页。

~~~powershell
node Tools/RuneEffectPreview/bake.mjs
node Tools/RuneEffectPreview/run.mjs --probe --mask "原始帧图.png"
node Tools/RuneEffectPreview/run.mjs
~~~

## 试做范围

[噬魔虫群方案](../../肉鸽系统策划案.md#噬魔虫群接入说明)的轮次尚未定稿。当前以 60 帧每秒、第 69 帧首咬、72 帧一轮试播四轮。每只每轮一次，同一轮内按虫数均匀错开。第 360 帧停止攻击，虫身逐节碎散。调节 [ManaSwarm.cs.txt](ManaSwarm.cs.txt) 的时长、大小、身段、配色和弧线后重新导出。网页使用离线帧，不会跟随游戏进程热重载。

- 噬魂虫直接从本机原版内容读取 DevourerHead、DevourerBody、DevourerTail。每条保留头、三节身体和尾巴。各自从目标上下分路，沿水平方向加速穿过目标，拉开距离后弧线掉头。KL 铭牌粒子图集用于吞魔、拖尾与碎屑。
- [Stage.cs.txt](Stage.cs.txt) 提供暗影套站立玩家、原版猪鲨第一阶段游动帧、石巨人身体与头拳、缩短为九个身节的毁灭者。毁灭者以头部为受击点。猪鲨和毁灭者的位移为演示路线。未模拟 NPC AI、光照、武器触发、转火、伤害结算和联机。
- [Preview.cs.txt](Preview.cs.txt) 复用 KL 的 RunePlaqueVisual.Draw 绘制铭牌悬浮。[Frames.cs.txt](Frames.cs.txt) 用 FNA 离屏绘制并由 tModLoader 自带的 libwebp 导出无损图集。撕咬光晕和悬浮演出中超出覆盖率的颜色分量单独保存，在浏览器加回。静态腐化峡谷由 [landscape.js](landscape.js) 提供。

## 镜头与画幅

1× 时，FNA 动态层以每世界像素一个画布像素居中合成，腐化背景延伸到完整视野。网页仍自适应窗口大小。铭牌悬浮也按物品自身的 1× 导出。虫群沿用原有的体节大小与扑咬时序。切换片段只在 4× 下对准对应片段的观察点，倍率由「镜头」统一控制。

单文件回归用深色背景下第 69 帧的原始图集独立合成参考图，逐像素检查 1×、2× 的原点和缩放。另测 4× 拖动、重置、片段切换、速度与镜头相互独立，以及窄屏时的控件命中。

## 新增效果

在 Preview.Draw 中注册绘制和清单。需要敌人的演出复用 Stage.Targets 与 Stage.At，输出路径为“效果 ID/目标 ID”，独立演出用“效果 ID/idle”。有选项时在末尾加“-选项 ID”。每个组合由 Frames.Export 导出，清单中的宽高、帧数、片段和标记使用相同的参数源。viewer.js 读清单生成选择器和时间轴，bundle.mjs 根据同一清单收集图集。

需要通用后处理时，在 FNA 端复用 KL 当前的 [DrawSystem](../../Drawing/DrawSystem.cs)、LayerDrawRequestSystem 及 [RadialBlurPass](../../Drawing/RadialBlurPass.cs) 对应入口和正式 XNB。网页只合成和播放结果。依赖场景底色的处理要把场景一起送入对应绘制流程。

## 离线验证

每只虫逐轮校验横冲前的位置、虫尾穿出目标外缘、两次撕咬间的单次掉头和下一次命中方向。检查图集各格有内容且边界透明。浏览器另查第 69 帧的轮廓外辉光、两轮标记和第 141 帧的回咬定位。

隐藏窗口 RunOneFrame 重放 9 组虫群共 3456 帧、铭牌 240 帧和黑日 120 帧。检查孵化阈值、体节间距、画面边界、错开轮咬及目标范围。Chrome 验证目录和单文件入口的切换、定位、循环关闭、倍速、平移、全屏和重置，完整解码 338 张图集。检查 1366×768、1920×1080（125%）、3840×2160（200%）及窄屏截图。

黑日另测开播后两秒的真实耗时、图集等待次数、循环复用及预加载中切换演出。在浅色背景下检查最右一列仍有暗芯，并逐帧对比稳定照射时原图中段和右边缘的不透明宽度。深色背景下检查第 10、12 帧前后弧在束芯内的遮挡关系、起射与稳定期的高亮面积、远端粒子到达、细线断口和余烬消散。上述检查仅覆盖 FNA 离线演出与网页。

加入黑日前的 KL 完整构建使用隔离存档，检查 369 个包内条目，未包含预览工具或导出物。未在游戏内运行虫群。
