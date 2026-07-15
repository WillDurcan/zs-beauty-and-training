import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { deflateSync } from "node:zlib";

const out = new URL("../site/", import.meta.url);
const siteConfig = JSON.parse(await readFile(new URL("../site.config.json", import.meta.url), "utf8"));

if (siteConfig.mode !== "template") {
  throw new Error("Refusing to overwrite customer artwork with the generated template assets.");
}

const colors = {
  ink: hex("#151515"),
  muted: hex("#63615c"),
  paper: hex("#f7f4ee"),
  white: hex("#ffffff"),
  accent: hex("#226c5f"),
  accentStrong: hex("#174d44"),
  warm: hex("#d7b98a"),
};

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return c >>> 0;
});

const glyphs = {
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "11100"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10011", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["11111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
};

await writePng(
  "assets/images/social-preview.png",
  drawSocialPreview(),
  "Mixtus Website Template placeholder - replace for customer sites",
);
const icons = {
  "assets/icons/favicon-16x16.png": drawIcon(16),
  "assets/icons/favicon-32x32.png": drawIcon(32),
  "assets/icons/apple-touch-icon.png": drawIcon(180),
  "assets/icons/android-chrome-192x192.png": drawIcon(192),
  "assets/icons/android-chrome-512x512.png": drawIcon(512),
};

for (const [file, image] of Object.entries(icons)) {
  await writePng(file, image);
}

await writeFile(new URL("assets/icons/favicon.ico", out), makeIco([
  encodePng(icons["assets/icons/favicon-16x16.png"]),
  encodePng(icons["assets/icons/favicon-32x32.png"]),
]));

function drawSocialPreview() {
  const image = createImage(1200, 630, colors.paper);
  image.fillRect(0, 0, 72, image.height, colors.accent);
  image.fillRect(72, 0, image.width - 72, 18, colors.ink);
  image.fillRect(72, image.height - 24, image.width - 72, 24, colors.warm);
  image.fillRect(132, 158, 260, 260, colors.accent);
  image.fillRect(154, 180, 216, 216, colors.paper);
  image.fillRect(174, 200, 176, 176, colors.accentStrong);
  drawText(image, "MW", 192, 253, 10, colors.white, 4);
  drawText(image, "MIXTUS", 470, 148, 13, colors.accentStrong, 3);
  drawText(image, "WEBSITE", 470, 256, 10, colors.ink, 3);
  drawText(image, "TEMPLATE", 470, 346, 10, colors.ink, 3);
  drawText(image, "SPARTAN READY STATIC SITE", 474, 484, 3, colors.muted, 2);
  image.fillRect(1090, 78, 74, 74, colors.warm);
  return image;
}

function drawIcon(size) {
  const image = createImage(size, size, colors.accent);
  const inset = Math.max(1, Math.round(size * 0.12));
  image.fillRect(inset, inset, size - inset * 2, size - inset * 2, colors.accentStrong);
  const scale = Math.max(1, Math.floor(size / 22));
  const text = size < 24 ? "M" : "MW";
  const width = textWidth(text, scale, 1);
  const height = 7 * scale;
  drawText(image, text, Math.floor((size - width) / 2), Math.floor((size - height) / 2), scale, colors.white, 1);
  return image;
}

async function writePng(file, image, comment) {
  const url = new URL(file, out);
  await mkdir(dirname(url.pathname), { recursive: true });
  await writeFile(url, encodePng(image, comment));
}

function createImage(width, height, fill) {
  const pixels = Buffer.alloc(width * height * 4);
  const image = {
    width,
    height,
    pixels,
    setPixel(x, y, color) {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      const i = (y * width + x) * 4;
      pixels[i] = color[0];
      pixels[i + 1] = color[1];
      pixels[i + 2] = color[2];
      pixels[i + 3] = color[3] ?? 255;
    },
    fillRect(x, y, w, h, color) {
      for (let yy = y; yy < y + h; yy += 1) {
        for (let xx = x; xx < x + w; xx += 1) {
          this.setPixel(xx, yy, color);
        }
      }
    },
  };
  image.fillRect(0, 0, width, height, fill);
  return image;
}

function drawText(image, text, x, y, scale, color, letterSpacing = 1) {
  let cursor = x;
  for (const char of text.toUpperCase()) {
    const glyph = glyphs[char] ?? glyphs[" "];
    for (let row = 0; row < glyph.length; row += 1) {
      for (let col = 0; col < glyph[row].length; col += 1) {
        if (glyph[row][col] === "1") {
          image.fillRect(cursor + col * scale, y + row * scale, scale, scale, color);
        }
      }
    }
    cursor += (5 + letterSpacing) * scale;
  }
}

function textWidth(text, scale, letterSpacing) {
  if (text.length === 0) return 0;
  return (text.length * 5 + (text.length - 1) * letterSpacing) * scale;
}

function encodePng(image, comment) {
  const raw = Buffer.alloc((image.width * 4 + 1) * image.height);
  for (let y = 0; y < image.height; y += 1) {
    const rowStart = y * (image.width * 4 + 1);
    raw[rowStart] = 0;
    image.pixels.copy(raw, rowStart + 1, y * image.width * 4, (y + 1) * image.width * 4);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", uint32(image.width), uint32(image.height), Buffer.from([8, 6, 0, 0, 0])),
    ...(comment ? [chunk("tEXt", Buffer.from(`Comment\0${comment}`, "latin1"))] : []),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND"),
  ]);
}

function chunk(type, ...parts) {
  const data = Buffer.concat(parts);
  const name = Buffer.from(type);
  return Buffer.concat([uint32(data.length), name, data, uint32(crc32(Buffer.concat([name, data])) >>> 0)]);
}

function makeIco(pngs) {
  const headerSize = 6;
  const entrySize = 16;
  let offset = headerSize + entrySize * pngs.length;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);

  const entries = pngs.map((png) => {
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    const entry = Buffer.alloc(entrySize);
    entry[0] = width >= 256 ? 0 : width;
    entry[1] = height >= 256 ? 0 : height;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });

  return Buffer.concat([header, ...entries, ...pngs]);
}

function uint32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(value >>> 0);
  return buffer;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function hex(value) {
  const hexValue = value.replace("#", "");
  return [
    Number.parseInt(hexValue.slice(0, 2), 16),
    Number.parseInt(hexValue.slice(2, 4), 16),
    Number.parseInt(hexValue.slice(4, 6), 16),
    255,
  ];
}
