# ContractHero

A privacy-first PDF text extractor with selective OCR fallback for scanned documents. Extract, navigate, copy, and download text from PDFs directly in your browser.

[![CI](https://github.com/faizanbardai/ContractHero/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/faizanbardai/ContractHero/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**[Try the live application](https://contracthero.vercel.app/)**

![ContractHero's document workspace showing extracted text and page-level extraction indicators](docs/images/extraction-results.png)

## Overview

PDF documents often contain a mixture of selectable text, scanned pages, and images. Copying their contents manually can be time-consuming, while uploading potentially sensitive documents to a remote extraction service introduces privacy concerns.

ContractHero uses PDF.js to read embedded text and Tesseract.js to recognize printed text on pages that need OCR. Document processing happens in the browser, without sending the selected PDF, rendered pages, or extracted text to an extraction backend.

## Features

- Select a PDF through the file picker or drag and drop.
- Validate file type, signature, size, and page count before processing.
- Extract embedded text directly with PDF.js.
- Fall back to OCR selectively, on individual pages.
- Support text-based, scanned, and mixed-document PDFs.
- View processing progress, cancel operations, and recover from errors.
- Inspect page-level extraction methods, results, and available OCR confidence estimates.
- Navigate large documents with pagination and a responsive split-pane workspace.
- Copy individual pages or the complete document, or download a UTF-8 TXT file.
- Retain successfully extracted text when individual pages fail.

## Screenshots

### PDF Upload

Select or drag and drop a PDF to begin browser-based document processing.

![ContractHero PDF upload interface](docs/images/upload-desktop.png)

### Mobile Workspace

Browse extracted text, navigate pages, and access clipboard and export
actions through a responsive mobile interface.

<!-- markdownlint-disable-next-line MD033 -->
<img src="docs/images/mobile-workspace.png" alt="ContractHero mobile workspace" width="320" />

## How it works

```mermaid
flowchart TD
    subgraph Browser["Browser"]
        A["Select PDF"] --> B["Validate file"]
        B -->|Valid| C["Process next page"]
        B -->|Invalid| E["Show validation error"]
        C --> D["PDF.js: embedded text"]
        D --> F{"Readable, visible text?"}
        F -->|Yes| G["Preserve embedded text"]
        F -->|No or unreadable| H["Render page and run OCR"]
        G --> I["Store page result"]
        H --> I
        I --> J{"More pages?"}
        J -->|Yes| C
        J -->|No| K["Paginated results"]
        K --> L["Copy or download TXT"]
    end
    V["Vercel: application and packaged assets"] -.-> Browser
```

The extraction strategy prioritizes existing text and initializes the OCR worker only when a page requires it. Processing is sequential, preserving page order while limiting memory usage. Results retain the original page numbers and extraction metadata.

For the implementation details, trade-offs, resource limits, and cancellation lifecycle, see [Architecture](docs/architecture.md).

## Technology stack

| Area                                   | Technologies                                      |
| -------------------------------------- | ------------------------------------------------- |
| Application                            | Next.js 16 (App Router), React 19, TypeScript     |
| Styling                                | Tailwind CSS 4, Lucide React                      |
| Embedded text extraction               | PDF.js                                            |
| OCR                                    | Tesseract.js, WebAssembly, English language model |
| Quality tooling                        | ESLint, Prettier, Knip                            |
| Unit, integration, and component tests | Vitest, React Testing Library, jsdom              |
| Browser E2E tests                      | Cypress, Google Chrome                            |
| CI/CD                                  | GitHub Actions, Vercel                            |

See [package.json](package.json) for the exact dependency versions.

## Getting started

### Prerequisites

- Node.js 26.x, matching the CI environment.
- npm and Git.
- Google Chrome for Cypress browser tests.

### Local development

```sh
git clone https://github.com/faizanbardai/ContractHero.git
cd ContractHero
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The development and production build configuration prepares the PDF.js and OCR assets automatically. No separate OCR service, API key, or document-storage backend is needed.

### Production build

```sh
npm run build
npm start
```

### Available commands

| Command                  | Purpose                                             |
| ------------------------ | --------------------------------------------------- |
| `npm run dev`            | Start the development server                        |
| `npm run build`          | Create the production build                         |
| `npm start`              | Start the production server                         |
| `npm run check`          | Run Knip, ESLint, formatting, and TypeScript checks |
| `npm run fix`            | Apply lint and formatting fixes, then run Knip      |
| `npm run lint`           | Check code quality                                  |
| `npm run prettier:check` | Check formatting                                    |
| `npm run typecheck`      | Type-check the application and Cypress code         |
| `npm test`               | Run unit, integration, and component tests          |
| `npm run test:watch`     | Run tests in watch mode                             |
| `npm run test:coverage`  | Generate a coverage report                          |
| `npm run test:e2e`       | Run Cypress headlessly in Chrome                    |
| `npm run test:e2e:open`  | Open interactive Cypress tests                      |

## Project structure

```text
src/
├── app/                 # Next.js routes and application layout
├── components/          # Shared UI components and hooks
├── constants/           # PDF validation limits and OCR configuration
├── features/pdf/        # PDF workspace and feature-specific UI
├── helpers/             # PDF/OCR processing and supporting utilities
└── types/               # Shared domain types
test/                    # Shared test setup and synthetic fixtures
cypress/                 # Browser E2E tests
public/                  # Static assets; generated PDF.js and OCR assets
.github/workflows/       # Continuous integration
docs/                    # Architecture and testing documentation
```

## Privacy and limitations

ContractHero deliberately avoids a server-side document-processing pipeline. Its OCR language model, worker, and matching engine assets are served by the application itself; those asset requests are not document uploads.

Validation and rendering limits protect browser resources. The current configuration supports PDFs up to **10 MiB** and **200 pages**, and the bundled OCR model recognizes printed English. Password-protected PDFs require an unlocked copy.

OCR quality depends on the source image, resolution, and language. Text extraction does not reconstruct tables or guarantee the original reading order of complex layouts. A page that already contains readable embedded text does not receive additional OCR for scanned regions in that same page.

The privacy regression tests cover selected workflows, not a comprehensive security or regulatory audit. See [Architecture](docs/architecture.md) for precise data boundaries and limits.

## Testing and quality

The project uses unit and integration tests for processing logic, component tests for user-facing states and controls, and Cypress for real browser workflows, including actual OCR recognition and TXT downloads.

Coverage snapshot documented at main commit [`cf81417`](https://github.com/faizanbardai/ContractHero/commit/cf81417dc4b6adee74fe107af2c4f7efdc8b543a) (19 December 2026):

| Statements | Branches | Functions |  Lines |
| ---------: | -------: | --------: | -----: |
|     94.65% |   89.27% |    96.87% | 96.73% |

This is a recorded snapshot, not a live coverage badge. Run `npm run test:coverage` to reproduce the current report.

GitHub Actions runs two independent jobs for pushes and pull requests targeting `main`:

- **Code Quality & Build:** ESLint, Prettier, Knip, TypeScript, Vitest, and production build.
- **E2E Tests:** a separate production build and Cypress browser suite, with failure artifacts.

See [Testing](docs/testing.md) for test organization, commands, fixture strategy, detailed coverage, and CI diagnostics.

## License

ContractHero is licensed under the [MIT License](LICENSE). Third-party dependencies and bundled assets retain their respective licenses.
