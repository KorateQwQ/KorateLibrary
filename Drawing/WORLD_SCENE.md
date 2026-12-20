# 世界演出接入

`ModProjectile` 实现 `IWorldScene`。每次正常世界绘制，KL 在 `ModifyScreenPosition` 中检查活动弹幕，先执行 `VisibleTo(Main.LocalPlayer)`，只在可见演出中选最高 `Priority`，同级保持原主镜头。时间由技能维护，不在绘制推进，也不靠 `PreDraw` 续持。离场、失活、打开地图时不锁定演出。不要在 `VisibleTo` 中修改游戏状态。

- `Hidden`：`None` 正常世界；`AllWorld` 直接跳至独立场景，略过世界捕获与世界文字但保留 HUD；`Environment` 取消背景、墙/地形、前后水、瀑布、雨，保留 NPC、玩家、弹幕。其他可按 `WorldDrawMask` 组合。只需隐藏层而不争夺镜头时可订阅 `WorldScene.HideLayers` 返回遮挡集合，卸载时解除订阅。门控针对原版入口，不拦截第三方另挂在 UI 等位置的绘制。
- `NPCs`（含 `AllWorld`）同时隐藏 NPC 随身小血条和 KL 元素异常条，不影响 Boss 大血条或玩家 HUD。实体血条在世界合成结束后绘制，直接读取本帧 `WorldScene.Hidden`，不能用依赖 `inWorld` 的 `Skips`。
- `Camera`：`SceneCamera(世界锚点, 归一化屏幕锚点, 相对缩放)`。不改玩家配置。缩放下限按原版 NPC 额外裁剪边距计算。全环境替换期间原版缓存按正常机位更新，演出机位只影响实体提交。`SuspendEnvironmentCache` 仅在完全隐藏环境时暂停；回场前留出刷新时间。
- `MinimumLight`：NPC 与玩家绘制颜色下限，不向地图添加照明。
- `DrawBackdrop`（替换背景）、`DrawTerrain`（后景 NPC 之后，前景实体之前）、`Composite`（世界绘制末尾，原版滤镜之前）均在无活动批次时调用。每个入口必须结束自己的批次并还原绑定目标；直绘时 KL 提供临时场景 RT。完全接管时只走背景和合成。
- `ComposesRadialBlur` 仅在演出接管最终模糊时启用。用 `DrawSystem.StrongestRadialBlur(out strength)` 比较本帧 KL 最强请求和演出自己的单步强度，只执行一次。`strength * (iterations - 1)` 才是拖影总跨度。演出结束不需要清理别人的请求。

当前 `DoDraw` / `DoDraw_WallsTilesNPCs` 锚点按本地 tML 2026.10 检验。升级 tML 时执行伊蕾娜 `Tools/WinterSpirePreview/logic-check.ps1` 检查两个真实 IL 入口能否安装，并在客户端回归地图、Retro、探测药水、反重力、重叠演出和切镜中断。
