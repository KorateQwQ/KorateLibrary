// Node 22+. Pixel source uses one character per logical texel. No native packages.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const file = name => new URL(name, import.meta.url);
const { palette, texelScale: scale, entries } = JSON.parse(readFileSync(file('parts.source.json'), 'utf8'));
const width = 264, height = 112;
const stride = 1 + 4 * width;
const raw = Buffer.alloc(stride * height); // PNG filter byte 0 before each row.
const colors = new Map(Object.entries(palette).map(([key, value]) => [key,
  value === 'transparent' ? 0 : parseInt(value.slice(1) + 'ff', 16)]));
const layout = { long: [2, 4], short: [76, 4], hub: [130, 4], missile: [158, 4], wingGuide: [196, 4] };
const manifest = { image: 'parts.png', width, height, texelScale: scale, frames: {} };
for (let i = 0; i < 8; ++i) layout['drone' + i * 45] = [2 + (i % 4) * 48, 36 + Math.floor(i / 4) * 38];
assert.deepEqual(Object.keys(entries).sort(), Object.keys(layout).sort());
for (const [name, [x, y]] of Object.entries(layout)) {
  const { rows, roll, ...anchors } = entries[name];
  const w = rows[0].length, h = rows.length;
  const rect = [x, y, w * scale, h * scale];
  assert(rect[0] + rect[2] + 2 <= width && rect[1] + rect[3] + 2 <= height, name);
  for (const { rect: [a, b, c, d] } of Object.values(manifest.frames)) {
    assert(x + rect[2] + 2 <= a || y + rect[3] + 2 <= b || a + c + 2 <= x || b + d + 2 <= y, name);
  }
  const frame = manifest.frames[name] = roll === undefined ? { rect } : { rect, roll };
  for (const [key, [u, v]] of Object.entries(anchors)) {
    assert(u >= 0 && v >= 0 && u < w && v < h, name + ':' + key);
    frame[key] = [(u + 0.5) * scale, (v + 0.5) * scale];
  }
  if (roll !== undefined) {
    assert.equal(rows[anchors.muzzle[1]][anchors.muzzle[0]], 'c', name + ' muzzle');
    assert.deepEqual([w, h, ...frame.origin, ...frame.muzzle], [21, 15, 19, 15, 39, 15]);
  }
  for (let j = 0; j < h; j++) {
    assert.equal(rows[j].length, w, name + ' row ' + j);
    for (let i = 0; i < w; i++) {
      const rgba = colors.get(rows[j][i]);
      assert.notEqual(rgba, undefined, name + ' unknown color');
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        raw.writeUInt32BE(rgba, (y + j * scale + dy) * stride + 1 + (x + i * scale + dx) * 4);
      }
    }
  }
}

const rig = JSON.parse(readFileSync(file('poses.json'), 'utf8'));
for (const name of rig.drawOrder) {
  const part = rig.parts[name];
  assert(part.frame in manifest.frames && part.scale > 0, name);
  if (name !== 'hub') for (const pose of Object.values(rig.poses)) assert(Number.isFinite(pose[name]));
}

function u32(value) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(value);
  return b;
}
function chunk(tag, data) {
  const bytes = Buffer.concat([Buffer.from(tag), data]);
  return Buffer.concat([u32(data.length), bytes, u32(crc32(bytes))]);
}
const png = Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'),
  chunk('IHDR', Buffer.concat([u32(width), u32(height), Buffer.from([8, 6, 0, 0, 0])])),
  chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))
]);
const metadata = JSON.stringify(manifest, null, 2) + String.fromCharCode(10);
if (process.argv.includes('--check')) {
  assert.deepEqual(JSON.parse(readFileSync(file('parts.json'), 'utf8')), manifest);
  // Compare decoded scanlines so zlib versions can use different compression.
  const { inflateSync } = await import('node:zlib');
  const saved = readFileSync(file('parts.png'));
  assert(saved.subarray(0, 33).equals(png.subarray(0, 33)));
  const length = saved.readUInt32BE(33);
  assert(saved.subarray(33).equals(Buffer.concat([chunk('IDAT', saved.subarray(41, 41 + length)), chunk('IEND', Buffer.alloc(0))])));
  assert(inflateSync(saved.subarray(41, 41 + length)).equals(raw), 'PNG differs from pixel source');
} else {
  writeFileSync(file('parts.png'), png);
  writeFileSync(file('parts.json'), metadata);
}
console.log('StarPatrol: %d frames, %d x %d, 8 roll angles.', Object.keys(entries).length, width, height);
