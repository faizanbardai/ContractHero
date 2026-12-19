import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'cypress'
import { browserPdfs } from './test/fixtures/browser-pdfs'

export default defineConfig({
  downloadsFolder: 'cypress/downloads',
  video: Boolean(process.env.CI),
  viewportWidth: 1280,
  viewportHeight: 900,
  e2e: {
    baseUrl: 'http://127.0.0.1:3000',
    supportFile: false,
    setupNodeEvents(on, config) {
      on('task', {
        pdfFixture(name: keyof typeof browserPdfs) {
          return Buffer.from(browserPdfs[name]()).toString('base64')
        },
        clearDownload(name: 'ocr.txt' | 'international.txt') {
          if (name !== 'ocr.txt' && name !== 'international.txt') {
            throw new Error(`Unexpected download name: ${name}`)
          }
          rmSync(join(config.downloadsFolder, name), { force: true })
          return null
        },
      })
    },
  },
})
