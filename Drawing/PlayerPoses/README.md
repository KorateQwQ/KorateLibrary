# 40×56 人物基础动作

在消费模组的 `Load` 中调用 `LayeredPlayerPose.Register(mod, name, folder, profile)`，保留返回的人物外观。判定玩家实际穿戴的时装后，在 `LegacyPlayerRenderer.DrawPlayerInternal` 准备装备状态前进入 `using var scope = pose.EquipForDrawing(player, headOnly)`。玩家身份、可穿戴条件和特殊动作由消费模组选择。伊蕾娜的接入可对照 `System/ElainaAppearanceSystem.cs`。

`Pose.png` 每格 40×56，面朝右，同一帧的各列使用相同原点。第 0 行是站姿，第 5 行是空中姿势，第 6 行是坐姿，第 7–19 行使用玩家当前步态。前四列从后向前依次是远臂后面的部件、空闲远臂、两臂之间的部件、空闲近臂。如果服装要压在近臂上面，再提供第五列并启用 `HasFrontOverlay`。美术稿可以按每个姿势重新分组，例如纱路站立时把裙子画在远臂前面，坐下时把裙子画在远臂后面。

空中姿势跟随原版 `legFrame` 第 5 行。第 5 行需提供完整分层，通常保留站姿上身，只更换腿和腿饰。复用跑步腿时，按站姿裙口重新对齐腿根。跳跃、飞行和持物的上身帧可能不同，非放松手臂仍由装备层绘制。坐姿优先于腿帧。

`Head.png` 与 `Portrait.png` 采用 20 行装备帧。前者用于全身，坐下时取第 6 行，后者供独立头像使用。`Legs.png` 为同规格的透明腿部装备图，占用原版腿槽。`Arms.png` 使用原版 9×4 格复合臂图集，保留普通物品姿势和两侧各四档伸展帧。所有贴图在发布前烘焙。

`PlayerPoseProfile` 默认为站、跑、坐分别取该帧的空闲手。举杖或普通持物时，装备帧接管对应手臂。`SeatArmRow(front)` 可以指定坐姿空闲手的图源，返回 `null` 表示该侧始终用装备臂。`SeatOffsetY` 按正重力的屏幕像素校准座面。

默认旋转中心偏移为近手 `(1, -2)`、远手 `(-1, -2)`，相对于原版复合臂中心，取面朝右、正重力时的坐标。角色可分别覆写 `FrontPivotOffset`、`BackPivotOffset` 与 `ArmDrawOffset`。技能需要计算手持物位置时，在玩家已选外观上调用 `profile.TotalArmOffset(player, front)`，让支点读取与游戏绘制一致。历史合层身体也可单独调用 `PlayerPoseSystem.RegisterArmProfile` 使用相同校准。

## 死亡击飞

在消费模组的 `Load` 中注册，只在客户端请求资源。按角色身份选图，不接管的玩家返回 `null`。绘制不依赖 `player.body` 或角色是否采用分层装备。示例（`IsMyCharacter` 由消费方实现）：

```csharp
if (!Main.dedServ)
{
    var strip = mod.Assets.Request<Texture2D>("Characters/MyCharacter/Death");
    DeathPosePlayer.Register(p => IsMyCharacter(p) ? new PlayerDeathPose(p, strip) : null);
}
```

`Death.png` 是 64×512 的透明帧条，向右，腰点统一为每格 `(32,32)`。从上到下为捂腹、直腿、持续下落三格、触地、落腿、侧躺。捂腹脚底在腰点下 22 像素，其余矩形的底边都在腰点下 8 像素。KL 按朝向同时镜像贴图与矩形。

[默认碰撞箱](PlayerDeathPose.cs)按身体主要受力部位取轴对齐矩形。捂腹时从头部覆盖到脚底，三张下落图共用蜷身矩形，直腿和落地三格共用横躺矩形。发梢、衣摆和伸出的脚尖可以越过边缘。`DeathPoseConfig` 仍可逐帧调整宽高，矩形保持水平中心和底边。其他角色可覆写 `HitboxSize`，其余调用 `base.HitboxSize(frame)`。这些设置只影响动画与地形的碰撞，真实玩家的碰撞和死亡坐标保持原样。

本地角色的死亡动画生效时，`DeathPosePlayer` 在原版相机修正前将视口中心对准动画腰点，直到复活、转为幽灵或退出。震屏、观战和世界边界限制仍在之后执行。远端角色仅播放动画。

`PreKill` 在原版卸坐骑和掉落物品前选择外观，`Kill` 确认死亡后才开始播放。每次原版 `UpdateDead` 之后推进一次，世界层在 `DrawPlayerFull` 绘制，头像不走此入口。空中按垂直速度选姿势，向下撞地才开始收势，落到低处不用等动画循环结束。随身物使用 `UpdateAccessories` / `DrawAccessories`，不要在绘制时推进。见 [伊蕾娜常服与泳装](../../../伊蕾娜/System/ElainaDeathPose.cs) 和 [隐藏 FNA 回归](../../../伊蕾娜/Tools/PlayerPosePreview/README.md#死亡击飞回归)。
