import { describe, expect, it } from 'vitest';
import { encodeGrayPng, pngDataUrl, toGray } from '@/features/check-in/encode-png';
import { MAX_SIGNATURE_BYTES } from '@/features/check-in/signature-size';

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const source = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  const stream = source.pipeThrough(new DecompressionStream('deflate') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/// Reads back what the encoder wrote: dimensions, and the pixels after undoing the "Up" filter.
async function decode(png: Uint8Array) {
  const view = new DataView(png.buffer, png.byteOffset);
  let offset = 8;
  let width = 0;
  let height = 0;
  const idat: Uint8Array[] = [];
  const types: string[] = [];
  while (offset < png.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...png.subarray(offset + 4, offset + 8));
    types.push(type);
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = view.getUint32(offset + 8);
      height = view.getUint32(offset + 12);
      expect([...data.subarray(8, 13)]).toEqual([8, 0, 0, 0, 0]);
    }
    if (type === 'IDAT') idat.push(data);
    offset += 12 + length;
  }
  const raw = await inflate(idat[0]!);
  const gray = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    expect(raw[y * (width + 1)]).toBe(2);
    for (let x = 0; x < width; x++) {
      const above = y === 0 ? 0 : gray[(y - 1) * width + x]!;
      gray[y * width + x] = (raw[y * (width + 1) + 1 + x]! + above) & 0xff;
    }
  }
  return { width, height, gray, types };
}

/// A dense, signature-like drawing: many dark anti-aliased strokes across the whole box.
function scribble(width: number, height: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let stroke = 0; stroke < 40; stroke++) {
    let x = random() * width;
    let y = random() * height;
    const dx = (random() - 0.5) * 3;
    const dy = (random() - 0.5) * 3;
    for (let step = 0; step < 400; step++) {
      for (const [ox, oy, alpha] of [[0, 0, 255], [1, 0, 140], [0, 1, 140]] as const) {
        const px = Math.round(x) + ox;
        const py = Math.round(y) + oy;
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const i = (py * width + px) * 4;
        rgba[i] = 17;
        rgba[i + 1] = 24;
        rgba[i + 2] = 39;
        rgba[i + 3] = Math.max(rgba[i + 3]!, alpha);
      }
      x += dx + (random() - 0.5);
      y += dy + (random() - 0.5);
    }
  }
  return rgba;
}

describe('the signature PNG', () => {
  it('turns transparent canvas into white paper and ink into dark grey', () => {
    const rgba = new Uint8ClampedArray([0, 0, 0, 0, 17, 24, 39, 255]);
    expect([...toGray(rgba, 2, 1)]).toEqual([255, 24]);
  });

  it('is a valid grayscale PNG that decodes back to the same pixels', async () => {
    const width = 37;
    const height = 23;
    const gray = new Uint8Array(width * height).map((_, i) => (i * 37) % 256);
    const png = await encodeGrayPng(gray, width, height);

    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    // The API checks for IHDR right after the magic number.
    expect(String.fromCharCode(...png.subarray(12, 16))).toBe('IHDR');
    const decoded = await decode(png);
    expect(decoded.types).toEqual(['IHDR', 'IDAT', 'IEND']);
    expect([decoded.width, decoded.height]).toEqual([width, height]);
    expect([...decoded.gray]).toEqual([...gray]);
  });

  it('keeps a dense 600×300 signature far under the API limit', async () => {
    const png = await encodeGrayPng(toGray(scribble(600, 300), 600, 300), 600, 300);
    expect(png.length).toBeLessThan(MAX_SIGNATURE_BYTES / 2);
    expect(pngDataUrl(png)).toMatch(/^data:image\/png;base64,iVBORw0KGgo/);
  });
});
