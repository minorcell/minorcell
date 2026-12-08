/**
 * generate-icons.ts
 *
 * Reads `scripts/logo.png` (the minorcell GitHub avatar)
 * and emits a complete set of derived icons used across the site:
 *
 *   public/favicon.ico                  multi-size 16/32/48 (circular)
 *   public/favicon-16x16.png            circular
 *   public/favicon-32x32.png            circular
 *   public/apple-touch-icon.png         180×180 full-bleed opaque (iOS applies its own mask)
 *   public/android-chrome-192x192.png   192×192 full-bleed
 *   public/android-chrome-512x512.png   512×512 full-bleed (also used as JSON-LD logo/image)
 *   public/icon-512-maskable.png        512×512 full-bleed opaque (OS applies mask)
 *   public/og-image.png                 1200×630 social card with circular avatar + brand text
 *
 * Run via:  pnpm icons
 */

import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import { writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')
const PUBLIC = resolve(root, 'public')
const SRC = resolve(root, 'scripts', 'logo.png')

// Paper-cream tint that matches the site's --background (light)
const PAPER = { r: 248, g: 244, b: 236, alpha: 1 }

async function ensureDir(path: string) {
  await mkdir(dirname(path), { recursive: true })
}

async function renderAvatar(size: number, { circle = false } = {}) {
  const base = await sharp(SRC)
    .resize(size, size, { fit: 'cover', position: 'centre' })
    .ensureAlpha()
    .png()
    .toBuffer()

  if (!circle) return base

  const radius = size / 2
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <circle cx="${radius}" cy="${radius}" r="${radius}" fill="#fff" />
    </svg>`,
  )

  return sharp(base)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer()
}

async function emitPng(
  targetSize: number,
  outName: string,
  { circle = false } = {},
) {
  const out = resolve(PUBLIC, outName)
  const avatar = await renderAvatar(targetSize, { circle })
  await ensureDir(out)
  await sharp(avatar).png({ compressionLevel: 9 }).toFile(out)
  console.log(`  ✓ ${outName}  (${targetSize}×${targetSize})`)
}

async function emitIco() {
  const sizes = [16, 32, 48]
  const buffers = await Promise.all(
    sizes.map((s) => renderAvatar(s, { circle: true })),
  )
  const ico = await pngToIco(buffers)
  const out = resolve(PUBLIC, 'favicon.ico')
  await writeFile(out, ico)
  console.log(`  ✓ favicon.ico       (16/32/48)`)
}

/**
 * Compose an Open Graph card 1200×630.
 * Layout: paper background, circular GitHub avatar on the left, brand text on the right.
 */
async function emitOg() {
  const W = 1200
  const H = 630
  const logoSize = 380
  const logoX = 104
  const logoY = Math.round((H - logoSize) / 2)

  const avatar = await renderAvatar(logoSize, { circle: true })

  const textX = logoX + logoSize + 72 // 556
  const textSvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <style>
        .brand { font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
                 font-weight: 500; fill: #1c1916; letter-spacing: -0.02em; }
        .kicker{ font-family: 'SF Mono', Menlo, Consolas, monospace;
                 font-size: 22px; letter-spacing: 0.22em;
                 fill: #6b6258; text-transform: uppercase; }
        .rule  { stroke: #c8c0b3; stroke-width: 1; }
      </style>
      <text x="${textX}" y="270" class="brand" font-size="108">
        minorcell
      </text>
      <line x1="${textX}" y1="310" x2="${textX + 72}" y2="310" class="rule" />
      <text x="${textX + 88}" y="316" class="kicker">A FIELD JOURNAL</text>
      <text x="${textX}" y="395" font-family="Georgia, serif" font-size="28"
            fill="#3a342d" letter-spacing="-0.005em">
        AI Agent · 全栈工程 · 日常实践
      </text>
      <text x="${textX}" y="555" class="kicker" font-size="18">
        MINORCELL.DEV
      </text>
    </svg>
  `)

  const canvas = sharp({
    create: {
      width: W,
      height: H,
      channels: 4,
      background: PAPER,
    },
  })

  await canvas
    .composite([
      { input: avatar, left: logoX, top: logoY },
      { input: textSvg, left: 0, top: 0 },
    ])
    .png({ compressionLevel: 9 })
    .toFile(resolve(PUBLIC, 'og-image.png'))
  console.log(`  ✓ og-image.png      (1200×630)`)
}

async function main() {
  console.log('Generating icons from scripts/logo.png …\n')

  await emitIco()
  await emitPng(16, 'favicon-16x16.png', { circle: true })
  await emitPng(32, 'favicon-32x32.png', { circle: true })
  await emitPng(180, 'apple-touch-icon.png')
  await emitPng(192, 'android-chrome-192x192.png')
  await emitPng(512, 'android-chrome-512x512.png')
  await emitPng(512, 'icon-512-maskable.png')
  await emitOg()

  console.log('\nDone.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
