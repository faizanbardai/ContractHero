export const OCR_CONFIG = {
  assetPath: '/ocr',
  languages: ['eng'],
  targetDpi: 200,
  maxCanvasDimension: 4096,
  maxCanvasPixels: 8_000_000,
  maxSourceImagePixels: 40_000_000,
  jobTimeoutMs: 60_000,
} as const
