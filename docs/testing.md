# Testing and quality assurance

[Back to the README](../README.md)

ContractHero uses a layered testing strategy. Vitest verifies utilities, processing behaviour, and component interactions; Cypress verifies browser-dependent workflows with real PDF and OCR processing. Each layer checks a different responsibility rather than repeating every scenario.

## Running tests

Use Node.js 26.x to match CI, then install pinned dependencies:

```sh
npm ci
```

### Vitest

| Command                 | Description                                             |
| ----------------------- | ------------------------------------------------------- |
| `npm test`              | Execute the unit, integration, and component suite once |
| `npm run test:watch`    | Watch for changes and rerun affected tests              |
| `npm run test:coverage` | Generate V8 code coverage and a terminal summary        |

Open `coverage/index.html` for the detailed HTML report.

### Cypress

Install Google Chrome and start a production build in one terminal:

```sh
npm run build
npm start -- --hostname 127.0.0.1
```

In a second terminal:

```sh
npm run test:e2e
```

For interactive browser testing:

```sh
npm run test:e2e:open
```

To run the OCR workflow alone:

```sh
npm run test:e2e -- --spec cypress/e2e/pdf-ocr.cy.ts
```

Both Cypress commands use Chrome, and the production server supplies the local PDF.js and OCR assets.

## Testing layers

| Layer       | Responsibility                                                                                                      | Technique                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Unit        | Validation rules, utilities, serialization, statistics, and error mapping                                           | Deterministic inputs and controlled dependencies                                              |
| Integration | Real PDF parsing and text extraction, OCR orchestration, cancellation, and cleanup                                  | Synthetic PDF files, real in-process PDF.js integration, controlled OCR and canvas boundaries |
| Component   | Upload and result controls, focus, accessible announcements, navigation, and lifecycle-dependent UI                 | React Testing Library, user-event, mocked processing states, jsdom                            |
| E2E         | Actual browser interactions, real OCR, TXT downloads, responsive behaviour, recovery, and privacy regression checks | Cypress against a production-built app with synthetic fixtures                                |

### Unit and integration tests

The PDF integration suite uses small synthetic PDFs, exercising the real PDF.js parser and text streams with an in-process worker. Tesseract responses are controlled in these tests and canvas encoding is stubbed so success, failure, cancellation, and resource cleanup can be reproduced without downloading a model or relying on OCR timing.

Unit and integration tests should not make external network requests. Prefer deterministic fixtures and test observable behaviour instead of exposing internal implementation details.

### Component tests

React Testing Library exercises the rendered controls, focus behaviour, status announcements, and visible results in jsdom. Processing states and page results are supplied through controlled dependencies.

This allows realistic testing of empty states, partial failures, cancellation, and user interactions without starting the OCR engine. Browser layout geometry and scrolling behaviour are not established by jsdom; use Cypress for those checks.

### Browser E2E tests

The browser suite uses the production application and the actual PDF/OCR assets. The OCR fixture includes a checked-in raster with predictable printed text. Tests verify recognizable phrases and the availability of confidence estimates, not an exact engine confidence score or recognition time.

Important distinctions:

- Clipboard tests observe the value passed to `navigator.clipboard.writeText` and the user feedback. They do not verify operating-system clipboard permission behaviour.
- Export tests read the actual files downloaded to `cypress/downloads/`.
- Progress and recovery tests control the first OCR worker asset response to expose a deterministic processing state. Vitest covers the underlying cancellation and cleanup logic.
- The mixed document privacy check evaluates browser HTTP requests against a same-origin asset allowlist and checks browser storage after extraction. This is regression protection for the tested workflow, rather than a comprehensive privacy audit.

## Test organization and conventions

- Co-locate tests with source files under `src/`: use `.test.ts` for TypeScript and `.test.tsx` for React components.
- Import Vitest APIs explicitly and use the application's `@/` import alias.
- The shared `test/setup.ts` registers Jest DOM matchers and cleans up rendered components between tests.
- Keep reusable synthetic files in `test/fixtures/`.
- Organize browser specs by workflow under `cypress/e2e/`.
- Prefer accessible roles, names, and visible text when finding UI controls.
- Use Testing Library User Event for component interactions.
- Wait for observable states rather than adding arbitrary sleeps.
- Keep test cases independent and reset controlled dependencies.
- Never commit confidential or real customer documents as test fixtures.

Reference [vitest.config.mts](../vitest.config.mts) and [cypress.config.ts](../cypress.config.ts) for the test runner configurations.

## Coverage snapshot

The following values were recorded in the existing README at main commit [`cf81417`](https://github.com/faizanbardai/ContractHero/commit/cf81417dc4b6adee74fe107af2c4f7efdc8b543a), dated 19 December 2026. They are a documented snapshot, not a fresh test execution for this documentation.

| Scope                                  | Statements | Branches | Functions |  Lines |
| -------------------------------------- | ---------: | -------: | --------: | -----: |
| PDF processing helpers (`src/helpers`) |       100% |   99.21% |      100% |   100% |
| Processing lifecycle hook              |     95.91% |   88.57% |      100% |   100% |
| Extraction statistics                  |       100% |     100% |      100% |   100% |
| Shared UI and hooks (`src/components`) |     91.42% |   84.37% |    97.50% | 96.64% |
| PDF feature components                 |     88.32% |   84.82% |    96.77% |    92% |
| All application source                 |     94.65% |   89.27% |    96.87% | 96.73% |

The coverage report includes application source under `src/`, including source files not exercised by tests. Existing exclusions cover tests, fixtures, declarations, configuration, and generated files. Mandatory minimum coverage thresholds were deferred in the documented configuration; the report should be used to prioritize behaviour and failure-path gaps, not to manufacture assertions solely to reach a percentage.

The previously documented remaining helper branch handles an empty buffer in the chunk-boundary check, which runs when accumulated text reaches the chunk threshold.

Regenerate the current values with `npm run test:coverage`.

## Continuous integration

The [CI workflow](../.github/workflows/ci.yml) runs on pushes to `main` and pull requests targeting `main`, using Ubuntu runners and Node.js 26.x. New runs cancel superseded runs for the same workflow and Git ref.

```mermaid
flowchart TD
    A["Push or pull request targeting main"] --> B["Code Quality & Build"]
    A --> C["E2E Tests"]
    B --> D["Install dependencies without Cypress binary"]
    D --> E["ESLint, Prettier, Knip, TypeScript"]
    E --> F["Vitest suite"]
    F --> G["Production build"]
    C --> H["Install dependencies including Cypress"]
    H --> I["Production build"]
    I --> J["Start app and run Chrome Cypress tests"]
    J -->|Failure| K["Upload screenshots and videos"]
```

- **Code Quality & Build** has a 15-minute timeout. It skips Cypress binary installation because this job does not run browser tests.
- **E2E Tests** has a 20-minute timeout and a separate production build. Cypress waits for the production server at `http://127.0.0.1:3000`.
- The `cypress-failure-artifacts` artifact contains available screenshots and recorded videos on a failing run, with seven-day retention.

The independent jobs run in parallel. Although both verify a production build, independence simplifies retries and prevents E2E tests from waiting on the other job. The repository's branch protection or rulesets determine which checks must pass before merging; the CI configuration itself does not establish that enforcement.

## Quality tooling

`npm run check` combines unused-code analysis (Knip), ESLint, Prettier verification, and TypeScript checking. The type-check command also covers the Cypress TypeScript configuration.

Use the [GitHub Actions run history](https://github.com/faizanbardai/ContractHero/actions) to inspect current CI results and download failure artifacts.
