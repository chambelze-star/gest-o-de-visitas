// Gera os ícones PWA (PNG) a partir de um desenho vetorial simples.
// Executar: node scripts/generate-icons.mjs
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT_DIR = join(__dirname, '..', 'public', 'icons')

// Cores da marca
const NAVY = [27, 42, 99] // #1b2a63
const WHITE = [255, 255, 255]
const AMBER = [232, 161, 26] // #e8a11a
const GRAY = [185, 192, 214] // #b9c0d6

// ---------- CRC32 ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const out = Buffer.alloc(8 + data.length + 4)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 'ascii')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length)
  return out
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  ihdr[10] = 0 // compression
  ihdr[11] = 0 // filter
  ihdr[12] = 0 // interlace

  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0 // filter type 0
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  }
  const idat = deflateSync(raw, { level: 9 })

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ---------- Desenho ----------
// Desenha num buffer RGBA de resolução 2x e faz downsampling para suavizar.
const SS = 2

function designCoord(v, size) {
  return (v / 512) * size * SS
}

function insideRoundRect(px, py, x0, y0, x1, y1, r) {
  if (px < x0 || px > x1 || py < y0 || py > y1) return false
  const cx = Math.min(Math.max(px, x0 + r), x1 - r)
  const cy = Math.min(Math.max(py, y0 + r), y1 - r)
  const dx = px - cx
  const dy = py - cy
  return dx * dx + dy * dy <= r * r
}

function fillRoundRect(buf, W, H, size, x0, y0, x1, y1, r, color) {
  const X0 = designCoord(x0, size)
  const Y0 = designCoord(y0, size)
  const X1 = designCoord(x1, size)
  const Y1 = designCoord(y1, size)
  const R = designCoord(r, size)
  for (let y = Math.floor(Y0); y <= Math.ceil(Y1); y++) {
    for (let x = Math.floor(X0); x <= Math.ceil(X1); x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue
      if (insideRoundRect(x + 0.5, y + 0.5, X0, Y0, X1, Y1, R)) {
        const i = (y * W + x) * 4
        buf[i] = color[0]
        buf[i + 1] = color[1]
        buf[i + 2] = color[2]
        buf[i + 3] = 255
      }
    }
  }
}

function downSample2x(buf, W, H) {
  const dw = W >> 1
  const dh = H >> 1
  const out = Buffer.alloc(dw * dh * 4)
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const si = ((y * 2 + dy) * W + (x * 2 + dx)) * 4
          r += buf[si]
          g += buf[si + 1]
          b += buf[si + 2]
          a += buf[si + 3]
        }
      }
      const di = (y * dw + x) * 4
      out[di] = r >> 2
      out[di + 1] = g >> 2
      out[di + 2] = b >> 2
      out[di + 3] = a >> 2
    }
  }
  return { buf: out, w: dw, h: dh }
}

function render(size, { maskable = false } = {}) {
  const W = size * SS
  const H = size * SS
  const buf = Buffer.alloc(W * H * 4)

  // Fundo azul-marinho
  if (maskable) {
    fillRoundRect(buf, W, H, size, 0, 0, 512, 512, 0, NAVY)
  } else {
    fillRoundRect(buf, W, H, size, 0, 0, 512, 512, 115, NAVY)
  }

  // Conteúdo (cartão "registo de visitas"): reduzido na versão maskable.
  const k = maskable ? 0.74 : 1
  const cx = 256
  const cy = 256
  const half = 144 * k
  const cardX0 = cx - half
  const cardX1 = cx + half
  const cardY0 = cy - half
  const cardY1 = cy + half
  const radius = 28 * k
  const headerH = 64 * k

  // Cartão branco
  fillRoundRect(buf, W, H, size, cardX0, cardY0, cardX1, cardY1, radius, WHITE)
  // Cabeçalho âmbar
  fillRoundRect(
    buf,
    W,
    H,
    size,
    cardX0,
    cardY0,
    cardX1,
    cardY0 + headerH,
    radius,
    AMBER,
  )
  // Faixa âmbar de transição (junta o cabeçalho ao corpo)
  fillRoundRect(buf, W, H, size, cardX0, cardY0 + headerH - radius, cardX1, cardY0 + headerH, 0, AMBER)

  // Linhas de texto
  const lineW = 208 * k
  const lineH = 16 * k
  const lineX0 = cardX0 + 30 * k
  const lineR = lineH / 2
  const lines = [1.0, 1.0, 1.0, 0.55]
  const startY = cardY0 + headerH + 34 * k
  const gap = 44 * k
  lines.forEach((w, idx) => {
    fillRoundRect(
      buf,
      W,
      H,
      size,
      lineX0,
      startY + idx * gap,
      lineX0 + lineW * w,
      startY + idx * gap + lineH,
      lineR,
      GRAY,
    )
  })

  const { buf: out, w, h } = downSample2x(buf, W, H)
  return encodePng(w, h, out)
}

// ---------- Gravação ----------
mkdirSync(OUT_DIR, { recursive: true })

const targets = [
  { file: 'icon-512.png', size: 512 },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-maskable-512.png', size: 512, maskable: true },
  { file: 'apple-touch-icon.png', size: 180 },
]

for (const t of targets) {
  const png = render(t.size, { maskable: !!t.maskable })
  writeFileSync(join(OUT_DIR, t.file), png)
  console.log(`✓ ${t.file} (${t.size}x${t.size}${t.maskable ? ', maskable' : ''})`)
}
