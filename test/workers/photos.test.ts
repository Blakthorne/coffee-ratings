// What Dialed does to a photo, with Cloudflare's own image binding (its local stand-in)
// and a real bucket.
import { reset } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { stripMetadata } from '../../src/photos/jpeg.ts';
import { PhotoError, r2Photos } from '../../src/photos/store.ts';
import { fixedClock } from '../../src/time/time.ts';

beforeEach(() => reset());

const photos = (folder = '1') => r2Photos(env.PHOTOS, env.IMAGES, folder);
const text = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes);
const read = async (key: string) => new Uint8Array((await (await env.PHOTOS.get(key))?.arrayBuffer()) ?? []);
const sizeOf = async (data: Uint8Array) => {
  const info = await env.IMAGES.info(new Blob([new Uint8Array(data)]).stream());
  return 'width' in info ? [info.width, info.height] : null;
};

/** A plain PNG, made by hand: the runtime has no canvas. */
async function png(width: number, height: number): Promise<Uint8Array> {
  const crcOf = (data: Uint8Array) => {
    let crc = ~0;
    for (const byte of data) {
      crc ^= byte;
      for (let k = 0; k < 8; k += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    return ~crc >>> 0;
  };
  const u32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const chunk = (type: string, data: Uint8Array) => {
    const body = new Uint8Array([...new TextEncoder().encode(type), ...data]);
    return [...u32(data.length), ...body, ...u32(crcOf(body))];
  };
  // One byte a pixel, gray, each row led by its filter byte.
  const rows = new Uint8Array((width + 1) * height).fill(120);
  for (let y = 0; y < height; y += 1) rows[y * (width + 1)] = 0;
  const packed = new Response(new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate')));
  return new Uint8Array([
    ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    ...chunk('IHDR', new Uint8Array([...u32(width), ...u32(height), 8, 0, 0, 0, 0])),
    ...chunk('IDAT', new Uint8Array(await packed.arrayBuffer())),
    ...chunk('IEND', new Uint8Array()),
  ]);
}

/** The same JPEG with an Exif block, a location in it, and a comment, as a phone adds. */
function withLocation(jpeg: Uint8Array): Uint8Array {
  const segment = (marker: number, body: string) => {
    const data = new TextEncoder().encode(body);
    return [0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 255, ...data];
  };
  const extra = [...segment(0xe1, 'Exif\0\0GPS 27.9N 82.8W'), ...segment(0xfe, 'taken at home')];
  return new Uint8Array([...jpeg.subarray(0, 2), ...extra, ...jpeg.subarray(2)]);
}

describe('a stored photo', () => {
  it('is a JPEG no longer than 2048 px, with a square thumbnail, named by its hash', async () => {
    const stored = await photos().save(new Blob([await png(3000, 1500)]));
    expect(stored).toMatchObject({ width: 2048, height: 1024 });
    const full = await read(`1/${stored.sha}.jpg`);
    expect([full[0], full[1]]).toEqual([0xff, 0xd8]);
    expect(await sizeOf(full)).toEqual([2048, 1024]);
    expect(await sizeOf(await read(`1/${stored.sha}-thumb.jpg`))).toEqual([480, 480]);
    expect(await photos().measure(stored.sha)).toEqual({ width: 2048, height: 1024, bytes: full.length });
  });

  it('is never made bigger than it was', async () => {
    expect(await photos().save(new Blob([await png(300, 200)]))).toMatchObject({ width: 300, height: 200 });
  });

  it('carries no location, comment or other metadata', async () => {
    const { sha } = await photos().save(new Blob([await png(300, 200)]));
    const plain = await read(`1/${sha}.jpg`);
    const tagged = withLocation(plain);
    expect(text(tagged)).toContain('27.9N');
    expect(stripMetadata(tagged)).toEqual(plain);
    expect(await sizeOf(stripMetadata(tagged))).toEqual([300, 200]);
    const stored = await photos().save(new Blob([tagged]));
    for (const name of [`${stored.sha}.jpg`, `${stored.sha}-thumb.jpg`]) {
      const file = text(await read(`1/${name}`));
      expect(file).not.toContain('Exif');
      expect(file).not.toContain('27.9N');
      expect(file).not.toContain('taken at home');
    }
  });

  it('is refused when it is not a photo', async () => {
    await expect(photos().save(new Blob(['not a picture']))).rejects.toThrow(PhotoError);
  });

  it('is out of reach of anyone else', async () => {
    const { sha } = await photos('1').save(new Blob([await png(30, 20)]));
    expect(await photos('1').open(`${sha}.jpg`)).not.toBeNull();
    expect(await photos('2').open(`${sha}.jpg`)).toBeNull();
    expect(await photos('2').measure(sha)).toBeNull();
  });

  it('can be measured even when it was put there by hand', async () => {
    const { sha } = await photos().save(new Blob([await png(30, 20)]));
    await env.PHOTOS.put(`1/${sha}.jpg`, await read(`1/${sha}.jpg`));
    expect(await photos().measure(sha)).toMatchObject({ width: 30, height: 20 });
  });

  it('goes with the sweep only when unused and old, and only from its own folder', async () => {
    const [kept, unused] = [
      await photos().save(new Blob([await png(30, 20)])),
      await photos().save(new Blob([await png(40, 20)])),
    ];
    await photos('11').save(new Blob([await png(50, 20)]));
    const inUse = new Set([kept.sha]);
    const at = (iso: string) => fixedClock(iso).now().epochMilliseconds;
    expect(await photos().sweep(inUse, at('2020-01-01T00:00:00Z'))).toBe(0);
    expect(await photos().sweep(inUse, at('2100-01-01T00:00:00Z'))).toBe(2);
    expect(await photos().measure(kept.sha)).not.toBeNull();
    expect(await photos().measure(unused.sha)).toBeNull();
    expect((await env.PHOTOS.list({ prefix: '11/' })).objects).toHaveLength(2);
  });
});
