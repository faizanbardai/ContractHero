# Architecture and technical decisions

[Back to the README](../README.md)

## Design goals

ContractHero extracts useful text from PDFs without requiring a document-upload service. The design prioritizes privacy, selective recognition, predictable processing, accessible results, and manageable browser resource consumption.

The application uses Next.js for its application shell and React for the workspace. PDF and OCR processing are performed client-side.

## Processing pipeline

```mermaid
flowchart TD
    A["Selected File"] --> B["Cheap input checks"]
    B --> C["PDF.js document parsing and page-count validation"]
    C --> D["Sequential page processing"]
    D --> E["Attempt embedded text extraction"]
    E --> F{"Usable visible text?"}
    F -->|Yes| G["Store embedded text"]
    F -->|No or unreadable| H["Prepare OCR worker on demand"]
    H --> I["Render page within canvas limits"]
    I --> J["Recognize printed English text"]
    J --> K["Store OCR result, status, and available confidence"]
    G --> L["Structured page results"]
    K --> L
    L --> M{"Remaining pages?"}
    M -->|Yes| D
    M -->|No| N["Complete, partial, or failed result"]
    N --> O["Release processing resources"]
    N --> P["Results, statistics, pagination, export"]
```

### Validation

The rules in [src/constants/pdf.ts](../src/constants/pdf.ts) centralize accepted extension, MIME type, signature, file size, and page count. PDF.js parses the document so malformed or unreadable files and documents requiring a password can be surfaced as structured errors.

File extension, MIME type, signature, and successful parsing are useful validation signals, not proof that arbitrary input is safe.

### Embedded text extraction and OCR fallback

Pages are processed in document order. When PDF.js cannot read visible embedded characters, the page becomes eligible for OCR. This avoids starting OCR for ordinary text-based documents, including legitimate pages containing only a title or a short phrase.

The first eligible page triggers OCR initialization. A single worker is reused sequentially for the session, rather than starting an engine for every page. Rendering and recognition are bounded by explicit resource settings.

Each page-level result records its original number, text, method, and outcome; recognized text may have a Tesseract confidence estimate. Extraction statistics are derived from the results.

No-text pages and failed pages are distinct outcomes. Individual page failures do not erase successfully extracted text from other pages.

### Processing lifecycle

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Validating
    Validating --> Extracting
    Validating --> Failed
    Validating --> Cancelled
    Extracting --> Completed
    Extracting --> PartiallyCompleted
    Extracting --> Failed
    Extracting --> Cancelled
    Failed --> Validating: Retry
    Cancelled --> Validating: Retry
    Completed --> Idle: Remove document
    PartiallyCompleted --> Idle: Remove document
    Failed --> Idle: Remove document
    Cancelled --> Idle: Remove document
```

This is a conceptual view of the primary lifecycle, not an exhaustive diagram of every state transition on file replacement.

The processing lifecycle controls progress, cancellation, retry, and cleanup. Page completion contributes to overall progress; recognition progress for the active OCR page is a separate signal. Cancellation must stop additional work and prevent outdated operations from updating the active document.

After an OCR job exceeds its timeout, ContractHero terminates the worker and continues attempting embedded text extraction on subsequent pages. Successful partial results remain available for review and export.

## Resource limits and configuration

The values below reflect the current constants on main.

| Setting                          | Configured value          |
| -------------------------------- | ------------------------- |
| PDF extension                    | `.pdf`                    |
| Expected MIME type               | `application/pdf`         |
| PDF signature                    | `%PDF-`                   |
| Maximum PDF size                 | 10 MiB (10,485,760 bytes) |
| Maximum page count               | 200                       |
| OCR language                     | English (`eng`)           |
| Target rendering resolution      | 200 DPI                   |
| Maximum canvas edge              | 4,096 pixels              |
| Maximum canvas area              | 8 million pixels          |
| Maximum PDF.js source-image area | 40 million pixels         |
| OCR job timeout                  | 60 seconds                |

PDF limits and messages are in [src/constants/pdf.ts](../src/constants/pdf.ts). OCR settings are in [src/constants/ocr.ts](../src/constants/ocr.ts).

An input file's compressed size does not reliably predict decoded image or canvas memory. Large PDF pages are scaled to remain within the canvas bounds, and the resolution trade-off can reduce recognition quality for very small text.

## Asset packaging and privacy boundary

[next.config.ts](../next.config.ts) prepares vendor assets during development-server setup and production builds:

- PDF.js character maps, ICC profiles, standard fonts, and WebAssembly assets under `public/pdfjs`.
- The Tesseract.js worker and its accompanying license notice.
- Matching Tesseract core variants and license under `public/ocr/core`.
- The bundled English model under `public/ocr/lang`.

The application loads the packaged assets from its own origin. Network activity for initial application resources and these assets is expected; it is not equivalent to uploading user data.

During processing, the selected PDF, temporary page images, and recognized text are handled in browser memory. The application does not require a remote extraction API, account, or document database. Clipboard and export actions intentionally transfer selected content to the user's local clipboard or a downloaded file.

The OCR worker is released on completion, failure, or cancellation. When upgrading Tesseract.js, review the packaged worker/core compatibility and the worker protocol in [src/helpers/ocr-session.ts](../src/helpers/ocr-session.ts). To add a language, bundle its matching model in the build configuration and update the language configuration.

The Cypress privacy regression checks demonstrate expected network and browser-storage behaviour for tested workflows. They do not prove that every possible document, browser configuration, or future dependency behaves identically; they are not a formal security audit or compliance certification.

## Key architectural trade-offs

| Decision                   | Rationale                                                                             | Trade-off                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Browser-side processing    | Avoid sending document contents to an extraction backend                              | Processing speed and memory depend on the user's device                                            |
| PDF.js first               | Reuse available text instead of unnecessarily performing recognition                  | Embedded text may have imperfect reading order or character mappings                               |
| Selective per-page OCR     | Support scanned and text-based pages in the same document                             | The fallback does not identify individual scanned regions in a page that already has readable text |
| Lazy worker initialization | Avoid OCR startup costs for ordinary PDFs                                             | The first OCR page incurs initialization and model-loading latency                                 |
| One sequential worker      | Control resource consumption, preserve deterministic page order, and simplify cleanup | Lower throughput than parallel recognition on capable devices                                      |
| Configurable canvas limits | Bound memory and image decoding costs                                                 | Scaling large or fine-print pages can reduce recognition accuracy                                  |
| Structured page results    | Support statistics, diagnostics, page navigation, and consistent export               | The application retains the document-level extraction result in memory                             |
| Paginated results          | Keep long documents navigable without rendering every result page simultaneously      | Reading across page boundaries requires navigation                                                 |

## Presentation and export

The feature-specific PDF workspace lives under `src/features/pdf`. Shared interface elements and hooks live under `src/components`, with processing and supporting logic under `src/helpers`.

The workspace changes from an initial upload screen to a compact document-oriented layout. It presents document statistics, extraction progress, status messages, and paginated text. Larger viewports use a split-pane workspace; smaller viewports prioritize the results in a single column.

The currently displayed page determines the copy-page action. Copy-all and TXT download use the complete extraction result independently of pagination. Keeping original page numbers preserves traceability even if pages produce no usable text or fail.

## Known limitations

- The bundled OCR model is intended for printed English, not handwriting or arbitrary languages.
- OCR latency and accuracy depend on the source and device. An engine confidence estimate is not a guarantee of correct text.
- The extraction pipeline does not reconstruct complex tables or reproduce original typesetting.
- The reading order of multi-column or otherwise complex layouts may be imperfect.
- A readable embedded text layer prevents page-wide OCR; image text on that same page may be omitted.
- Encrypted PDFs requiring a password must be unlocked before processing.
- Documents exceeding the configured limits are rejected, and resource-heavy pages may be scaled or fail.
- Browser memory, clipboard permissions, and local download behaviour vary between devices and browser environments.

For reproducible testing and the limits of automated verification, see [Testing](testing.md).
