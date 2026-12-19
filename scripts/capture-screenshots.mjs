// Yerel Vite ve sentetik Playwright yanıtlarıyla README görüntülerini üretir.
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { build, preview } from 'vite'
import { mockApp } from '../tests/e2e/audit-fixtures.ts'
import { screenshotRows } from './screenshot-fixtures.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const output = resolve(root, process.env.SCREENSHOT_DIR ?? 'docs/screenshots')
const scale = Number(process.env.SCALE ?? 2)
const mockOrigin = 'https://example.supabase.co'
const shots = [
  { path: '/login', file: 'login.png', public: true },
  { path: '/', file: 'dashboard.png' },
  { path: '/', file: 'dashboard-mobile.png', mobile: true },
  { path: '/', file: 'dashboard-dark.png', dark: true },
  { path: '/kartlar', file: 'accounts.png', ready: 'Günlük hesap' },
  { path: '/kartlar?section=kartlar', file: 'credit-cards.png', ready: 'Bonus Gold' },
  { path: '/kartlar?section=kartlar&view=summary', file: 'credit-summary.png', ready: 'Ödenecek ekstre' },
  { path: '/kartlar?section=kartlar&card=credit-1', file: 'credit-detail.png', ready: 'Bonus Gold', mobile: true, dark: true },
  { path: '/borclar/krediler', file: 'loans.png', ready: 'Taşıt kredisi' },
  { path: '/odemeler', file: 'payments.png', ready: 'Su faturası' },
  { path: '/analiz', file: 'analysis.png', ready: 'Beklenen gelir' },
  { path: '/analiz/asistan', file: 'assistant.png', ready: 'Bu ay en çok neye harcadım? Önce hangi ödemelere bakmalıyım?' },
  { path: '/odemeler/alsam-mi', file: 'decision.png', ready: 'Bunu alsam ne olur?' },
  { path: '/varliklar', file: 'assets.png', ready: 'Toplam varlık' },
  { path: '/odemeler/hedefler', file: 'planning.png', ready: 'Acil durum fonu' },
  { path: '/veri-sagligi', file: 'control.png', ready: 'Türetilmiş alan tutarlılığı' },
]

const buildDir = await mkdtemp(resolve(tmpdir(), 'denge-screenshots-'))
const viteConfig = {
  root,
  envFile: false,
  logLevel: 'warn',
  build: { outDir: buildDir, sourcemap: false, emptyOutDir: true },
}
let server
let browser
try {
  console.log('Demo derlemesi hazırlanıyor…')
  await build({
    ...viteConfig,
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(mockOrigin),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('synthetic-anon-key'),
    },
  })
  server = await preview({ ...viteConfig, preview: { host: '127.0.0.1', port: 0 } })
  const address = server.httpServer.address()
  const origin = `http://127.0.0.1:${address.port}`
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const images = new Map()
  for (const shot of shots) {
    const theme = shot.dark ? 'dark' : 'light'
    const context = await browser.newContext({
      viewport: shot.mobile ? { width: 390, height: 844 } : { width: 1320, height: 900 },
      deviceScaleFactor: scale,
      colorScheme: theme,
      reducedMotion: 'reduce',
      locale: 'tr-TR',
      timezoneId: 'Europe/Istanbul',
      isMobile: Boolean(shot.mobile),
      hasTouch: Boolean(shot.mobile),
      serviceWorkers: 'block',
    })
    try {
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      if (!shot.public) await mockApp(page, theme, screenshotRows)
      await page.route('**/*', route => {
        const url = new URL(route.request().url())
        if (url.origin === origin && url.pathname.startsWith('/_vercel/')) {
          return route.fulfill({ body: '', contentType: 'application/javascript' })
        }
        if (url.origin === origin) return route.fallback()
        if (!shot.public && url.origin === mockOrigin) return route.fallback()
        return route.abort()
      })
      await page.goto(`${origin}${shot.path}`, { waitUntil: 'networkidle' })
      if (new URL(page.url()).pathname !== new URL(shot.path, origin).pathname) throw new Error(`Beklenmeyen rota: ${page.url()}`)
      if (shot.public) await page.locator('input[type="email"]').waitFor()
      else if (shot.path === '/') {
        await page.getByRole('region', { name: 'Aylık harcama özeti', exact: true }).getByText('11.265,00 ₺', { exact: true }).waitFor()
      } else {
        await page.locator('main').getByText(shot.ready, { exact: true }).first().waitFor()
      }
      await page.evaluate(() => document.fonts.ready)
      if (errors.length) throw new Error(`${shot.path}: ${errors.join(' | ')}`)
      const image = await page.screenshot({ animations: 'disabled' })
      images.set(shot.file, image)
      console.log(`${shot.file}  ${Math.round(image.length / 1024)} KB`)
    } finally {
      await context.close()
    }
  }

  await mkdir(output, { recursive: true })
  await Promise.all([...images].map(([file, image]) => writeFile(resolve(output, file), image)))
  console.log(`${images.size} görüntü kaydedildi: ${output}`)
} finally {
  await browser?.close()
  await server?.close()
  await rm(buildDir, { recursive: true, force: true })
}
