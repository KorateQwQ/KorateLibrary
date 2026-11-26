#if DEBUG
using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Graphics;

namespace KL.Diagnostics.Dps;

// Shared by the real SUI body and the standalone FNA preview. No textures are generated here.
internal sealed class DpsDrawing(Texture2D pixel, DynamicSpriteFont font, Func<string, string> text)
{
    internal const int RowTop = 240, RowHeight = 48;
    internal static int Capacity(int height) => Math.Max(1, (height - RowTop - 38) / RowHeight);
    internal static Rectangle CloseButton(int width) => new(width - 54, 18, 32, 30);
    internal static Rectangle PauseButton(int width) => new(width - 224, 166, 94, 30);
    internal static Rectangle ClearButton(int width) => new(width - 120, 166, 96, 30);
    internal static Rectangle FilterButton(int width) => new(24, 166, width - 264, 30);
    internal static Rectangle PreviousButton(int width, int height) => new(width - 84, height - 31, 26, 24);
    internal static Rectangle NextButton(int width, int height) => new(width - 52, height - 31, 26, 24);
    private static readonly Color Ink = new(229, 237, 246), Muted = new(145, 161, 183), Accent = new(102, 215, 195);
    private static string Number(double value) => value >= 1_000_000_000 ? (value / 1_000_000_000).ToString("0.##") + "B" :
        value >= 10_000_000 ? (value / 1_000_000).ToString("0.##") + "M" : value.ToString("N0");

    internal float TextWidth(string value, float size)
    {
        // XNB glyph rectangles can extend beyond their advance width; reserve their drawn bounds too.
        float pen = 0, right = 0;
        bool first = true;
        foreach (char c in value)
        {
            var glyph = font.SpriteCharacters.TryGetValue(c, out var data) ? data : font.DefaultCharacterData;
            pen += first ? Math.Max(0, glyph.Kerning.X) : font.CharacterSpacing + glyph.Kerning.X;
            right = Math.Max(right, pen + glyph.Padding.X + glyph.Glyph.Width);
            pen += glyph.Kerning.Y + glyph.Kerning.Z;
            first = false;
        }
        return Math.Max(right, font.MeasureString(value).X) * size / font.LineSpacing;
    }

    internal void Draw(SpriteBatch batch, Vector2 origin, int width, int height, float scale,
        DamageCapture capture, int offset, Func<DamageSource, (string Name, string Identity)> describe, Vector2 mouse)
    {
        Vector2 localMouse = mouse - origin;
        Point mousePoint = new((int)localMouse.X, (int)localMouse.Y);
        var book = capture.Selected;
        var rows = book.SortedEntries;
        double seconds = book.Seconds(capture.Tick);
        int capacity = Capacity(height);
        offset = Math.Clamp(offset, 0, Math.Max(0, rows.Count - capacity));

        void Box(float x, float y, float w, float h, Color color)
        {
            float left = MathF.Round((origin.X + x) * scale) / scale;
            float top = MathF.Round((origin.Y + y) * scale) / scale;
            float right = MathF.Round((origin.X + x + w) * scale) / scale;
            float bottom = MathF.Round((origin.Y + y + h) * scale) / scale;
            batch.Draw(pixel, new Vector2(left, top), null, color, 0, Vector2.Zero,
                new Vector2(right - left, bottom - top) / new Vector2(pixel.Width, pixel.Height), SpriteEffects.None, 0);
        }
        void Label(string value, float x, float y, float size, Color color, float maxWidth = float.MaxValue, bool right = false)
        {
            float factor = size / font.LineSpacing;
            if (TextWidth(value, size) > maxWidth)
            {
                int low = 0, high = value.Length;
                while (low < high)
                {
                    int mid = (low + high + 1) / 2;
                    if (TextWidth(value[..mid] + "...", size) <= maxWidth) low = mid;
                    else high = mid - 1;
                }
                value = value[..low] + "...";
            }
            if (right) x -= TextWidth(value, size);
            var point = origin + new Vector2(x, y);
            point = new Vector2(MathF.Round(point.X * scale), MathF.Round(point.Y * scale)) / scale;
            batch.DrawString(font, value, point, color, 0, Vector2.Zero, factor, SpriteEffects.None, 0);
        }
        void Button(Rectangle rect, string value)
        {
            bool hover = rect.Contains(mousePoint);
            Box(rect.X, rect.Y, rect.Width, rect.Height, hover ? new Color(55, 74, 94) : new Color(35, 48, 65));
            Label(value, rect.X + 10, rect.Y + 6, 17, Ink, rect.Width - 16);
        }

        Box(0, 0, width, height, new Color(16, 23, 34));
        Box(0, 0, width, 2, Accent);
        Box(0, height - 1, width, 1, new Color(55, 70, 87));
        Label(text("Title"), 24, 14, 32, Ink);
        Label("DEBUG / LOCAL", 25, 49, 14, Muted);
        Button(CloseButton(width), "x");

        float cardWidth = (width - 64) / 3f;
        string[] headings = [text("AverageDps"), text("TotalDamage"), text("Duration")];
        string[] values = [Number(book.Dps(capture.Tick)), Number(book.TotalDamage),
            TimeSpan.FromSeconds(seconds).ToString(seconds >= 3600 ? @"hh\:mm\:ss" : @"mm\:ss")];
        for (int i = 0; i < 3; i++)
        {
            float x = 24 + i * (cardWidth + 8);
            Box(x, 78, cardWidth, 74, new Color(24, 34, 48));
            Label(headings[i], x + 12, 85, 17, Muted, cardWidth - 24);
            Label(values[i], x + 12, 108, 34, i == 0 ? Accent : Ink, cardWidth - 24);
        }

        var filter = FilterButton(width);
        Box(24, 172, 18, 18, Muted);
        Box(26, 174, 14, 14, new Color(16, 23, 34));
        if (capture.BossOnly) Box(28, 176, 10, 10, Accent);
        Label(text("BossOnly"), 50, 172, 17, filter.Contains(mousePoint) ? Accent : Ink, filter.Width - 28);
        Button(PauseButton(width), text(capture.Recording ? "Pause" : "Resume"));
        Button(ClearButton(width), text("Clear"));

        float damageX = width - 210, dpsX = width - 112, shareX = width - 26;
        float sourceWidth = width - 356;
        Label(text("Source"), 24, 211, 17, Muted, sourceWidth);
        Label(text("DamageHits"), damageX, 211, 17, Muted, 110, true);
        Label("DPS", dpsX, 211, 17, Muted, 88, true);
        Label(text("Share"), shareX, 211, 17, Muted, 80, true);
        Box(24, 234, width - 48, 1, new Color(49, 63, 81));

        for (int i = 0; i < capacity && offset + i < rows.Count; i++)
        {
            var row = rows[offset + i];
            var info = describe(row.Source);
            int y = RowTop + i * RowHeight;
            double share = row.Damage / (double)book.TotalDamage;
            if ((offset + i) % 2 == 0) Box(20, y, width - 40, RowHeight, new Color(21, 30, 43));
            Label(info.Name, 26, y + 1, 21, Ink, sourceWidth);
            Label(info.Identity, 26, y + 24, 16, Muted, sourceWidth);
            Box(26, y + 44, sourceWidth, 2, new Color(37, 51, 65));
            Box(26, y + 44, (float)(sourceWidth * share), 2, Accent * .8f);
            Label(Number(row.Damage), damageX, y + 1, 21, Ink, 110, true);
            Label(Number(row.Hits) + " " + text("Hits"), damageX, y + 24, 16, Muted, 110, true);
            Label(Number(row.Damage / Math.Max(1d / 60, seconds)), dpsX, y + 10, 20, Ink, 88, true);
            Label(share.ToString("P1"), shareX, y + 10, 19, Accent, 80, true);
        }
        if (rows.Count == 0)
        {
            Label(text("Empty"), 26, RowTop + 42, 20, Ink, width - 52);
            Label(text(capture.BossOnly ? "EmptyBoss" : "EmptyAll"), 26, RowTop + 77, 16, Muted, width - 52);
        }

        Box(24, height - 38, width - 48, 1, new Color(49, 63, 81));
        Box(25, height - 23, 6, 6, capture.Recording ? Accent : new Color(239, 191, 111));
        string range = rows.Count == 0 ? "0 / 0" : $"{offset + 1}–{Math.Min(rows.Count, offset + capacity)} / {rows.Count}";
        Label(text(capture.Recording ? "Recording" : "Paused"), 40, height - 30, 14, Muted, width - 250);
        Label(range, width - 100, height - 29, 14, Muted, 150, true);
        Button(PreviousButton(width, height), "<");
        Button(NextButton(width, height), ">");
    }
}
#endif
