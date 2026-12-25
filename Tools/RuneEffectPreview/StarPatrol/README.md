# 巡星 · 像素兵装与动态喷焰

[像素设定图](Reference/PixelDesign.png)定造型、配色和攻击方位。[旧版演出录像](Reference/Timing.mp4)定火焰、动作和节奏。两者分开保存。当前独立预览仍使用旧版机体，尚未合成像素版，也未注册到 HTML 或游戏。

## 另一台电脑从这里开始

双击本目录的 [Preview.cmd](Preview.cmd) 可回放 11 秒原演出。空格暂停，方向键逐帧，S 切换四分之一速，R 重播，1 和 2 分段循环，0 播放全段，Esc 退出。实时窗口无声，录像有声，960 × 540，60 帧/秒。精确比对用下面的 1080p 导帧命令。

在 KL 根目录运行。只画像素部件时，直接打开 [parts.png](Pixel/parts.png) 和 [标注](Pixel/parts.json) 即可。重烘焙与检查用 Node.js 22.2+，不需要安装 npm 包。

~~~powershell
node Tools/RuneEffectPreview/StarPatrol/Pixel/bake.mjs --check
node Tools/RuneEffectPreview/StarPatrol/preview.mjs --check
node Tools/RuneEffectPreview/StarPatrol/preview.mjs --frames 44,57,96,181,445,600,659
~~~

独立预览在 Windows 上用 .NET 8 SDK 或兼容 SDK、.NET 8 运行时、本机 tModLoader 的 FNA 和原版 Terraria 暗影套装。默认从 D:/Steam/steamapps/common 读取，其他位置给 preview.mjs 加 --tml 和 --content，分别指向 tModLoader 根目录与 Terraria/Content。也支持 TmlPath 和 TERRARIA_CONTENT 环境变量。构建、导帧及电影输出都在 KL/.vissandbox/star-patrol/，首次运行自动生成。--check 核对图集、导弹落点、光弹及脉冲数、机位和七个关键帧的导出。

## 像素版起点

![主翼、独立龙骑兵及攻击方位](Reference/PixelDesign.png)

- [parts.source.json](Pixel/parts.source.json) 是可直接改的调色板和逐行像素源。每个字符占 2 × 2 世界像素，句点透明。修改后运行 node Tools/RuneEffectPreview/StarPatrol/Pixel/bake.mjs 更新 PNG 和 JSON。只改 PNG 会被重烘焙覆盖。
- [parts.json](Pixel/parts.json) 中 rect 为图集左上角起算的 x、y、宽、高。origin、muzzle、nose、exhaust 均从各自源矩形左上角起算，已转换为像素。PNG 为 264 × 112 的 RGBA 图，透明像素全零，其余像素不透明，未压缩约 116 KiB。像素层建议用 PointClamp，火焰层沿用 LinearClamp。
- [poses.json](Pixel/poses.json) 提供右侧主翼的装配起点。星形轴相对玩家中心偏移 (36, −4)，长炮上下复用，下炮缩至 81%。本地朝向为右，顺时针角度转弧度后绕 origin 旋转。左翼将装好的一侧水平镜像。wingGuide 仅供对照，保留设定稿手修的轮廓，已剔除喷焰。装配参数与图集均为开发起点，尚未做游戏内对位。
- 两侧各三枚主炮始终留在玩家身旁。炮间开合，导弹从空隙抛出后再追踪。六架独立浮游炮分批出击，回收时保持主翼完整。不要用外派机替换主炮。
- drone0 到 drone315 表示绕机身长轴每 45° 一帧，0° 白背、90° 侧面、180° 紫腹。八帧均为 42 × 30，原点 (19,15)，炮口 (39,15)。按滚转角选图，机头在屏幕上的朝向另算。以目标为中心走倾斜椭圆，深度决定前后遮挡与近大远小。先用贴图试左侧交替点射、斜上齐射、绕顶持续锁定。光束白芯，彩色只沿边缘流动。旧版演出的星之雨保留作节奏参考，未实现新三段动作。

## 保留原版火焰和时机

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

当前所有 C# 源文件都在 Original 子目录，以 .cs.txt 结尾。只由独立工程显式编译，现有网页宿主的顶层通配符不会收录。后续接入时参考[实时预览](../README.md)与[共用绘制约定](../../../Drawing/VFX_DESIGN.md)。拆出由帧号、位置、角度和轨迹驱动的绘制层，再给 [Live](../Live.cs.txt) 注册片段。独立 Host 的入口和移动靶留在工具目录。无需把录像或整段帧序列放进网页。
