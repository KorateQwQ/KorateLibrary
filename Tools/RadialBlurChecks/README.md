# 径向模糊回归

`CreateRadialBlur` 用世界坐标排队。所有请求随 `PostUpdateProjectiles` 计时，绘制时取当前衰减后 `strength` 绝对值最大的完整请求，等强选较新者。负值保留方向。比较的是技能传入的步长强度，不按迭代次数、离屏距离或屏幕分辨率重新排名。水波和显式调用的 `QuickRadialBlurEffect` 不参加竞争。

`RadialBlurMip` 对已合成的场景做预过滤，不改变公共的 FP32 `SaveScreenRender`。专用缓冲跟随当前场景的格式和尺寸，按需创建并复用，分辨率变化或卸载时释放。原始跨度是 `strength * (iteration - 1)`；限制实际采样数时按跨度重算步长。保留起点原色，其余采样按像素间距选 mip。`DrawRadialBlurFromMip` 供已有成片的独立渲染器直接使用，须先解绑源并在另一目标上开启 Immediate、Opaque、LinearClamp；不要同时再排一次同一效果。低层 `RadialBlurEffect` 仍是无 mip 的旧版，供手动绑定单层纹理的调用方使用。

在 KL 根目录运行：

```powershell
./Tools/RadialBlurChecks/run.ps1
./Tools/RadialBlurChecks/compile.ps1 # 仅修改 FX 后需要
./Tools/RadialBlurChecks/gpu.ps1 -Benchmark
```

`run.ps1` 抽取正式更新、选择与调度方法，替换屏幕绘制计数，检查弱请求、强度交叉、等强、过期、SmoothStep 和独立水波。`gpu.ps1` 隐藏运行 FNA，直接链接 `Drawing/RadialBlurPass.cs` 并加载正式 XNB，检查首绘、不同前置状态、跨度、复用、重建和已有 mip 直接绘制。默认输入为程序生成的线条测试图；`-SceneRoot` 可提供不含径向模糊的 `spire1920.png`、`spire3840.png`、`fire1920.png`、`fire3840.png`、`shard2560.png`、`water1366.png`，分别为 16:9（1366×768 除外）。

输出目录 `.vissandbox/radial-blur-checks/gpu/`。`input/new/old` 是输入绘制、新方案、旧 FP32 保存路径的批次单帧耗时中位数，均含输入与分摊回读；不是游戏整帧或纯 GPU 时间。冰塔素材只比较 KL 通用算法，不包含冰塔独立演出的暗部权重和白屏联动。
