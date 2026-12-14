using KL.DamageSystem;
using KL.Drawing.Snippets;
using Terraria.DataStructures;
using Terraria.ModLoader.IO;

namespace KL.SkillSystem;

public abstract class ModSkill : ILoadable
{
    #region 加载相关接口实现

    public virtual void Load(Mod mod)
    {
        var fullName = GetType().FullName;
        if (fullName != null) Skill.RegisterSkill.Add(fullName, Skill.NewSkill(GetType(),mod));
    }

    public virtual void Unload()
    {
    }

    public virtual void SerializeData(TagCompound tag)
    {
        tag.Add("BasicStatus",(byte)BasicStatus);
        if (IsToggleable) tag.Add("IsEnabled", IsEnabled);
        tag.Add("CurrentCD",CurrentCD);
        tag.Add("CooldownDuration",CooldownDuration);
        tag.Add("MaxCD",MaxCD);
        tag.Add("Stack",Stack);
        tag.Add("MaxStack",MaxStack);
        tag.Add("SkillSlot",SkillSlot);
        tag.Add("Level",Level);
    }
    public virtual void DeserializeData(TagCompound tag)
    {
        if (tag.TryGet("BasicStatus", out byte basicStatus))
        {
            BasicStatus = (Skill.SKillBasicStatus)basicStatus;
        }
        if (IsToggleable) IsEnabled = !tag.ContainsKey("IsEnabled") || tag.GetBool("IsEnabled");
        tag.TryGet("CurrentCD",out CurrentCD);
        tag.TryGet("MaxCD",out MaxCD);
        CooldownDuration = tag.ContainsKey("CooldownDuration") ? tag.GetFloat("CooldownDuration") : MaxCD;
        tag.TryGet("Stack",out Stack);
        tag.TryGet("MaxStack",out MaxStack);
        tag.TryGet("SkillSlot",out SkillSlot);
        tag.TryGet("Level",out Level);
    }

    #endregion

    public Mod Mod { get; set; }
    public Skill Skill { get; set; }
    public Player Player => Main.LocalPlayer;

    #region 默认属性
    //未解锁的技能在Panel中呈现灰白，无法被拖拽。
    public Skill.SKillBasicStatus BasicStatus = Skill.SKillBasicStatus.Lock;

    public virtual bool IsPassiveSkill => false;

    /// <summary>
    /// 是否允许玩家在技能提示中开关此技能。
    /// </summary>
    public virtual bool IsToggleable => false;

    /// <summary>
    /// 可开关技能随角色保存启用状态，旧存档缺少该字段时默认启用。
    /// </summary>
    public bool IsEnabled { get; set; } = true;
    
    /// <summary>本轮剩余的实际冷却秒数，每秒减少 1 秒。</summary>
    public float CurrentCD = 0;
    /// <summary>未经过急速缩减的基础冷却秒数。</summary>
    public float MaxCD = 60;
    /// <summary>本轮开始时确定的实际冷却时长，用于进度显示与存档。</summary>
    public float CooldownDuration;

    public int Stack = 1;
    public int MaxStack = 1;
    public int Level = 0;

    /// <summary>
    /// 当前最大等级，默认 5。技能可覆写为固定值或根据玩家/世界进度动态计算，返回值应至少为 1。
    /// 此规则不写入存档；上限降低时保留已有等级，只禁止继续升级。
    /// </summary>
    public virtual int MaxLevel => 5;

    public virtual SkillUnlockCondition UnlockCondition { get; set; } =
        SkillUnlockCondition.ByItemsAndSkillPoint(10, new SkillUnlockItem(ItemID.Wood, 10));

    /// <summary>
    /// 前置技能列表。返回需要的前置技能类型数组。
    /// </summary>
    public virtual Type[] PrerequisiteSkills => Array.Empty<Type>();

    #endregion


    //这个技能如果被装备到技能槽中，则会有对应的slot位置，否则为-1
    public int SkillSlot = -1;
    
    protected Asset<Texture2D> _skillIcon;

    /// <summary>
    /// 技能默认路径
    /// </summary>
    protected string SkillTexturePath => (GetType().Namespace + "." + GetType().Name).Replace('.', '/');
    public virtual Asset<Texture2D> SkillIcon
    {
        get
        {
            return _skillIcon ??= ModContent.Request<Texture2D>(SkillTexturePath, AssetRequestMode.ImmediateLoad);
        }
        set { _skillIcon = value; }
    }

    
    /// <summary>
    /// 可以在Skill图标绘制前执行自己的绘制，也可以取消掉Skill的绘制。传入的effect为CD效果，默认为扇形倒计时。
    /// </summary>
    /// <param name="position"></param>
    /// <param name="scale"></param>
    /// <param name="effect"></param>
    /// <returns></returns>
    public virtual bool PreDrawSkillIcon(Vector2 position, Vector2 scale,Color color, Effect effect=null)
    {
        return true;
    }

    public virtual void PostDrawSkillIcon(Vector2 position, Vector2 scale,Color color,Effect effect=null)
    {
        
    }

    public virtual void Initialize()
    {
    }

    /// <summary>
    /// 所有已经解锁的技能会在ResetEffects时调用
    /// </summary>
    /// <param name="player"></param>
    public virtual void ResetEffects(Player player)
    {
    }

    /// <summary>
    /// 所有已经解锁的技能会在更新饰品之后的时机调用
    /// </summary>
    public virtual void UpdateEquips(Player player)
    {
    }

    /// <summary>
    /// 在变动CD前调用，返回false则不更新CD
    /// </summary>
    /// <returns></returns>
    public virtual bool PreUpdateCD()
    {
        return true;
    }

    public virtual bool CanUseSkill()
    {
        return  true;
    }

    /// <summary>
    /// 检查指定的前置技能是否已生效。
    /// "生效"的定义：必须解锁该技能，并且如果是可开关类型的技能，也必须开启。
    /// </summary>
    /// <param name="prerequisiteSkillType">前置技能的类型</param>
    /// <param name="skillPlayer">技能玩家实例，如果为 null 则尝试从当前玩家获取</param>
    /// <returns>如果前置技能已生效返回 true，否则返回 false</returns>
    public bool IsPrerequisiteSkillActive(Type prerequisiteSkillType, KLSkillModPlayer skillPlayer = null)
    {
        if (prerequisiteSkillType == null || !prerequisiteSkillType.IsSubclassOf(typeof(ModSkill)))
        {
            return false;
        }

        skillPlayer ??= Player.GetModPlayer<KLSkillModPlayer>();
        if (skillPlayer == null)
        {
            return false;
        }

        // 检查技能是否已解锁
        if (!skillPlayer.UnlockedSkill.ContainsKey(prerequisiteSkillType.Name))
        {
            return false;
        }

        // 获取技能实例
        var prerequisiteSkill = skillPlayer.UnlockedSkill[prerequisiteSkillType.Name];
        if (prerequisiteSkill == null)
        {
            return false;
        }

        // 检查技能基本状态是否为已解锁
        if (prerequisiteSkill.BasicStatus != Skill.SKillBasicStatus.UnLock)
        {
            return false;
        }

        // 如果是可开关的技能，还需要检查是否开启
        if (prerequisiteSkill.ModSkill != null && prerequisiteSkill.ModSkill.IsToggleable && !prerequisiteSkill.ModSkill.IsEnabled)
        {
            return false;
        }

        return true;
    }

    /// <summary>
    /// 检查所有前置技能是否都已生效。
    /// </summary>
    /// <param name="skillPlayer">技能玩家实例，如果为 null 则尝试从当前玩家获取</param>
    /// <returns>如果所有前置技能都已生效返回 true，否则返回 false</returns>
    public bool AreAllPrerequisitesActive(KLSkillModPlayer skillPlayer = null)
    {
        if (PrerequisiteSkills == null || PrerequisiteSkills.Length == 0)
        {
            return true;
        }

        skillPlayer ??= Player.GetModPlayer<KLSkillModPlayer>();

        foreach (var prerequisiteType in PrerequisiteSkills)
        {
            if (!IsPrerequisiteSkillActive(prerequisiteType, skillPlayer))
            {
                return false;
            }
        }

        return true;
    }
    public virtual bool PreUseSkill(IEntitySource source = null)
    {
        return true;
    }

    public virtual void OnLockSkill()
    {

    }

    public virtual void OnUnlockSkillAdded()
    {

    }

    /// <summary>
    /// 默认情况下，只有已解锁的技能才能被拖拽到技能面板中
    /// </summary>
    /// <returns></returns>
    public virtual bool CanDragInSkillPanel()
    {
        return BasicStatus == Skill.SKillBasicStatus.UnLock;
    }

    public virtual bool CanDragInSkillBar()
    {
        return true;
    }

    public virtual void OnRightClickInSkillPanel()
    {
        //PrintText(6);
    }

    public virtual void TryLevelUp()
    {
        if (Level < Math.Max(1, MaxLevel)) Level++;
    }

    public virtual void TryLevelDown()
    {
        if(Level>1) Level--;
    }

    /// <summary>
    /// 判定是否可以解锁技能
    /// </summary>
    /// <returns></returns>
    public virtual bool TryUnlockSkill(KLSkillModPlayer skillPlayer)
    {
        return UnlockCondition.TryUnlock(skillPlayer, this);
    }

    /// <summary>
    /// 解锁技能时调用
    /// </summary>
    public virtual void OnUnlockSkill()
    {
    }

    public virtual string GetUnlockConditionDescription(KLSkillModPlayer skillPlayer)
    {
        return UnlockCondition.GetDescription(skillPlayer, this);
    }

    public virtual bool TryGetToolTip(ref string name, ref  string level, ref string desc)
    {
        //name = GetType().Name;
        level = $"Lv. {Level} / {Math.Max(1, MaxLevel)}";
        //desc = "造成100" +ElementType.Fire.GetIcon(offsetY:6,size:48) + "火元素伤害";

        /*if (BasicStatus == Skill.SKillBasicStatus.Lock)
        {
            string unlockConditionText = GetUnlockConditionDescription();
            if (!string.IsNullOrWhiteSpace(unlockConditionText))
            {
                desc += $"\n\n解锁条件:\n{unlockConditionText}";
            }
        }*/
        return true;
    }
}
