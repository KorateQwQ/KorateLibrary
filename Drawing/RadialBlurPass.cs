using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace KL.Drawing;

internal static class RadialBlurPass
{
    private static int MaxSamples => 16;
    private static float FilterWidth => .68f;

    // 在原有场景批次中调用，完成后与 SwitchRender 一样留一个开启的 Immediate 批次。
    internal static void DrawScreen(SpriteBatch batch, Effect effect, RenderTarget2D scene, ref RenderTarget2D scratch,
        Vector2 center, float strength, int iterations)
    {
        var device = scene.GraphicsDevice;
        if (scratch == null || scratch.IsDisposed || scratch.GraphicsDevice != device ||
            scratch.Width != scene.Width || scratch.Height != scene.Height || scratch.Format != scene.Format)
        {
            scratch?.Dispose();
            // 跟随源格式：普通 screenTarget 为 Color，不再复制到通用 Vector4，也不截断 HDR 输入。
            scratch = new RenderTarget2D(device, scene.Width, scene.Height, true, scene.Format, DepthFormat.None);
        }

        batch.End();
        device.SetRenderTarget(scratch);
        batch.Begin(SpriteSortMode.Immediate, BlendState.Opaque, SamplerState.PointClamp, DepthStencilState.None, RasterizerState.CullNone);
        batch.Draw(scene, Vector2.Zero, Color.White);
        batch.End();
        // 解绑时由 FNA 生成 mip 链。两次绘制均覆盖整张目标，不额外 Clear。
        device.SetRenderTarget(scene);
        batch.Begin(SpriteSortMode.Immediate, BlendState.Opaque, SamplerState.LinearClamp, DepthStencilState.None, RasterizerState.CullNone);
        DrawFromMip(batch, effect, scratch, center, strength, iterations);
    }

    internal static void DrawFromMip(SpriteBatch batch, Effect effect, Texture2D source, Vector2 center, float strength, int iterations)
    {
        if (source.LevelCount == 1 && (source.Width > 1 || source.Height > 1))
            throw new ArgumentException("Radial blur requires a mipmapped source.", nameof(source));
        // 旧接口的 strength 是每步比例，不是整段长度。降低采样预算不能缩短冲击距离。
        int samples = Math.Clamp(iterations, 2, MaxSamples);
        float step = strength * Math.Max(0, iterations - 1) / (samples - 1);
        Vector2 size = new(source.Width, source.Height);
        effect.Parameters["ray"].SetValue(new Vector4(center / size, step, samples));
        effect.Parameters["filterPixels"].SetValue(size * FilterWidth);
        effect.CurrentTechnique.Passes[0].Apply();
        batch.Draw(source, Vector2.Zero, Color.White);
    }
}
