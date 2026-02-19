import { chromium } from "playwright"
import { mkdir } from "fs/promises"
import { join } from "path"

async function captureScreenshots() {
  const browser = await chromium.launch()
  const outputDir = join(process.cwd(), "screenshots")

  // Create screenshots directory
  await mkdir(outputDir, { recursive: true })

  console.log("Starting screenshot capture...\n")

  // Step 1: Initial page load at 1280x800
  console.log("Step 1: Loading page at 1280x800...")
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  })

  await page.goto("http://localhost:3001", { waitUntil: "networkidle" })
  await page.waitForTimeout(1000) // Extra wait for any animations

  const screenshot1Path = join(outputDir, "initial-1280x800.png")
  await page.screenshot({ path: screenshot1Path, fullPage: false })
  console.log(`✓ Saved: ${screenshot1Path}\n`)

  // Step 2: Type "effect" and wait for results
  console.log('Step 2: Typing "effect" and waiting for results...')

  // Find the search input
  const searchInput = page.locator('input[type="text"], input[type="search"], textarea').first()
  await searchInput.fill("myslopware")

  // Try to find and click search button, or press Enter
  const searchButton = page.locator('button[type="submit"]').first()
  const buttonExists = (await searchButton.count()) > 0

  if (buttonExists) {
    await searchButton.click()
  } else {
    await searchInput.press("Enter")
  }

  // Wait for results to load (8 seconds as requested)
  console.log("Waiting 8 seconds for results to stream in...")
  await page.waitForTimeout(8000)

  const screenshot2Path = join(outputDir, "results-1280x800.png")
  await page.screenshot({ path: screenshot2Path, fullPage: false })
  console.log(`✓ Saved: ${screenshot2Path}\n`)

  // Step 3: OG image size 1200x630
  console.log("Step 3: Resizing to 1200x630 (OG image size)...")
  await page.setViewportSize({ width: 1200, height: 630 })
  await page.waitForTimeout(500) // Wait for reflow

  const screenshot3Path = join(outputDir, "og-image-1200x630.png")
  await page.screenshot({ path: screenshot3Path, fullPage: false })
  console.log(`✓ Saved: ${screenshot3Path}\n`)

  // Step 4: GitHub social preview size 1280x640
  console.log("Step 4: Resizing to 1280x640 (GitHub social preview)...")
  await page.setViewportSize({ width: 1280, height: 640 })
  await page.waitForTimeout(500) // Wait for reflow

  const screenshot4Path = join(outputDir, "github-social-1280x640.png")
  await page.screenshot({ path: screenshot4Path, fullPage: false })
  console.log(`✓ Saved: ${screenshot4Path}\n`)

  await browser.close()

  console.log("All screenshots captured successfully!")
  console.log("\nScreenshot paths:")
  console.log(`1. ${screenshot1Path}`)
  console.log(`2. ${screenshot2Path}`)
  console.log(`3. ${screenshot3Path}`)
  console.log(`4. ${screenshot4Path}`)

  return {
    initial: screenshot1Path,
    results: screenshot2Path,
    ogImage: screenshot3Path,
    githubSocial: screenshot4Path,
  }
}

captureScreenshots().catch(console.error)
