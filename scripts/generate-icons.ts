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
 * Compose a modern 1200×630 Open Graph card aligned with the site's visual system
 * (#f5f5f7 canvas, #ffffff card, #1d1d1f ink, #3f6f24 forest-green accent, SF Pro / PingFang SC).
 */
async function emitOg() {
  const W = 1200
  const H = 630
  const avatarSize = 276
  const avatarX = 792
  const avatarY = Math.round((H - avatarSize) / 2)

  // Rounded-squircle avatar (Apple-style continuous feel)
  const rawAvatar = await sharp(SRC)
    .resize(avatarSize, avatarSize, { fit: 'cover', position: 'centre' })
    .ensureAlpha()
    .png()
    .toBuffer()

  const avatarMask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${avatarSize}" height="${avatarSize}">
      <rect x="0" y="0" width="${avatarSize}" height="${avatarSize}" rx="56" ry="56" fill="#fff" />
    </svg>`,
  )

  const avatar = await sharp(rawAvatar)
    .composite([{ input: avatarMask, blend: 'dest-in' }])
    .png()
    .toBuffer()

  const bgSvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <defs>
        <radialGradient id="glow" cx="84%" cy="22%" r="52%">
          <stop offset="0%" stop-color="#d7e8cf" stop-opacity="0.72" />
          <stop offset="60%" stop-color="#e9f1e5" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#f5f5f7" stop-opacity="0" />
        </radialGradient>
        <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="#1d1d1f" fill-opacity="0.06" />
        </pattern>
        <filter id="cardShadow" x="-6%" y="-6%" width="112%" height="118%">
          <feDropShadow dx="0" dy="14" stdDeviation="22" flood-color="#1d1d1f" flood-opacity="0.07" />
        </filter>
        <filter id="avatarShadow" x="-14%" y="-14%" width="128%" height="132%">
          <feDropShadow dx="0" dy="16" stdDeviation="20" flood-color="#1d1d1f" flood-opacity="0.14" />
        </filter>
      </defs>

      <!-- Base cool-light Apple canvas + subtle grid & forest-green ambient glow -->
      <rect width="${W}" height="${H}" fill="#f5f5f7" />
      <rect width="${W}" height="${H}" fill="url(#dots)" />
      <rect width="${W}" height="${H}" fill="url(#glow)" />

      <!-- Main elevated card -->
      <rect x="52" y="52" width="1096" height="526" rx="30"
            fill="#ffffff" stroke="#1d1d1f" stroke-opacity="0.08" stroke-width="1.5"
            filter="url(#cardShadow)" />

      <!-- Subtle green accent top bar inside card -->
      <rect x="116" y="114" width="208" height="38" rx="19" fill="#e9f1e5" />
      <circle cx="138" cy="133" r="5.5" fill="#3f6f24" />
      <text x="154" y="140"
            font-family="SF Mono, Menlo, Monaco, Consolas, monospace"
            font-size="18" font-weight="600" fill="#31571d" letter-spacing="0.02em">
        minorcell.dev
      </text>

      <!-- Brand title -->
      <text x="116" y="252"
            font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'PingFang SC', 'Helvetica Neue', sans-serif"
            font-size="84" font-weight="700" fill="#1d1d1f" letter-spacing="-2.5">
        minorcell
      </text>

      <!-- Editorial tagline -->
      <text x="116" y="328"
            font-family="-apple-system, BlinkMacSystemFont, 'SF Pro SC', 'PingFang SC', 'Helvetica Neue', sans-serif"
            font-size="34" font-weight="600" fill="#1d1d1f">
        写代码，也写判断。
      </text>

      <!-- Supporting description -->
      <text x="116" y="382"
            font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Helvetica Neue', sans-serif"
            font-size="24" font-weight="400" fill="#636368">
        AI 工程 · 软件开发 · 技术选择与产品实践
      </text>

      <!-- Topic pills -->
      <g transform="translate(116, 444)">
        <rect x="0" y="0" width="128" height="40" rx="10" fill="#f5f5f7" />
        <text x="64" y="26" text-anchor="middle"
              font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif"
              font-size="18" font-weight="500" fill="#3a3a3c">AI Agent</text>

        <rect x="142" y="0" width="116" height="40" rx="10" fill="#f5f5f7" />
        <text x="200" y="26" text-anchor="middle"
              font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif"
              font-size="18" font-weight="500" fill="#3a3a3c">工程实践</text>

        <rect x="272" y="0" width="116" height="40" rx="10" fill="#f5f5f7" />
        <text x="330" y="26" text-anchor="middle"
              font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif"
              font-size="18" font-weight="500" fill="#3a3a3c">交互教程</text>
      </g>

      <!-- Soft halo & shadow backing for right-side avatar -->
      <rect x="${avatarX - 10}" y="${avatarY - 10}" width="${avatarSize + 20}" height="${avatarSize + 20}"
            rx="64" fill="#ffffff" stroke="#e9f1e5" stroke-width="4" filter="url(#avatarShadow)" />
    </svg>
  `)

  await sharp(bgSvg)
    .composite([{ input: avatar, left: avatarX, top: avatarY }])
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
