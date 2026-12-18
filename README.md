# ContractHero

A privacy-first, browser-based PDF text extractor with intelligent OCR fallback for scanned documents. Built with Next.js and TypeScript, keeping your documents entirely on your device.

## PDF extraction and OCR

PDF.js reads each page in order. A page goes through OCR when its text layer has no visible characters or cannot be read. ContractHero starts one Tesseract.js worker on the first eligible page and reuses it sequentially for the rest of the document. Scanned pages take longer to process, especially the first OCR page because it loads the engine and language model. The page results record the extraction method and status, along with Tesseract's estimated confidence when it returns text. That score does not guarantee accuracy.

The OCR settings live in `src/constants/ocr.ts`. The initial model recognizes printed English. To add a language, bundle its model in `next.config.ts` and add its code to the configuration. Rendering targets 200 DPI and scales down to fit a 4,096-pixel edge and an 8-million-pixel canvas. PDF.js rejects source images above 40 million pixels before decoding. Higher resolutions can improve small-text recognition at the cost of more processing time and memory. Large pages may lose some detail as they scale down.

Development and production builds copy the pinned Tesseract.js worker, its matching WebAssembly assets, and the English model into `public/ocr`. The browser fetches these assets from the app's origin. The PDF, page images, and recognized text stay in browser memory during processing, and the worker is terminated when processing finishes or is cancelled. When upgrading Tesseract.js, verify the worker protocol in `src/helpers/ocr-session.ts` along with the packaged assets.

Each OCR worker job has a 60-second timeout. If a job times out, ContractHero terminates the worker and continues reading embedded text on later pages. The results show which pages failed, even when every page failed. Successfully extracted text remains available to copy or download.
