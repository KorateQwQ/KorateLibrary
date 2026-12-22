# KL 符文铭牌

`RoguelikeSystem/RunePlaques/RunePlaque.cs` 注册十种环境铭牌、`KL/无相铭牌` 和 `KL/棱彩铭牌`。旧的无相物品 ID 仍是无相；原五色菱印和七彩星轨改由棱彩使用。

## 无相铭牌的宝箱来源

`RoguelikeSystem/RunePlaques/RunePlaqueChestLoot.cs` 在 `PostWorldGen` 只登记有战利品的天然箱，按原版箱型和首件战利品识别来源。开箱时才以 `Main.rand` 判定，命中放入首个空位。每箱全世界一次，满箱保留机会，旧世界没有登记不补发。`FormlessChancePercent` 每行对应一种来源，改右侧档位即可。存档只保存来源编号，不能重排或复用编号。分配草案见[策划案](../../肉鸽系统策划案.md)。

`-LogicOnly` 遍历两组原版箱型，通过 `Player.OpenChest` 验证各档概率边界、金字塔三种主奖励、满箱、换人、读档和原地换箱。改分档时同步核对 `CheckChestLoot` 的预期。

## 其他模组复用开箱流程

1. 引用 `KL.Utils.Chests`，在 `Load` 订阅 `ChestOpeningSystem.Opening`，在 `Unload` 取消。回调参数为开启者和 `Main.chest` 索引，只在单机或服务端首次同步内容前触发。需要提前同步角色信息时订阅 `BeforeLocalRequest`，不要在请求阶段发奖。
2. 每种奖励持有独立的 `NaturalChestRegistry<T>`。在 `PostWorldGen` 用 `Register` 登记，在 `ClearWorld` 调用 `Clear`。世界存读档用 `Save` / `Load`，`X`、`Y` 由登记表维护，其他字段由调用方序列化。
3. 开箱时 `TryGet` 核对原箱实例。按世界一次的奖励结算后调用 `Remove`，按角色领取的奖励则在 `T` 中保留领取者记录。可分别参考无相铭牌和伊蕾娜的 `SpellPageChests`。联机回归见伊蕾娜 `Tools/AlchemyChestChecks/run.ps1`。

## 网页试抽与游戏接口

双击 `index.html`。无相从独立初级池抽取，环境牌只从自身的候选中等概率抽一条。空环境池会显示暂无候选并停用试抽。效果和品质独立抽取。`formless.generated.js` 和 `environments.generated.js` 由[铭牌编辑器](../RunePlaqueBalance/README.md)同步，保存后刷新页面即可。环境牌的触发条件、基准效果见[策划案第三节](../../肉鸽系统策划案.md#环境铭牌候选池)。

**棱彩仍是旧原型。** 网页和游戏旧接口都先指定环境再试抽普通环境牌，尚未接入[星陨与棱彩奇遇](../../肉鸽系统策划案.md#星陨与棱彩奇遇)。正式方案中，倒影所在的环境只决定探索地点，候选来自独立的棱彩池。

`RoguelikeSystem/RunePlaques/RunePlaqueDraw.cs` 中的 `RewardType(environment)` 返回对应环境的普通奖励物品类型，缺少归属时传 `null` 得到无相。棱彩需要作为独立奖励发放，不是无归属的默认结果。

游戏侧的旧接口 `plaque.Roll(pools, unlocked, random, choice)` 仍共用环境效果库，返回环境和效果。环境牌只抽自身环境。无相先等概率选择已解锁且非空的环境，再在池内等概率抽取，后续需改为独立初级池。棱彩指定任意有可用效果的环境后在池内随机抽取，不能指定具体效果。未选环境、无可用候选或目标池为空时返回 `null`，不应消耗铭牌。

这些接口不自行判定 NPC 归属、发放或消耗物品，也不保存进度。游戏内尚未接入实际效果库和敌怪掉落事件。下方 FNA 回归仍验证现有 C# 接口，网页试抽另行验证。

`ItemID.Sets.ItemNoGravity` 让抛出的物品减速后停在空中。`RunePlaqueVisual.cs` 用物品在世界中的年龄驱动起伏和环绕效果。环境铭牌的双环粒子和拖尾按各自深度在牌面前或后绘制。只移动绘制中心，不写入物品坐标或速度。背包使用原图。

## 重建贴图

```powershell
python -X utf8 Tools/RunePlaquePixel/draw_rune_plaques.py
```

从 KL 根目录运行，依赖 Pillow。生成器输出 `RoguelikeSystem/RunePlaques/Assets/{腐化,神圣,猩红,丛林,暴风雪,沙尘暴,地狱,海洋,地牢,高空,无相,棱彩}铭牌.png`（各 32×32），深浅底色、原尺寸与翻转对照在 `.vissandbox/rune-plaque-pixel/铭牌预览.png`。

`RoguelikeSystem/RunePlaques/Assets/RunePlaqueParticles.png` 为 144×16 预乘白色遮罩，RGBA8 占 9 KiB。每格 16×16，依次为碎晶、四芒星、余烬、柔光、实心点、叶片、雪花、气泡和飞羽，与 `RuneParticle` 顺序一致。叶片和飞羽沿轨道切线轻摆，气泡保留空心。世界绘制沿用原版 AlphaBlend 和采样器，同一图集分在牌面绘制前后提交，不切换 SpriteBatch。打包时 `rawimg` 应保留源 PNG 的 RGBA，不可再做一次预乘。

无相和棱彩均复用图集中的四芒星和柔光。无相仅有五颗小银星，使用 `SilverOrbit`。棱彩的七颗星沿单圈轨道移动，颜色随星固定；每颗星的同色拖尾沿走过的弧线逐渐收细、淡出。`Stars` 控制轨道，`StarColor` 控制配色，`StarTailArc` 控制拖尾长度。

## 物理与 FNA 回归

```powershell
pwsh -File Tools/RunePlaquePixel/run.ps1
pwsh -File Tools/RunePlaquePixel/run.ps1 -LogicOnly
pwsh -File Tools/RunePlaquePixel/run.ps1 -Frames
```

可用 `-Tml` 指定安装路径。离线进程检查银星与彩色星轨归属、三种抽取规则、未解锁和空池情形，用真实 tModLoader 注册十二种物品，在空白内存世界调用 `Item.UpdateItem`，逐种检查静置、抛出减速、悬停和吸取时保留位移。它不创建玩家存档或连接服务器。

默认继续用 `RunOneFrame` 隐藏导出正式 C# 绘制的日夜对照（1×、1.25×、2×，夜间 PointClamp，白天 LinearClamp）。`-Frames` 另导出 5 秒、24 fps 的 2× 连续帧，输出在 `.vissandbox/rune-plaque-pixel/fna`。背景、光照颜色和时刻由预览提供，动态场景光照、完整拾取与多人同步仍需在游戏内确认。

双击 `index.html` 可看月夜林地中的 Canvas 原型，使用相同的十二张物品图，支持单独查看、模拟试抽、重播、时间轴和环绕效果开关。总览最高 2×，单张最高 3.25×。实际外观以 FNA 预览为准。
