# ContractHero

A privacy-first, browser-based PDF text extractor with intelligent OCR fallback for scanned documents. Built with Next.js and TypeScript, keeping your documents entirely on your device.

## PDF extraction and OCR

PDF.js reads each page in order. A page goes through OCR when its text layer has no visible characters or cannot be read. ContractHero starts one Tesseract.js worker on the first eligible page and reuses it sequentially for the rest of the document. Scanned pages take longer to process, especially the first OCR page because it loads the engine and language model. The page results record the extraction method and status, along with Tesseract's estimated confidence when it returns text. That score does not guarantee accuracy.

The OCR settings live in `src/constants/ocr.ts`. The initial model recognizes printed English. To add a language, bundle its model in `next.config.ts` and add its code to the configuration. Rendering targets 200 DPI and scales down to fit a 4,096-pixel edge and an 8-million-pixel canvas. PDF.js rejects source images above 40 million pixels before decoding. Higher resolutions can improve small-text recognition at the cost of more processing time and memory. Large pages may lose some detail as they scale down.

Development and production builds copy the pinned Tesseract.js worker, its matching WebAssembly assets, and the English model into `public/ocr`. The browser fetches these assets from the app's origin. The PDF, page images, and recognized text stay in browser memory during processing, and the worker is terminated when processing finishes or is cancelled. When upgrading Tesseract.js, verify the worker protocol in `src/helpers/ocr-session.ts` along with the packaged assets.

Each OCR worker job has a 60-second timeout. If a job times out, ContractHero terminates the worker and continues reading embedded text on later pages. The results show which pages failed, even when every page failed. Successfully extracted text remains available to copy or download.

## Testing

Use Node.js 26 to match GitHub Actions. Install dependencies with `npm ci`.

| Command                 | What it does                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `npm test`              | Runs all unit and component tests once. Exits with a non-zero status if any test fails.                |
| `npm run test:watch`    | Watches for changes and reruns affected tests.                                                         |
| `npm run test:coverage` | Runs tests once and prints a coverage summary. Open `coverage/index.html` for the file-by-file report. |

Place tests next to their source files under `src/`. Use `.test.ts` for TypeScript tests and `.test.tsx` for React component tests. Import Vitest APIs explicitly and use the same `@/` alias as application code. Vitest runs tests in jsdom and loads `test/setup.ts` to register Jest DOM matchers and clean up rendered components after each test. Keep reusable fixtures in `test/fixtures/`.

Query components by accessible roles and names, use Testing Library User Event for interactions, and assert on observable behavior. Keep each test independent and deterministic, and use local fixture data for any inputs that would normally come from the network.

GitHub Actions runs `npm test` in the Code Quality & Build job. Coverage includes application source under `src/`, including files the tests do not exercise. Coverage thresholds are deferred while the suite grows.

The initial suite covered 4.45% of statements, 2.49% of branches, 4.68% of functions, and 4.40% of lines.
