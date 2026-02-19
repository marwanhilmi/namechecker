import { chromium } from "playwright"
import { mkdirSync, rmSync } from "node:fs"
import { execSync } from "node:child_process"

const URL = process.env.URL ?? "http://localhost:3001"
const OUTPUT = "screenshots/web-demo.gif"
const FRAMES_DIR = "screenshots/.frames"
const FPS = 24
const FRAME_INTERVAL = 1000 / FPS
const WIDTH = 960
const HEIGHT = 1200

async function main() {
  rmSync(FRAMES_DIR, { recursive: true, force: true })
  mkdirSync(FRAMES_DIR, { recursive: true })

  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } })
  await page.goto(URL, { waitUntil: "networkidle" })
  await page.waitForTimeout(500)

  let frame = 0
  const capture = async () => {
    const path = `${FRAMES_DIR}/frame-${String(frame++).padStart(5, "0")}.png`
    await page.screenshot({ path })
  }

  // Hold on the empty state briefly
  for (let i = 0; i < FPS * 1.5; i++) {
    await capture()
    await page.waitForTimeout(FRAME_INTERVAL)
  }

  // Type the search query character by character
  const query = "myslopware"
  const input = page.locator('input[type="text"], input[type="search"]').first()
  await input.click()
  for (const char of query) {
    await input.press(char)
    await capture()
    await page.waitForTimeout(80)
  }

  // Brief pause after typing
  for (let i = 0; i < FPS * 0.5; i++) {
    await capture()
    await page.waitForTimeout(FRAME_INTERVAL)
  }

  // Click the search button
  const button = page.locator("button", { hasText: /check/i }).first()
  await button.click()

  // Capture results streaming in
  for (let i = 0; i < FPS * 10; i++) {
    await capture()
    await page.waitForTimeout(FRAME_INTERVAL)
  }

  // Scroll down to show more results
  // await page.mouse.wheel(0, 300)
  // await page.waitForTimeout(300)

  // Hold on final results
  for (let i = 0; i < FPS * 3; i++) {
    await capture()
    await page.waitForTimeout(FRAME_INTERVAL)
  }

  await browser.close()

  console.log(`Captured ${frame} frames, assembling GIF...`)

  execSync(
    `ffmpeg -y -framerate ${FPS} -i "${FRAMES_DIR}/frame-%05d.png" ` +
      `-vf "fps=${FPS},scale=${WIDTH}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=256:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4" ` +
      `"${OUTPUT}"`,
    { stdio: "inherit" },
  )

  rmSync(FRAMES_DIR, { recursive: true, force: true })

  const size = (Bun.file(OUTPUT).size / 1024).toFixed(0)
  console.log(`Done: ${OUTPUT} (${size}KB)`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
