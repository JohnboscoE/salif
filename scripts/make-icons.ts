// Draws the app icons with no image library: a navy card with a white stamp outline and the 7-day bar.
// Run: npx tsx scripts/make-icons.ts  → web/public/icon-192.png, icon-512.png
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const NAVY = [0x14, 0x30, 0x6e], WHITE = [0xff, 0xff, 0xff], FADED = [0x6f, 0x7c, 0x9c]

function crc32(buf: Buffer): number {
  let c = ~0
  for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) }
  return ~c >>> 0
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function icon(size: number): Buffer {
  const px = (x: number, y: number): number[] => {
    const u = x / size, v = y / size
    // Stamp: a rounded rectangle outline, slightly turned, in the upper middle.
    const a = -0.035, cx = 0.5, cy = 0.42
    const rx = (u - cx) * Math.cos(a) - (v - cy) * Math.sin(a), ry = (u - cx) * Math.sin(a) + (v - cy) * Math.cos(a)
    const w = 0.30, h = 0.19, t = 0.045, r = 0.05
    const outside = (hw: number, hh: number, rr: number) => {
      const qx = Math.abs(rx) - (hw - rr), qy = Math.abs(ry) - (hh - rr)
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr > 0
    }
    if (!outside(w, h, r) && outside(w - t, h - t, Math.max(r - t, 0.005))) return WHITE
    // A tick mark inside the stamp: two thick strokes.
    const seg = (ax: number, ay: number, bx: number, by: number) => {
      const dx = bx - ax, dy = by - ay
      const k = Math.max(0, Math.min(1, ((rx - ax) * dx + (ry - ay) * dy) / (dx * dx + dy * dy)))
      return Math.hypot(rx - (ax + k * dx), ry - (ay + k * dy))
    }
    if (Math.min(seg(-0.10, 0.0, -0.035, 0.06), seg(-0.035, 0.06, 0.10, -0.07)) < 0.025) return WHITE
    // The 7-day bar: 2 days filled white, the rest faded.
    if (v > 0.72 && v < 0.78 && u > 0.18 && u < 0.82) {
      const seg = Math.floor((u - 0.18) / (0.64 / 7)), inSeg = ((u - 0.18) % (0.64 / 7)) / (0.64 / 7)
      if (inSeg > 0.1) return seg < 2 ? WHITE : FADED
    }
    return NAVY
  }
  const raw = Buffer.alloc((size * 3 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0
    for (let x = 0; x < size; x++) {
      // 2×2 supersampling for smooth edges.
      const s = [px(x + 0.25, y + 0.25), px(x + 0.75, y + 0.25), px(x + 0.25, y + 0.75), px(x + 0.75, y + 0.75)]
      for (let c = 0; c < 3; c++) raw[y * (size * 3 + 1) + 1 + x * 3 + c] = Math.round(s.reduce((n, p) => n + p[c]!, 0) / 4)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

for (const size of [192, 512]) {
  const png = icon(size)
  writeFileSync(`web/public/icon-${size}.png`, png)
  console.log(`web/public/icon-${size}.png: ${png.length} bytes`)
}
