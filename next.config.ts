import { cp, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { NextConfig } from 'next'
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
} from 'next/constants'
import { OCR_CONFIG } from './src/constants/ocr'

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default async function configureNext(
  phase: string,
): Promise<NextConfig> {
  // Stage PDF.js and OCR assets in public for same-origin loading.
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD) {
    const projectRoot = process.cwd()
    const require = createRequire(join(projectRoot, 'package.json'))
    const publicRoot = join(projectRoot, 'public')
    const pdfjsRoot = dirname(require.resolve('pdfjs-dist/package.json'))
    const tesseractRoot = dirname(require.resolve('tesseract.js/package.json'))
    // Resolve from Tesseract's package so the staged core matches its worker.
    const coreRoot = dirname(
      createRequire(join(tesseractRoot, 'package.json')).resolve(
        'tesseract.js-core/package.json',
      ),
    )
    const languageModel =
      require.resolve('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz')
    const ocrRoot = join(publicRoot, OCR_CONFIG.assetPath)
    const workerAssets = ['worker.min.js', 'worker.min.js.LICENSE.txt']
    const coreAssets = [
      'tesseract-core-lstm.wasm.js',
      'tesseract-core-simd-lstm.wasm.js',
      'tesseract-core-relaxedsimd-lstm.wasm.js',
      'LICENSE',
    ]

    await Promise.all([
      mkdir(join(ocrRoot, 'core'), { recursive: true }),
      mkdir(join(ocrRoot, 'lang'), { recursive: true }),
    ])
    await Promise.all([
      ...['cmaps', 'iccs', 'standard_fonts', 'wasm'].map((directory) =>
        cp(join(pdfjsRoot, directory), join(publicRoot, 'pdfjs', directory), {
          recursive: true,
        }),
      ),
      ...workerAssets.map((file) =>
        cp(join(tesseractRoot, 'dist', file), join(ocrRoot, file)),
      ),
      ...coreAssets.map((file) =>
        cp(join(coreRoot, file), join(ocrRoot, 'core', file)),
      ),
      cp(languageModel, join(ocrRoot, 'lang', 'eng.traineddata.gz')),
    ])
  }

  return nextConfig
}
