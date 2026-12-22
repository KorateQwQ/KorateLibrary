using System.IO;
using KL.Utils;
using Mono.Cecil.Cil;
using MonoMod.Cil;

namespace KL.DamageSystem;

/// <summary>弹幕和近战命中各有一个局部变量，同时供本地 Strike 与该次同步使用。嵌套命中拥有独立栈帧。</summary>
public sealed class ElementStrikeSystem : ModSystem
{
    internal readonly record struct Payload(ElementInfusion Infusion, int Player, int Generation, int ProjectileType = 0, int ProjectileIdentity = -1, ulong WindPulse = 0, ulong ConversionGroup = 0);
    private static ulong nextWireStrike;
    public static event Action<FireBurnHit, int, int, int> WindProjectileHit;
    /// <summary>仅权威端：带转换组的攻击实际替换了同一主体的异常。消费方决定是否按组去重。</summary>
    public static event Action<int, ulong, ElementType, ElementType> AfflictionConverted;

    internal static void CheckConversion(FireBurnHit before, NPC target, int owner, ulong group, ElementType incoming)
    {
        var previous = before.ActiveElement();
        if (group == 0 || previous == ElementType.None || previous == incoming || AfflictionConverted == null) return;
        if (FireBurnNPC.CaptureHit(target) is { } after && after.AnchorIndex == before.AnchorIndex
            && after.AnchorGeneration == before.AnchorGeneration && after.ActiveElement() == incoming)
            AfflictionConverted(owner, group, previous, incoming);
    }
    public override void Load()
    {
        IL_Projectile.Damage += PatchProjectile;
        IL_Player.ProcessHitAgainstNPC += PatchItem;
    }
    public override void Unload()
    {
        WindProjectileHit = null;
        AfflictionConverted = null;
        IL_Projectile.Damage -= PatchProjectile;
        IL_Player.ProcessHitAgainstNPC -= PatchItem;
    }
    private static void PatchProjectile(ILContext il) => Patch(il, true);
    private static void PatchItem(ILContext il) => Patch(il, false);

    private delegate int ProjectileStrike(NPC target, NPC.HitInfo hit, bool fromNet, bool noPlayer, Projectile projectile, out Payload payload);
    private delegate int ItemStrike(NPC target, NPC.HitInfo hit, bool fromNet, bool noPlayer, Player player, Item item, out Payload payload);
    private delegate void SendStrike(NPC target, in NPC.HitInfo hit, int ignore, Payload payload);

    private static void Patch(ILContext il, bool projectile)
    {
        var cursor = new ILCursor(il);
        var data = new VariableDefinition(il.Import(typeof(Payload)));
        il.Body.Variables.Add(data);
        cursor.GotoNext(i => (i.MatchCallvirt<NPC>(nameof(NPC.StrikeNPC)) || i.MatchCall<NPC>(nameof(NPC.StrikeNPC)))
            && i.Operand is Mono.Cecil.MethodReference m && m.Parameters.Count == 3 && m.Parameters[0].ParameterType.Name == nameof(NPC.HitInfo));
        cursor.Remove();
        cursor.Emit(OpCodes.Ldarg_0);
        if (!projectile) cursor.Emit(OpCodes.Ldarg_1);
        cursor.Emit(OpCodes.Ldloca, data);
        if (projectile) cursor.EmitDelegate<ProjectileStrike>(StrikeProjectile);
        else cursor.EmitDelegate<ItemStrike>(StrikeItem);
        cursor.GotoNext(i => i.MatchCall<NetMessage>(nameof(NetMessage.SendStrikeNPC)));
        cursor.Remove();
        cursor.Emit(OpCodes.Ldloc, data);
        cursor.EmitDelegate<SendStrike>(Send);
    }

    private static int StrikeProjectile(NPC target, NPC.HitInfo hit, bool fromNet, bool noPlayer, Projectile projectile, out Payload payload)
    {
        var state = projectile.GetGlobalProjectile<ElementalGlobalProjectile>();
        var infusion = ElementalGlobalProjectile.Resolve(state.InfusionElement, projectile.owner);
        payload = Create(target, infusion, noPlayer ? -1 : projectile.owner);
        if (infusion.Buildup > 0) payload = payload with { ConversionGroup = state.ConversionGroup };
        if (infusion.Element == ElementType.Wind) payload = payload with { ProjectileType = projectile.type, ProjectileIdentity = projectile.identity,
            WindPulse = state.BuildupBatch.WindId(!(projectile.usesLocalNPCImmunity && projectile.localNPCHitCooldown == -1)) };
        return StrikeAttack(target, hit, fromNet, noPlayer, ref payload, infusion.Buildup > 0 ? state.BuildupBatch : null);
    }
    private static int StrikeItem(NPC target, NPC.HitInfo hit, bool fromNet, bool noPlayer, Player player, Item item, out Payload payload)
    {
        var infusion = ElementalGlobalProjectile.Resolve(item.GetGlobalItem<ElementalGlobalItem>().InfusionElement, player.whoAmI);
        payload = Create(target, infusion, player.whoAmI);
        var attack = player.GetModPlayer<ElementalInfusionPlayer>().MeleeAttack;
        if (infusion.Element == ElementType.Wind) payload = payload with { WindPulse = attack.WindId(false) };
        return StrikeAttack(target, hit, fromNet, noPlayer, ref payload, attack);
    }

    private static int StrikeAttack(NPC target, NPC.HitInfo hit, bool fromNet, bool noPlayer, ref Payload data, ElementBuildupBatch attack)
    {
        // 风脉冲按扩散源和接收者去重；持续龙卷的下一次脉冲可再次命中同一主体。
        if (data.WindPulse != 0 || data.Infusion.Buildup <= 0) return Strike(target, hit, fromNet, noPlayer, data);
        var element = data.Infusion.Element;
        var receipt = FireBurnNPC.CaptureHit(target);
        bool claimed = receipt is { } atHit && attack.TryClaim(atHit, element);
        if (!claimed) data = data with { Infusion = new(element) };
        int damage = Strike(target, hit, fromNet, noPlayer, data);
        if (claimed && damage <= 0)
        {
            attack.Release(receipt.Value, element);
            data = data with { Infusion = new(element) };
        }
        return damage;
    }
    private static Payload Create(NPC target, ElementInfusion infusion, int player) => infusion.Element == ElementType.None
        ? default : new(infusion, player, target.GetGlobalNPC<FireBurnNPC>().InstanceId);

    private static int Strike(NPC target, NPC.HitInfo hit, bool fromNet, bool noPlayer, Payload data)
    {
        var infusion = data.Infusion;
        if (infusion.Element == ElementType.None) return target.StrikeNPC(hit, fromNet, noPlayer);
        bool wind = infusion.Element == ElementType.Wind && data.WindPulse != 0;
        var snapshot = Main.netMode != NetmodeID.MultiplayerClient && (infusion.Buildup > 0 || wind) && (uint)data.Player < Main.maxPlayers
            ? FireBurnNPC.CaptureHit(target) : null;
        var anchor = snapshot is { } captured ? Main.npc[captured.AnchorIndex] : null;
        bool eligible = anchor != null && ElementBuildupBuffRegistry.CanAttachAtHit(anchor, infusion.Element);
        if (Main.netMode != NetmodeID.Server && !hit.HideCombatText && !hit.InstantKill)
            CombatText.NewText(target.Hitbox, ElementTables.IdToColor[(byte)infusion.Element], hit.Crit ? $"{hit.Damage}!" : hit.Damage.ToString(), hit.Crit);
        hit.HideCombatText = true;
        var impact = target.Center;
        int damage = target.StrikeNPC(hit, fromNet, noPlayer);
        if (damage <= 0 || snapshot is not { } atHit) return damage;
        if (wind) {
            var caster = Main.player[data.Player];
            if (caster.active && !caster.dead && infusion.Buildup > 0 && atHit.ActiveElement() != ElementType.None)
                caster.GetModPlayer<ElementalInfusionPlayer>().GetWindPulse(data.WindPulse).Spread(atHit, impact, caster, infusion.Buildup, data.ConversionGroup);
            if (data.ProjectileType > 0) WindProjectileHit?.Invoke(atHit, data.Player, data.ProjectileType, data.ProjectileIdentity);
            return damage;
        }
        if (!eligible || infusion.Buildup <= 0) return damage;
        hit.Damage = damage;
        if (infusion.Element == ElementType.Fire)
            FireBurnNPC.ApplyPoints(atHit, data.Player, infusion.Buildup, Main.player[data.Player].GetModPlayer<ElementalInfusionPlayer>().BurnDamage, damage);
        else if (infusion.Element == ElementType.Water)
            WaterExposureNPC.ApplyPoints(atHit, data.Player, infusion.Buildup, damage);
        else if (anchor is { active: true, life: > 0 } && anchor.GetGlobalNPC<FireBurnNPC>().InstanceId == atHit.AnchorGeneration)
            anchor.netUpdate |= ElementBuildupBuffRegistry.TryApply(new(anchor, infusion.Element, hit, data.Player, infusion.Buildup, atHit));
        CheckConversion(atHit, anchor, data.Player, data.ConversionGroup, infusion.Element);
        return damage;
    }

    internal static void StrikeAffliction(NPC target, NPC.HitInfo hit, ElementType element)
    {
        var data = Create(target, new(element), -1);
        Strike(target, hit, false, true, data);
        if (Main.netMode == NetmodeID.Server) Send(target, hit, -1, data);
    }

    private static void Send(NPC target, in NPC.HitInfo hit, int ignore, Payload payload)
    {
        if (payload.Infusion.Element == ElementType.None) { NetMessage.SendStrikeNPC(target, hit, ignore); return; }
        var packet = global::KL.KL.KLInstance.GetPacket();
        packet.Write((byte)KLNetModule.NetMessageType.ElementStrike);
        Write(packet, target.whoAmI, hit, payload);
        packet.Send(-1, ignore);
    }

    internal static void Write(BinaryWriter packet, int targetIndex, NPC.HitInfo hit, Payload payload)
    {
        packet.Write((short)targetIndex);
        // tML 按序传输。独立攻击即使同帧发出也有自己的序号，重放的命中不会再次结算。
        packet.Write(++nextWireStrike);
        packet.Write(payload.Generation);
        packet.Write((short)payload.Player);
        packet.Write((byte)payload.Infusion.Element);
        packet.Write(payload.Infusion.Buildup);
        if (payload.Infusion.Buildup > 0) packet.Write7BitEncodedInt64((long)payload.ConversionGroup);
        if (payload.Infusion.Element == ElementType.Wind) { packet.Write(payload.ProjectileType); packet.Write(payload.ProjectileIdentity); packet.Write(payload.WindPulse); }
        packet.Write7BitEncodedInt(hit.Damage);
        packet.Write7BitEncodedInt(hit.SourceDamage);
        packet.Write7BitEncodedInt(hit.DamageType.Type);
        packet.Write((sbyte)hit.HitDirection);
        packet.Write(hit.Knockback);
        packet.Write((byte)((hit.Crit ? 1 : 0) | (hit.InstantKill ? 2 : 0) | (hit.HideCombatText ? 4 : 0)));
    }

    internal static void Receive(BinaryReader reader, int sender)
    {
        int index = reader.ReadInt16();
        ulong sequence = reader.ReadUInt64();
        int generation = reader.ReadInt32(), owner = reader.ReadInt16();
        var element = (ElementType)reader.ReadByte();
        float points = reader.ReadSingle();
        ulong group = points > 0 ? (ulong)reader.Read7BitEncodedInt64() : 0;
        int projectileType = element == ElementType.Wind ? reader.ReadInt32() : 0;
        int identity = element == ElementType.Wind ? reader.ReadInt32() : -1;
        ulong pulse = element == ElementType.Wind ? reader.ReadUInt64() : 0;
        int amount = reader.Read7BitEncodedInt(), source = reader.Read7BitEncodedInt(), type = reader.Read7BitEncodedInt();
        int direction = reader.ReadSByte();
        float knockback = reader.ReadSingle();
        int flags = reader.ReadByte();
        if ((uint)index >= Main.maxNPCs || !ElementTables.TypeToId.ContainsKey(element) || !float.IsFinite(points) || points is < 0 or > 100
            || (uint)type >= DamageClassLoader.DamageClassCount || amount <= 0 || source <= 0 || !float.IsFinite(knockback)) return;
        var target = Main.npc[index];
        if (target is not { active: true, life: > 0 } || target.GetGlobalNPC<FireBurnNPC>().InstanceId != generation) return;
        bool server = Main.netMode == NetmodeID.Server;
        if (server)
        {
            if ((uint)sender >= Main.maxPlayers || !Main.player[sender].active || target.immortal || target.dontTakeDamage) return;
            var state = Main.player[sender].GetModPlayer<ElementalInfusionPlayer>();
            if (sequence <= state.LastReceivedStrike) return;
            state.LastReceivedStrike = sequence;
            owner = sender;
            target.PlayerInteraction(sender);
        }
        var hit = new NPC.HitInfo { Damage = amount, SourceDamage = source, DamageType = DamageClassLoader.GetDamageClass(type),
            HitDirection = direction, Knockback = knockback, Crit = (flags & 1) != 0, InstantKill = (flags & 2) != 0, HideCombatText = (flags & 4) != 0 };
        var data = new Payload(new(element, points), owner, generation, projectileType, identity, pulse, group);
        Strike(target, hit, true, owner < 0, data);
        if (!server) return;
        Send(target, hit, sender, data);
        if (target.life <= 0) NetMessage.SendData(MessageID.SyncNPC, number: index);
        else target.netUpdate = true;
    }
}
