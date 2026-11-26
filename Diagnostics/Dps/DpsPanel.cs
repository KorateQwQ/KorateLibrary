#if DEBUG
using System;
using System.Collections.Generic;
using KL.Drawing;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using SilkyUIFramework;
using SilkyUIFramework.Attributes;
using SilkyUIFramework.Elements;
using SilkyUIFramework.Extensions;
using SilkyUIFramework.Layout;
using Terraria;
using Terraria.GameContent;
using Terraria.Localization;
using Terraria.ModLoader;

namespace KL.Diagnostics.Dps;

[RegisterUI("Vanilla: Mouse Text", "KL: Debug DPS")]
public sealed class DpsPanel : BaseBody
{
    private DpsDrawing drawing;
    private int offset, panelWidth = 680, panelHeight = 566;
    private readonly List<(UIView View, Func<Rectangle> Bounds)> controls = new();
    private readonly Dictionary<DamageSource, (string Name, string Identity)> names = new();
    private GameCulture culture;
    private SUIDraggableView header;

    public DpsPanel()
    {
        Enabled = false;
        Border = 0;
        Padding = new Margin(0);
        BackgroundColor = Color.Transparent;
        SetSize(panelWidth, panelHeight);
        SetLeft(24);
        SetTop(100);
    }

    internal static string Text(string key) => Language.GetTextValue("Mods.KL.DebugDps." + key);

    protected override void OnInitialize()
    {
        base.OnInitialize();
        drawing = new(TextureAssets.MagicPixel.Value, FontManager.HarmonyOS_Sans_SC.Value, Text);
        header = new SUIDraggableView(this)
        {
            Positioning = Positioning.Absolute, Border = 0, BackgroundColor = Color.Transparent
        }.Join(this);
        header.SetHeight(68);
        AddButton(() => DpsDrawing.CloseButton(panelWidth), () => Enabled = false);
        AddButton(() => DpsDrawing.FilterButton(panelWidth), () =>
        {
            DpsSystem.Capture.BossOnly = !DpsSystem.Capture.BossOnly;
            offset = 0;
        });
        AddButton(() => DpsDrawing.PauseButton(panelWidth), () => DpsSystem.Capture.Recording = !DpsSystem.Capture.Recording);
        AddButton(() => DpsDrawing.ClearButton(panelWidth), () => { DpsSystem.Capture.Clear(); offset = 0; });
        AddButton(() => DpsDrawing.PreviousButton(panelWidth, panelHeight), () => Scroll(-DpsDrawing.Capacity(panelHeight)));
        AddButton(() => DpsDrawing.NextButton(panelWidth, panelHeight), () => Scroll(DpsDrawing.Capacity(panelHeight)));
    }

    private void AddButton(Func<Rectangle> rectangle, Action action)
    {
        var button = new UIView { Positioning = Positioning.Absolute, Border = 0, BackgroundColor = Color.Transparent }.Join(this);
        button.LeftMouseClick += (_, _) => action();
        controls.Add((button, rectangle));
    }

    private void Scroll(int delta) => offset = Math.Clamp(offset + delta, 0,
        Math.Max(0, DpsSystem.Capture.Selected.SortedEntries.Count - DpsDrawing.Capacity(panelHeight)));

    public override void OnMouseWheel(UIScrollWheelEvent evt)
    {
        base.OnMouseWheel(evt);
        if (evt.ScrollElement != null || evt.ScrollDelta == 0) return;
        Scroll(evt.ScrollDelta > 0 ? -3 : 3);
        evt.LockScroll(this);
    }

    protected override void UpdateStatus(GameTime gameTime)
    {
        base.UpdateStatus(gameTime);
        var screen = GraphicsDeviceHelper.GetBackBufferSizeByUIScale();
        panelWidth = Math.Min(680, (int)screen.Width - 24);
        panelHeight = Math.Min(566, (int)screen.Height - 24);
        SetSize(panelWidth, panelHeight, 0, 0);
        header.SetWidth(panelWidth - 64, 0);
        // Clamp the final position, including the framework's drag offset, on resize and UI scale changes.
        float x = Math.Clamp(24 + DragOffset.X, 0, Math.Max(0, screen.Width - panelWidth));
        float y = Math.Clamp(100 + DragOffset.Y, 0, Math.Max(0, screen.Height - panelHeight));
        DragOffset = new Vector2(x - 24, y - 100);
        foreach (var control in controls)
        {
            Rectangle rect = control.Bounds();
            control.View.SetLeft(rect.X, 0, 0);
            control.View.SetTop(rect.Y, 0, 0);
            control.View.SetSize(rect.Width, rect.Height, 0, 0);
        }
        Scroll(0);
        if (culture != Language.ActiveCulture)
        {
            names.Clear();
            culture = Language.ActiveCulture;
        }
    }

    private (string Name, string Identity) Describe(DamageSource source)
    {
        if (names.TryGetValue(source, out var result)) return result;
        var content = source.IsProjectile ? (ModType)ProjectileLoader.GetProjectile(source.Type) : ItemLoader.GetItem(source.Type);
        string name = source.IsProjectile ? Lang.GetProjectileName(source.Type).Value : Lang.GetItemNameValue(source.Type);
        string identity = $"{Text(source.IsProjectile ? "Projectile" : "Item")} #{source.Type} · {content?.FullName ?? "Terraria"}";
        result = (name, identity);
        names.Add(source, result);
        return result;
    }

    protected override void Draw(GameTime gameTime, SpriteBatch spriteBatch)
    {
        base.Draw(gameTime, spriteBatch);
        var origin = new Vector2(Bounds.X, Bounds.Y);
        drawing.Draw(spriteBatch, origin, panelWidth, panelHeight, SilkyUI.TransformMatrix.M11,
            DpsSystem.Capture, offset, Describe, Main.MouseScreen);
        int row = (int)(Main.mouseY - origin.Y - DpsDrawing.RowTop) / DpsDrawing.RowHeight;
        var entries = DpsSystem.Capture.Selected.SortedEntries;
        if (IsMouseHovering && Main.mouseY >= origin.Y + 78 && Main.mouseY < origin.Y + 152)
        {
            var book = DpsSystem.Capture.Selected;
            Main.instance.MouseText($"{Text("TotalDamage")}: {book.TotalDamage:N0}\n" +
                $"{Text("AverageDps")}: {book.Dps(DpsSystem.Capture.Tick):N2}");
        }
        if (IsMouseHovering && Main.mouseY >= origin.Y + DpsDrawing.RowTop &&
            row >= 0 && row < DpsDrawing.Capacity(panelHeight) && row + offset < entries.Count)
        {
            var entry = entries[row + offset];
            var info = Describe(entry.Source);
            Main.instance.MouseText(info.Name + "\n" + info.Identity +
                $"\n{Text("DamageHits")}: {entry.Damage:N0} / {entry.Hits:N0}");
        }
    }
}
#endif
