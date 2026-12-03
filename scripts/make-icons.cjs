const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const OUT = path.join(__dirname, '..', 'build');
const LIME = [201, 255, 69];
const INK = [10, 12, 8];

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuffer, data]);
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), 8 + data.length);
  return out;
}

function encodePng(size, pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    rows[row] = 0;
    pixels.copy(rows, row + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const M_POINTS = [
  [133, 383], [133, 129], [212, 129], [256, 236], [300, 129], [379, 129],
  [379, 383], [313, 383], [313, 226], [269, 326], [243, 326], [199, 226], [199, 383],
];

function insidePolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function render(size) {
  const scale = 4;
  const S = size * scale;
  const unit = S / 512;
  const radius = 104 * unit;
  const points = M_POINTS.map(([x, y]) => [x * unit, y * unit]);
  const hi = Buffer.alloc(S * S * 4);

  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const dx = px < radius ? radius - px : px > S - radius ? px - (S - radius) : 0;
      const dy = py < radius ? radius - py : py > S - radius ? py - (S - radius) : 0;
      const insideCard = dx === 0 || dy === 0 || dx * dx + dy * dy <= radius * radius;
      const index = (y * S + x) * 4;
      let color = LIME;
      let alpha = insideCard ? 255 : 0;
      if (insideCard && insidePolygon(px, py, points)) color = INK;
      hi[index] = color[0];
      hi[index + 1] = color[1];
      hi[index + 2] = color[2];
      hi[index + 3] = alpha;
    }
  }

  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < scale; sy += 1) {
        for (let sx = 0; sx < scale; sx += 1) {
          const i = ((y * scale + sy) * S + x * scale + sx) * 4;
          const alphaValue = hi[i + 3] / 255;
          r += hi[i] * alphaValue;
          g += hi[i + 1] * alphaValue;
          b += hi[i + 2] * alphaValue;
          a += hi[i + 3];
        }
      }
      const count = scale * scale;
      const o = (y * size + x) * 4;
      const alphaValue = a / count;
      if (alphaValue > 0) {
        const weight = a / 255;
        out[o] = Math.round(r / weight);
        out[o + 1] = Math.round(g / weight);
        out[o + 2] = Math.round(b / weight);
      }
      out[o + 3] = Math.round(alphaValue);
    }
  }
  return encodePng(size, out);
}

function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const directory = Buffer.alloc(16 * images.length);
  let offset = 6 + directory.length;
  images.forEach((image, index) => {
    const entry = index * 16;
    directory[entry] = image.size >= 256 ? 0 : image.size;
    directory[entry + 1] = image.size >= 256 ? 0 : image.size;
    directory[entry + 2] = 0;
    directory[entry + 3] = 0;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(image.png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += image.png.length;
  });
  return Buffer.concat([header, directory, ...images.map((image) => image.png)]);
}

fs.mkdirSync(OUT, { recursive: true });
const primary = render(512);
fs.writeFileSync(path.join(OUT, 'icon.png'), primary);
const sizes = [16, 24, 32, 48, 64, 128, 256];
fs.writeFileSync(path.join(OUT, 'icon.ico'), buildIco(sizes.map((size) => ({ size, png: render(size) }))));
console.log('Icons written:', path.join(OUT, 'icon.png'), path.join(OUT, 'icon.ico'));
