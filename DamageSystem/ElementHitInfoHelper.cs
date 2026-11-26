using System.Collections.Generic;
using Microsoft.Xna.Framework;

namespace KL.DamageSystem;

internal static class ElementTables
{
    public static readonly Dictionary<ElementType, byte> TypeToId = new()
    {
        [ElementType.Fire] = 1,
        [ElementType.Ice] = 2,
        [ElementType.Lightning] = 3,
        [ElementType.Wind] = 4,
        [ElementType.Water] = 5,
    };

    // id -> Color：Strike 端解码出 id 后用于染色飘字
    public static readonly Dictionary<byte, Color> IdToColor = new()
    {
        [1] = new Color(255, 60, 40),
        [2] = new Color(120, 210, 255),
        [3] = new Color(255, 207, 73),
        [4] = new Color(150, 255, 200),
        [5] = new Color(0, 146, 255, 255),
    };

}
