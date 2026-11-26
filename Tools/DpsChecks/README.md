# Debug DPS 面板

正式实现位于 `Diagnostics/Dps`，全部由 `#if DEBUG` 包围。仅 SDK 的 Debug 构建包含面板、F8 快捷键和伤害采集；Release 程序集不包含这些类型。游戏内普通编译未必定义 `DEBUG`，需要使用下列 Debug 构建入口。

## 使用

- 进入世界后按 **F8** 开关，可在控制设置中重绑“伤害分析（Debug）”。首次打开开始采集，隐藏窗口继续采集。
- 默认勾选“仅统计 Boss 伤害”；全部目标与 Boss 两本账同时保存，筛选可随时切换。
- 标题区域拖动；列表用滚轮滚动或底部箭头翻页。暂停冻结采集和统计时间，清空同时重置两本账。重新进入世界清空记录。
- 本地玩家参与击杀的 Boss 发放奖励后自动暂停，保留结算数值；继续测试时点“继续”，需要新一轮数据时先清空。
- 按伤害降序列出弹幕/近战物品类型、命中次数、伤害、平均 DPS 和占比。同名弹幕以类型 ID 与模组内部名区分；悬停显示完整来源与精确伤害/命中数。大数显示 `M` / `B`（百万 / 十亿），汇总卡片悬停显示精确总伤害与平均 DPS。

## 统计口径和边界

仅在本地玩家的 `ModPlayer.OnHitNPCWithProj` / `OnHitNPCWithItem` 中记录一次 `damageDone`。服务器、其他玩家、友方 NPC、零/负伤害和暂停状态不采集。不以弹幕基础攻击力或未结算的伤害估算。

每本账从首次有效命中开始计时，平均 DPS = 累计伤害 / 录制期间经过的游戏时间；战斗中未命中的间隔继续计时。单机 Boss 奖励结算复用 `KLGameStateManager.OnBossLoot`，`killers` 包含本地玩家时请求暂停，两种筛选都生效。事件发生在 `StrikeNPC` 内，早于最后一击的 `OnHit`，因此在 `PostUpdateEverything` 再执行暂停，既计入最后一击，也不增加空闲 tick。不会根据某个体节的 `active` 状态另行猜测结算；部位死亡未触发奖励事件时继续记录。游戏暂停和手动暂停不推进。统计采用游戏更新时钟，这属于战斗数据；没有使用绘制次数或 UI 动画时间。两种筛选可能有不同的首次命中时间。

Boss 判定依次检查 `boss`、tML 的 `ShouldBeCountedAsBoss`、原版独立部位、显式补充注册和可选的 Boss Checklist Boss 条目，并沿 `realLife` 查找共享生命主体。支持主体索引 0、死亡回调后的 inactive 主体、非法索引/循环防护；Eater 分裂后的身体/尾巴按原版类型识别。不会因为附近有 Boss 或出生来源是 Boss 就把小怪算成部位。探测怪、饿鬼不属于这里的部位清单。

Boss Checklist 数据复用 KL 已有查询结果，进入世界时缓存，只导入明确的 Boss 条目，不导入事件与小 Boss 条目。这是补充规则，不改变 tML 本身的 Boss 标记。没有 `realLife`、原版规则或 Boss Checklist 登记的特殊模组部位，可在 Debug 构建的 `PostSetupContent` 中调用 `BossTargets.RegisterPart(npcType)`；重载模组时清空，不保证自动识别任意模组自定义 AI 数组中的父子关系。

绕过上述标准回调的 `NPC.StrikeNPC` / 直接改血量 / 持续掉血不自动归因。本机伊蕾娜的 `MagicMissile.SplashDamage` 等存在这样的直接伤害路径；本次未修改其他模组的伤害行为，普通弹幕命中仍正常记录。不要把面板结果解释成已涵盖所有自定义伤害路径的完整战斗账本。

## 构建与验证

在 KL 根目录运行：

```powershell
dotnet build KL.csproj -c Release
dotnet build KL.csproj -c Debug
pwsh -NoProfile -File Tools/DpsChecks/run.ps1
pwsh -NoProfile -File Tools/DpsChecks/verify-package.ps1
```

先构建 Release 再构建 Debug，使最后安装到 `Mods/KL.tmod` 的包保留调试入口。`run.ps1` 可用 `-Tml` 指定安装目录。现有构建引用的 SUI DLL 路径仍遵循本机 KL 工程配置。

`run.ps1` 在 `.vissandbox/debug-dps` 创建 FNA 工程，直接链接正式的 `DamageLedger`、`BossTargets`、`DpsSystem` 与 `DpsDrawing`；游戏状态/API 用最小桩提供，字体加载正式 `Fonts/HarmonyOS_Sans_SC.xnb`。仅离线宿主生成一个白像素代替游戏已打包的 `TextureAssets.MagicPixel`。正式代码不创建固定纹理，不切换 SpriteBatch；当前 SUI 图层的默认 `LinearClamp` 与预览一致。

`Tools` 与 `.vissandbox` 通过 `Directory.Build.targets` 排除 SDK 编译，通过已有 `build.txt` 排除打包。工具源码保存为 `.cs.txt`，不会成为游戏编译输入。

### 2026-11-12 验证记录

- 45 项正式逻辑回归通过：多体节、主体索引 0、死亡最后一击、独立部位、普通怪/探测怪/饿鬼排除、循环/越界关系、补充注册、Boss Checklist 类型与缓存刷新、开关与暂停、64 位累计、零伤害、所有权过滤、双账切换和跨世界重置。使用桩宿主调用真实命中方法，不是游戏联机测试。
- 读取生成程序集的元数据，Debug 含 9 个 DPS 类型，Release 为 0。
- 四份 HJSON 用安装目录中的实际 HJSON 库解析，中英键集合一致；逐条审阅新增文案，保留标题、字段名、状态和必要的空状态说明。
- 正式绘制代码输出 20 张中英文 FNA 离线预览，覆盖 `1366×768@100%`、`1864×977@125%`、`1920×1080@112.5%`、`2560×1440@150%`、`3840×2160@200%`；另有空记录、暂停、长列表滚动、长名称和大数状态。已查看中文 1K、非整数缩放、4K 原生裁剪，英文布局及长名称、大数、滚动状态。
- Debug / Release 完整构建和 tmod 打包通过。工程原有依赖版本冲突警告仍在；本次没有调整前置库版本。
- 未在运行中的 Terraria 内验证拖动、按键、悬停占用及联机命中；离线宿主未挂载完整 SUI 输入树，不能将上述离线结果当作游戏内通过。

预览输出位于 `.vissandbox/debug-dps/output`，全部为原生分辨率 PNG。`panel-zh.png` / `panel-4k-native.png` 是本次屏幕预览的未缩放裁剪，其他文件由上述命令直接重建。

### Boss 奖励后自动暂停回归

修复原实现只在手动暂停时停止累计时间的问题，直接订阅已有 StateManager 奖励事件，卸载时解除订阅。新增 11 项回归，共 56 项：奖励先于最后一击、最后一击及单次秒杀不漏记、暂停后经过 600 tick 数值不变、全部目标视图同样暂停、普通部位死亡不暂停、无本地参与的奖励不暂停、清空/跨世界清理待执行暂停，以及卸载取消订阅。旧实现会在“奖励后暂停”断言失败。此次只验证单机事件消费，没有添加或验证联网流程。

本次 56 项回归与 Debug C# 编译通过；更新 tmod 包时游戏正在使用 KL，tModLoader 返回 `TML003` 并拒绝打包，未替换正在使用的包。退出游戏或在游戏内禁用 KL 后，重新执行上面的 Debug 构建命令生效。本次没有游戏内验证。
