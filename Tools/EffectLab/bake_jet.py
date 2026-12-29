"""Three independent periodic flow fields; the shader supplies the motion and color."""
from pathlib import Path
from random import Random
from PIL import Image

rng = Random(57831)


def field(cells=32, period=512):
    grid = Image.frombytes('L', (cells, cells), rng.randbytes(cells * cells))
    tiles = Image.new('L', (3 * cells, 3 * cells))
    for x in range(3):
        for y in range(3):
            tiles.paste(grid, (x * cells, y * cells))
    return tiles.resize((period, period), Image.Resampling.BICUBIC,
                        box=(cells, cells, 2 * cells, 2 * cells))


if __name__ == '__main__':
    Image.merge('RGB', [field() for _ in range(3)]).save(Path(__file__).parent / 'Assets/JetFlow.png')
