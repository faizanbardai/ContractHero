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
| `npm test`              | Runs the Vitest suite once. Exits with a non-zero status if any test fails.                            |
| `npm run test:watch`    | Watches for changes and reruns affected tests.                                                         |
| `npm run test:coverage` | Runs tests once and prints a coverage summary. Open `coverage/index.html` for the file-by-file report. |

Place tests next to their source files under `src/`. Use `.test.ts` for TypeScript tests and `.test.tsx` for React component tests. Import Vitest APIs explicitly and use the same `@/` alias as application code. Vitest runs tests in jsdom and loads `test/setup.ts` to register Jest DOM matchers and clean up rendered components after each test. Keep reusable fixtures in `test/fixtures/`.

Query components by accessible roles and names, use Testing Library User Event for interactions, and assert on observable behavior. Keep each test independent and deterministic, and use local fixture data for any inputs that would normally come from the network.

The PDF integration tests use small synthetic files and the real PDF.js parser and text streams with an in-process worker. The suite supplies controlled Tesseract worker responses and stubs canvas encoding for OCR tests. Test runs use local fixtures and require no network access or model downloads.

The PDF component tests supply processing states and results through mocks and exercise the rendered controls, focus, and status announcements in jsdom. Browser-dependent layout and scroll geometry are outside component coverage. Cypress covers responsive layout and browser workflows.

GitHub Actions runs `npm test` in the Code Quality & Build job. The V8 coverage report includes application source under `src/`, including files the tests do not exercise. The existing exclusions cover tests, fixtures, declarations, configuration, and generated files. Coverage thresholds are deferred while the suite grows.

| Scope                                  | Statements | Branches | Functions |  Lines |
| -------------------------------------- | ---------: | -------: | --------: | -----: |
| PDF processing helpers (`src/helpers`) |       100% |   99.21% |      100% |   100% |
| Processing lifecycle hook              |     95.91% |   88.57% |      100% |   100% |
| Extraction statistics                  |       100% |     100% |      100% |   100% |
| Shared UI and hooks (`src/components`) |     91.42% |   84.37% |    97.50% | 96.64% |
| PDF feature components                 |     88.32% |   84.82% |    96.77% |    92% |
| All application source                 |     94.65% |   89.27% |    96.87% | 96.73% |

The remaining helper branch handles an empty buffer in the chunk-boundary check, which currently runs only when buffered text reaches the chunk threshold.

### Cypress browser tests

Install dependencies with `npm ci` and use Google Chrome. Start a production server in one terminal.

```sh
npm run build
npm start -- --hostname 127.0.0.1
```

In another terminal, run `npm run test:e2e` for headless tests or `npm run test:e2e:open` for interactive mode. To run one workflow, use `npm run test:e2e -- --spec cypress/e2e/pdf-ocr.cy.ts`. The app serves the bundled PDF and OCR assets from the production server during browser tests.

Organize browser tests by workflow in `cypress/e2e/*.cy.ts`. Prefer visible text and accessible labels when selecting controls. Use the synthetic document fixtures under `test/fixtures/` and wait for observable states instead of fixed delays. The OCR fixture is a checked-in raster of two printed lines. The tests look for recognizable words and verify that the UI reports an OCR confidence estimate. The confidence value may vary.

Cypress checks what the app passes to `navigator.clipboard.writeText` and verifies user feedback. Operating-system clipboard permissions are outside the test. TXT tests read the actual browser downloads from `cypress/downloads/`. The progress and recovery tests hold the first OCR worker asset response so the UI stays in an observable processing state. Vitest covers the underlying cancellation and cleanup lifecycle.

The mixed-document test checks browser HTTP requests against a same-origin asset allowlist and checks browser storage after extraction. These checks cover the tested flow and provide regression protection for document privacy.

The **E2E Tests** job runs independently of **Code Quality & Build** and builds its own production app. On failure, check the `cypress-failure-artifacts` workflow artifact for screenshots and recorded videos. After repeated passing runs, add **E2E Tests** to the required status checks in the repository's branch protection or ruleset.
