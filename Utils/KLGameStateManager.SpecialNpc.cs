namespace KL.Utils;

/// <summary>
/// 特殊敌怪分类标记（用于前两层判定：精英/事件 + 稀有度）。
/// </summary>
[Flags]
public enum SpecialNpcKind
{
	/// <summary>未命中精英、事件或稀有标记。</summary>
	None = 0,
	/// <summary>精英怪 / 迷你 Boss（来自 BossChecklist isMiniboss 或原版兜底表）。</summary>
	Miniboss = 1 << 0,
	/// <summary>事件怪（来自 BossChecklist isEvent 或原版兜底表）。</summary>
	Event = 1 << 1,
	/// <summary>带有生命体分析机稀有度标记（npc.rarity &gt; 0）的稀有怪。</summary>
	Rare = 1 << 2,
}

/// <summary>
/// 精英怪、事件怪或稀有怪的判定结果。
/// </summary>
public readonly struct SpecialNpcInfo
{
	/// <summary>命中的分类标记，可同时包含多项（如 Miniboss | Event | Rare）。</summary>
	public SpecialNpcKind Kind { get; init; }

	/// <summary>条目自身对应的进度；若无专属条目（如未注册的 Mod 稀有怪）则为 -1f。</summary>
	public float Progression { get; init; }

	/// <summary>用于价值评估的有效进度（优先取条目进度，其次取原版稀有怪基准进度，否则回退为当前世界最高已击败 Boss 进度）。</summary>
	public float EffectiveProgression { get; init; }

	/// <summary>目标敌怪的稀有度（npc.rarity，非负整数）。</summary>
	public int Rarity { get; init; }

	/// <summary>命中的 BossChecklist 条目键；无 BossChecklist 或无对应条目时为空字符串。</summary>
	public string EntryKey { get; init; }

	/// <summary>命中条目的来源模组名；无对应条目时为空字符串。</summary>
	public string ModSource { get; init; }

	/// <summary>是否属于精英怪 / 迷你 Boss。</summary>
	public bool IsMiniboss => (Kind & SpecialNpcKind.Miniboss) != 0;
	/// <summary>是否属于事件怪。</summary>
	public bool IsEvent => (Kind & SpecialNpcKind.Event) != 0;
	/// <summary>是否带有稀有度标记（npc.rarity &gt; 0）。</summary>
	public bool IsRare => (Kind & SpecialNpcKind.Rare) != 0;
	/// <summary>是否命中第一层判定（精英怪或事件怪）。</summary>
	public bool IsEliteOrEvent => (Kind & (SpecialNpcKind.Miniboss | SpecialNpcKind.Event)) != 0;
	/// <summary>是否有来自精英/事件条目的专属进度。</summary>
	public bool HasDedicatedProgression => Progression >= 0f;
	/// <summary>是否命中了任意有效分类标记。</summary>
	public bool IsMatched => Kind != SpecialNpcKind.None;
}

public partial class KLGameStateManager
{
	private sealed class SpecialNpcEntry
	{
		internal SpecialNpcKind Kind;
		internal float Progression;
		internal string EntryKey;
		internal string ModSource;
	}

	private static readonly Dictionary<int, SpecialNpcEntry> specialNpcByType = new();
	private static readonly Dictionary<int, float> vanillaRareProgressions = new();

	#region 价值计算待调参数（支持 C# 热重载）

	/// <summary>进度为 0 时的基础价值底分。</summary>
	public static float BaseProgressionValue => 10f;

	/// <summary>月总及之前（progression &lt;= Moonlord）每 1 点进度的价值增量。</summary>
	public static float ProgressionLinearWeight => 4f;

	/// <summary>月总之后（progression &gt; Moonlord）超出部分每 1 点进度的价值增量，让月后高阶模组怪更易产出高价值掉落。</summary>
	public static float PostMoonlordProgressionWeight => 8f;

	/// <summary>稀有度线性区间上限（原版稀有度通常为 0~5）。</summary>
	public static int RarityLinearCap => 5;

	/// <summary>稀有度在 1..RarityLinearCap 区间内，每提升 1 级增加的倍率。</summary>
	public static float RarityStepWeight => 0.35f;

	/// <summary>稀有度超过 RarityLinearCap 后，每提升 1 级增加的衰减倍率。</summary>
	public static float RarityHighStepWeight => 0.15f;

	/// <summary>精英怪 / 迷你 Boss 的价值倍率。</summary>
	public static float MinibossValueMultiplier => 1.6f;

	/// <summary>纯事件杂兵（非精英）的价值倍率，用于平衡事件怪成群刷出的数量优势。</summary>
	public static float EventMobValueMultiplier => 0.75f;

	/// <summary>仅凭稀有度（非精英且非事件）命中时的价值倍率。</summary>
	public static float RareOnlyValueMultiplier => 1f;

	#endregion

	private static void ClearSpecialNpcLookups()
	{
		specialNpcByType.Clear();
		vanillaRareProgressions.Clear();
	}

	private static void BuildSpecialNpcLookups()
	{
		specialNpcByType.Clear();
		vanillaRareProgressions.Clear();
		PopulateVanillaRareProgressions();

		if (bossInfos.Count > 0)
		{
			foreach (BossChecklistBossInfo info in bossInfos.Values)
			{
				if (info == null || info.isBoss || info.npcIDs == null || info.npcIDs.Count == 0)
				{
					continue;
				}

				SpecialNpcKind entryKind = SpecialNpcKind.None;
				if (info.isMiniboss || info.isIgnoredStage)
				{
					entryKind |= SpecialNpcKind.Miniboss;
				}

				if (info.isEvent)
				{
					entryKind |= SpecialNpcKind.Event;
				}

				if (entryKind == SpecialNpcKind.None)
				{
					continue;
				}

				foreach (int npcType in info.npcIDs)
				{
					RegisterSpecialNpcEntry(
						npcType,
						entryKind,
						info.progression,
						info.key ?? string.Empty,
						info.modSource ?? string.Empty);
				}
			}

			return;
		}

		PopulateVanillaSpecialNpcFallback();
	}

	private static void RegisterSpecialNpcEntry(
		int npcType,
		SpecialNpcKind kind,
		float progression,
		string entryKey,
		string modSource)
	{
		if (!specialNpcByType.TryGetValue(npcType, out SpecialNpcEntry existing))
		{
			specialNpcByType[npcType] = new SpecialNpcEntry
			{
				Kind = kind,
				Progression = progression,
				EntryKey = entryKey,
				ModSource = modSource
			};
			return;
		}

		bool existingIsMiniboss = (existing.Kind & SpecialNpcKind.Miniboss) != 0;
		bool incomingIsMiniboss = (kind & SpecialNpcKind.Miniboss) != 0;
		existing.Kind |= kind;

		// 精英怪条目优先于泛事件条目；同为精英取较高进度，同为事件杂兵取最早解锁进度避免低阶怪误享高阶进度。
		bool replaceMeta = false;
		if (incomingIsMiniboss && !existingIsMiniboss)
		{
			replaceMeta = true;
		}
		else if (incomingIsMiniboss == existingIsMiniboss)
		{
			if (incomingIsMiniboss)
			{
				replaceMeta = progression > existing.Progression;
			}
			else if (progression >= 0f && (existing.Progression < 0f || progression < existing.Progression))
			{
				replaceMeta = true;
			}
		}

		if (replaceMeta)
		{
			existing.Progression = progression;
			existing.EntryKey = entryKey;
			existing.ModSource = modSource;
		}
	}

	/// <summary>
	/// 原版常见稀有怪的原生阶段基准，防止肉前稀有怪在月后套用高世界进度导致价值虚高。
	/// </summary>
	private static void PopulateVanillaRareProgressions()
	{
		// 肉前常见稀有怪
		vanillaRareProgressions[NPCID.Pinky] = KingSlime;
		vanillaRareProgressions[NPCID.UndeadMiner] = KingSlime;
		vanillaRareProgressions[NPCID.DoctorBones] = EyeOfCthulhu;
		vanillaRareProgressions[NPCID.Tim] = EyeOfCthulhu;
		vanillaRareProgressions[NPCID.LostGirl] = EaterOfWorlds;
		vanillaRareProgressions[NPCID.Nymph] = EaterOfWorlds;

		// 肉后初期稀有怪
		vanillaRareProgressions[NPCID.Mimic] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.BigMimicCorruption] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.BigMimicCrimson] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.BigMimicHallow] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.BigMimicJungle] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.IceGolem] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.SandElemental] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.RuneWizard] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.GoblinSummoner] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.Clown] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.BloodNautilus] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.GoblinShark] = WallOfFlesh + 0.5f;
		vanillaRareProgressions[NPCID.BloodEelHead] = WallOfFlesh + 0.5f;

		// 三王后稀有怪
		vanillaRareProgressions[NPCID.RedDevil] = TheTwins;

		// 花后地牢稀有怪
		float postPlantera = Plantera + 0.5f;
		vanillaRareProgressions[NPCID.Paladin] = postPlantera;
		vanillaRareProgressions[NPCID.BoneLee] = postPlantera;
		vanillaRareProgressions[NPCID.RaggedCaster] = postPlantera;
		vanillaRareProgressions[NPCID.RaggedCasterOpenCoat] = postPlantera;
		vanillaRareProgressions[NPCID.Necromancer] = postPlantera;
		vanillaRareProgressions[NPCID.NecromancerArmored] = postPlantera;
		vanillaRareProgressions[NPCID.DiabolistRed] = postPlantera;
		vanillaRareProgressions[NPCID.DiabolistWhite] = postPlantera;
		vanillaRareProgressions[NPCID.SkeletonSniper] = postPlantera;
		vanillaRareProgressions[NPCID.TacticalSkeleton] = postPlantera;
		vanillaRareProgressions[NPCID.SkeletonCommando] = postPlantera;

		// 石巨人后稀有怪
		vanillaRareProgressions[NPCID.MartianProbe] = Golem + 0.5f;
	}

	/// <summary>
	/// 未安装 BossChecklist 时的原版精英怪与事件怪备用表。
	/// </summary>
	private static void PopulateVanillaSpecialNpcFallback()
	{
		const string vanillaSource = "Terraria";

		// 哥布林军队（克眼后）
		RegisterVanillaGroup(SpecialNpcKind.Event, EyeOfCthulhu + 0.5f, "Terraria GoblinArmy", vanillaSource,
			NPCID.GoblinPeon, NPCID.GoblinThief, NPCID.GoblinWarrior, NPCID.GoblinSorcerer, NPCID.GoblinArcher);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss | SpecialNpcKind.Event, WallOfFlesh + 0.5f, "Terraria GoblinSummoner", vanillaSource,
			NPCID.GoblinSummoner);

		// 血月（肉前 & 肉后钓鱼精英）
		RegisterVanillaGroup(SpecialNpcKind.Event, EyeOfCthulhu + 0.5f, "Terraria BloodMoon", vanillaSource,
			NPCID.BloodZombie, NPCID.Drippler, NPCID.ZombieMerman, NPCID.EyeballFlyingFish);
		RegisterVanillaGroup(SpecialNpcKind.Event, WallOfFlesh + 0.5f, "Terraria BloodMoonHardmode", vanillaSource,
			NPCID.Clown, NPCID.GoblinShark, NPCID.BloodEelHead);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss | SpecialNpcKind.Event, WallOfFlesh + 0.5f, "Terraria BloodNautilus", vanillaSource,
			NPCID.BloodNautilus);

		// 肉后天气 / 生态精英
		RegisterVanillaGroup(SpecialNpcKind.Miniboss, WallOfFlesh + 0.5f, "Terraria IceGolem", vanillaSource,
			NPCID.IceGolem);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss, WallOfFlesh + 0.5f, "Terraria SandElemental", vanillaSource,
			NPCID.SandElemental);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss, WallOfFlesh + 0.5f, "Terraria BigMimic", vanillaSource,
			NPCID.BigMimicCorruption, NPCID.BigMimicCrimson, NPCID.BigMimicHallow, NPCID.BigMimicJungle);

		// 海盗入侵
		RegisterVanillaGroup(SpecialNpcKind.Event, WallOfFlesh + 0.5f, "Terraria PirateInvasion", vanillaSource,
			NPCID.PirateDeckhand, NPCID.PirateCorsair, NPCID.PirateDeadeye, NPCID.PirateCrossbower, NPCID.PirateCaptain);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss | SpecialNpcKind.Event, WallOfFlesh + 0.5f, "Terraria PirateShip", vanillaSource,
			NPCID.PirateShip);

		// 撒旦军队 T1 / T2 / T3
		RegisterVanillaGroup(SpecialNpcKind.Event, EaterOfWorlds + 0.5f, "Terraria OldOnesArmyT1", vanillaSource,
			NPCID.DD2GoblinT1, NPCID.DD2GoblinBomberT1, NPCID.DD2WyvernT1, NPCID.DD2JavelinstT1, NPCID.DD2SkeletonT1);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss | SpecialNpcKind.Event, EaterOfWorlds + 0.5f, "Terraria DD2DarkMageT1", vanillaSource,
			NPCID.DD2DarkMageT1);

		RegisterVanillaGroup(SpecialNpcKind.Event, TheTwins + 0.5f, "Terraria OldOnesArmyT2", vanillaSource,
			NPCID.DD2GoblinT2, NPCID.DD2GoblinBomberT2, NPCID.DD2WyvernT2, NPCID.DD2JavelinstT2, NPCID.DD2WitherBeastT2);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss | SpecialNpcKind.Event, TheTwins + 0.5f, "Terraria DD2OgreT2", vanillaSource,
			NPCID.DD2OgreT2);

		RegisterVanillaGroup(SpecialNpcKind.Event, EmpressOfLight, "Terraria OldOnesArmyT3", vanillaSource,
			NPCID.DD2GoblinT3, NPCID.DD2GoblinBomberT3, NPCID.DD2WyvernT3, NPCID.DD2JavelinstT3, NPCID.DD2SkeletonT3, NPCID.DD2WitherBeastT3);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss | SpecialNpcKind.Event, EmpressOfLight, "Terraria DD2Betsy", vanillaSource,
			NPCID.DD2DarkMageT3, NPCID.DD2OgreT3, NPCID.DD2Betsy);

		// 日食
		RegisterVanillaGroup(SpecialNpcKind.Event, SkeletronPrime + 0.5f, "Terraria SolarEclipse", vanillaSource,
			NPCID.Reaper, NPCID.Frankenstein, NPCID.SwampThing, NPCID.Vampire, NPCID.VampireBat, NPCID.Eyezor,
			NPCID.Butcher, NPCID.CreatureFromTheDeep, NPCID.Fritz, NPCID.Nailhead, NPCID.Psycho, NPCID.DeadlySphere,
			NPCID.DrManFly, NPCID.ThePossessed);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss | SpecialNpcKind.Event, SkeletronPrime + 0.5f, "Terraria Mothron", vanillaSource,
			NPCID.Mothron);

		// 花后地牢精英
		RegisterVanillaGroup(SpecialNpcKind.Miniboss, Plantera + 0.5f, "Terraria Paladin", vanillaSource,
			NPCID.Paladin);

		// 南瓜月
		RegisterVanillaGroup(SpecialNpcKind.Event, Plantera + 0.5f, "Terraria PumpkinMoon", vanillaSource,
			NPCID.Scarecrow1, NPCID.Scarecrow2, NPCID.Scarecrow3, NPCID.Scarecrow4, NPCID.Scarecrow5,
			NPCID.Scarecrow6, NPCID.Scarecrow7, NPCID.Scarecrow8, NPCID.Scarecrow9, NPCID.Scarecrow10,
			NPCID.Splinterling, NPCID.Hellhound, NPCID.Poltergeist, NPCID.HeadlessHorseman);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss | SpecialNpcKind.Event, Plantera + 0.5f, "Terraria PumpkinMoonBoss", vanillaSource,
			NPCID.MourningWood, NPCID.Pumpking);

		// 霜月
		RegisterVanillaGroup(SpecialNpcKind.Event, Plantera + 0.5f, "Terraria FrostMoon", vanillaSource,
			NPCID.ZombieElf, NPCID.ZombieElfBeard, NPCID.ZombieElfGirl, NPCID.PresentMimic, NPCID.GingerbreadMan,
			NPCID.Yeti, NPCID.ElfCopter, NPCID.Nutcracker, NPCID.NutcrackerSpinning, NPCID.ElfArcher, NPCID.Krampus, NPCID.Flocko);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss | SpecialNpcKind.Event, Plantera + 0.5f, "Terraria FrostMoonBoss", vanillaSource,
			NPCID.Everscream, NPCID.SantaNK1, NPCID.IceQueen);

		// 火星暴乱
		RegisterVanillaGroup(SpecialNpcKind.Event, Golem + 0.5f, "Terraria MartianMadness", vanillaSource,
			NPCID.BrainScrambler, NPCID.RayGunner, NPCID.MartianOfficer, NPCID.GrayGrunt, NPCID.GigaZapper,
			NPCID.ScutlixRider, NPCID.Scutlix, NPCID.MartianWalker);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss | SpecialNpcKind.Event, Golem + 0.5f, "Terraria MartianSaucer", vanillaSource,
			NPCID.MartianSaucer, NPCID.MartianSaucerCore);

		// 四柱（天界入侵）
		RegisterVanillaGroup(SpecialNpcKind.Event, LunaticCultist + 0.5f, "Terraria LunarEvents", vanillaSource,
			NPCID.StardustWormHead, NPCID.StardustCellBig, NPCID.StardustCellSmall, NPCID.StardustJellyfishBig,
			NPCID.StardustSpiderBig, NPCID.StardustSoldier,
			NPCID.SolarCrawltipedeHead, NPCID.SolarDrakomire, NPCID.SolarDrakomireRider, NPCID.SolarSroller,
			NPCID.SolarCorite, NPCID.SolarSolenian, NPCID.SolarSpearman,
			NPCID.NebulaBrain, NPCID.NebulaHeadcrab, NPCID.NebulaBeast, NPCID.NebulaSoldier,
			NPCID.VortexRifleman, NPCID.VortexHornetQueen, NPCID.VortexHornet, NPCID.VortexLarva, NPCID.VortexSoldier);
		RegisterVanillaGroup(SpecialNpcKind.Miniboss | SpecialNpcKind.Event, LunaticCultist + 0.5f, "Terraria LunarTowers", vanillaSource,
			NPCID.LunarTowerSolar, NPCID.LunarTowerVortex, NPCID.LunarTowerNebula, NPCID.LunarTowerStardust);
	}

	private static void RegisterVanillaGroup(
		SpecialNpcKind kind,
		float progression,
		string entryKey,
		string modSource,
		params int[] npcTypes)
	{
		foreach (int npcType in npcTypes)
		{
			RegisterSpecialNpcEntry(npcType, kind, progression, entryKey, modSource);
		}
	}

	private static bool TryFindSpecialEntry(int netId, int type, out SpecialNpcEntry entry)
	{
		if (netId != type && specialNpcByType.TryGetValue(netId, out entry))
		{
			return true;
		}

		return specialNpcByType.TryGetValue(type, out entry);
	}

	private static bool TryFindVanillaRareProgression(int netId, int type, out float progression)
	{
		if (netId != type && vanillaRareProgressions.TryGetValue(netId, out progression))
		{
			return true;
		}

		return vanillaRareProgressions.TryGetValue(type, out progression);
	}

	private static bool IsEligibleSpecialDropTarget(NPC npc)
	{
		if (npc == null || npc.friendly || npc.townNPC || npc.CountsAsACritter || npc.SpawnedFromStatue || npc.immortal)
		{
			return false;
		}

		if (npc.boss)
		{
			return false;
		}

		return true;
	}

	#region 公共判定与价值评估接口

	/// <summary>
	/// 判定敌怪是否属于精英怪（Miniboss）或事件怪（Event），并输出其对应进度。
	/// 未命中时返回 false 且 progression 为 -1f。
	/// </summary>
	public static bool IsEliteOrEventNpc(NPC npc, out float progression)
	{
		if (TryGetSpecialNpcInfo(npc, out SpecialNpcInfo info, includeRare: false))
		{
			progression = info.Progression;
			return true;
		}

		progression = -1f;
		return false;
	}

	/// <summary>
	/// 按 NPC 类型（或 NetID）判定是否属于精英怪或事件怪，并输出其对应进度。
	/// 未命中时返回 false 且 progression 为 -1f。
	/// </summary>
	public static bool IsEliteOrEventNpc(int npcType, out float progression)
	{
		if (TryGetSpecialNpcInfo(npcType, out SpecialNpcInfo info, rarityOverride: 0, includeRare: false))
		{
			progression = info.Progression;
			return true;
		}

		progression = -1f;
		return false;
	}

	/// <summary>
	/// 对运行中敌怪执行前两层判定：第一层为精英/事件怪，第二层为稀有度（npc.rarity &gt; 0）。
	/// 会自动排除雕像怪、友善/城镇 NPC、小动物、无敌实体和正式 Boss，并将多体节分段归并到主体。
	/// </summary>
	public static bool TryGetSpecialNpcInfo(NPC npc, out SpecialNpcInfo info, bool includeRare = true)
	{
		info = default;
		if (npc == null)
		{
			return false;
		}

		NPC realNpc = npc.GetRealNpc() ?? npc;
		if (!IsEligibleSpecialDropTarget(realNpc))
		{
			return false;
		}

		int rarity = Math.Max(realNpc.rarity, 0);
		SpecialNpcKind kind = SpecialNpcKind.None;
		float progression = -1f;
		string entryKey = string.Empty;
		string modSource = string.Empty;

		if (TryFindSpecialEntry(realNpc.netID, realNpc.type, out SpecialNpcEntry entry))
		{
			kind |= entry.Kind;
			progression = entry.Progression;
			entryKey = entry.EntryKey;
			modSource = entry.ModSource;
		}

		if (includeRare && rarity > 0)
		{
			kind |= SpecialNpcKind.Rare;
		}

		if (kind == SpecialNpcKind.None)
		{
			return false;
		}

		float effectiveProgression = ResolveEffectiveProgression(realNpc.netID, realNpc.type, progression);
		info = new SpecialNpcInfo
		{
			Kind = kind,
			Progression = progression,
			EffectiveProgression = effectiveProgression,
			Rarity = rarity,
			EntryKey = entryKey,
			ModSource = modSource
		};
		return true;
	}

	/// <summary>
	/// 按 NPC 类型（或 NetID）执行前两层判定（精英/事件 + 稀有度）。
	/// rarityOverride &lt; 0 时自动从 ContentSamples.NpcsByNetId 读取默认稀有度。
	/// </summary>
	public static bool TryGetSpecialNpcInfo(
		int npcType,
		out SpecialNpcInfo info,
		int rarityOverride = -1,
		bool includeRare = true)
	{
		info = default;
		int sampleType = npcType;
		int rarity = rarityOverride;

		if (ContentSamples.NpcsByNetId.TryGetValue(npcType, out NPC sample))
		{
			if (sample.friendly || sample.townNPC || sample.CountsAsACritter || sample.immortal || sample.boss)
			{
				return false;
			}

			sampleType = sample.type;
			if (rarity < 0)
			{
				rarity = Math.Max(sample.rarity, 0);
			}
		}
		else if (rarity < 0)
		{
			rarity = 0;
		}

		SpecialNpcKind kind = SpecialNpcKind.None;
		float progression = -1f;
		string entryKey = string.Empty;
		string modSource = string.Empty;

		if (TryFindSpecialEntry(npcType, sampleType, out SpecialNpcEntry entry))
		{
			kind |= entry.Kind;
			progression = entry.Progression;
			entryKey = entry.EntryKey;
			modSource = entry.ModSource;
		}

		if (includeRare && rarity > 0)
		{
			kind |= SpecialNpcKind.Rare;
		}

		if (kind == SpecialNpcKind.None)
		{
			return false;
		}

		float effectiveProgression = ResolveEffectiveProgression(npcType, sampleType, progression);
		info = new SpecialNpcInfo
		{
			Kind = kind,
			Progression = progression,
			EffectiveProgression = effectiveProgression,
			Rarity = rarity,
			EntryKey = entryKey,
			ModSource = modSource
		};
		return true;
	}

	private static float ResolveEffectiveProgression(int netId, int type, float entryProgression)
	{
		if (entryProgression >= 0f)
		{
			return entryProgression;
		}

		if (TryFindVanillaRareProgression(netId, type, out float vanillaProgress))
		{
			return vanillaProgress;
		}

		return GetWorldMaxDefeatedBossValue();
	}

	/// <summary>
	/// 将进度值换算为基础进度价值分（月总后平滑加速，方便高阶大型模组提供更优掉落价值）。
	/// </summary>
	public static float EvaluateProgressionScore(float progression)
	{
		float clamped = MathF.Max(progression, 0f);
		if (clamped <= Moonlord)
		{
			return BaseProgressionValue + clamped * ProgressionLinearWeight;
		}

		float moonlordScore = BaseProgressionValue + Moonlord * ProgressionLinearWeight;
		return moonlordScore + (clamped - Moonlord) * PostMoonlordProgressionWeight;
	}

	/// <summary>
	/// 将敌怪稀有度（npc.rarity）换算为倍率；超过 RarityLinearCap 后增速放缓防止异常值爆炸。
	/// </summary>
	public static float EvaluateRarityMultiplier(int rarity)
	{
		if (rarity <= 0)
		{
			return 1f;
		}

		int linearPart = Math.Min(rarity, RarityLinearCap);
		int overflowPart = Math.Max(rarity - RarityLinearCap, 0);
		return 1f + linearPart * RarityStepWeight + overflowPart * RarityHighStepWeight;
	}

	/// <summary>
	/// 按特殊敌怪类别给出价值倍率；传入 None 时返回 1f（纯进度与稀有度计算）。
	/// </summary>
	public static float EvaluateKindMultiplier(SpecialNpcKind kind)
	{
		if ((kind & SpecialNpcKind.Miniboss) != 0)
		{
			return MinibossValueMultiplier;
		}

		if ((kind & SpecialNpcKind.Event) != 0)
		{
			return EventMobValueMultiplier;
		}

		if ((kind & SpecialNpcKind.Rare) != 0)
		{
			return RareOnlyValueMultiplier;
		}

		return 1f;
	}

	/// <summary>
	/// 通用价值评估方法：把任意进度与稀有度（及可选的精英/事件类别）换算为统一的具体价值分。
	/// </summary>
	public static float EvaluateNpcValue(float progression, int rarity, SpecialNpcKind kind = SpecialNpcKind.None)
	{
		return EvaluateProgressionScore(progression)
			* EvaluateRarityMultiplier(rarity)
			* EvaluateKindMultiplier(kind);
	}

	/// <summary>
	/// 对运行中敌怪执行前两层判定并计算具体价值分；未命中则返回 0f。
	/// </summary>
	public static float EvaluateNpcValue(NPC npc, out SpecialNpcInfo info, bool includeRare = true)
	{
		if (!TryGetSpecialNpcInfo(npc, out info, includeRare))
		{
			return 0f;
		}

		return EvaluateNpcValue(info.EffectiveProgression, info.Rarity, info.Kind);
	}

	/// <summary>
	/// 对运行中敌怪执行前两层判定并计算具体价值分；未命中则返回 0f。
	/// </summary>
	public static float EvaluateNpcValue(NPC npc, bool includeRare = true)
	{
		return EvaluateNpcValue(npc, out _, includeRare);
	}

	#endregion
}
