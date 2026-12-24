// Renders scenes.mjs to web/src/assets/scenes/*.webp (needs playwright-core and Chrome; not an app dependency).
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core')

const OUT = path.join(__dirname, '../../../web/src/assets/scenes')
;(async () => {
  const { SCENES, sceneSvg } = await import('./scenes.mjs')
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] })
  const page = await browser.newPage()
  fs.mkdirSync(OUT, { recursive: true })
  for (const id of Object.keys(SCENES)) {
    const url = await page.evaluate(async (svg) => {
      const img = new Image()
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
      await img.decode()
      const c = document.createElement('canvas')
      c.width = c.height = 900
      c.getContext('2d').drawImage(img, 0, 0)
      return c.toDataURL('image/webp', 0.82)
    }, sceneSvg(id))
    fs.writeFileSync(path.join(OUT, `${id}.webp`), Buffer.from(url.split(',')[1], 'base64'))
  }
  await browser.close()
})()
