import type { browserPdfs } from '../../test/fixtures/browser-pdfs'

export const fileInput = 'input[aria-label="Choose a PDF file"]'
export const dropZone =
  '[role="group"][aria-label="Choose a PDF file or drop it here"]'
export const navigation = 'nav[aria-label="Page navigation"]'

export function selectPdf(
  fixture: keyof typeof browserPdfs,
  fileName = `${fixture}.pdf`,
  action: 'select' | 'drag-drop' = 'select',
) {
  cy.task<string>('pdfFixture', fixture).then((base64) => {
    cy.get(action === 'select' ? fileInput : dropZone).selectFile(
      {
        contents: Cypress.Buffer.from(base64, 'base64'),
        fileName,
        mimeType: 'application/pdf',
      },
      { action, force: action === 'select' },
    )
  })
}

export function completed() {
  return cy
    .contains('[role="status"]', /^Extraction complete\.$/, { timeout: 90_000 })
    .should('have.class', 'sr-only')
}

export function summary(label: string, count: number) {
  cy.contains('h2', /^Extraction summary$/)
    .closest('section')
    .contains('dt', label)
    .should('be.visible')
    .next('dd')
    .should('have.text', String(count))
}

export function page(
  number: number,
  text: string | RegExp,
  method?: 'Embedded text' | 'OCR' | 'No text',
) {
  cy.contains('h3', new RegExp(`^Page ${number}$`)).should('be.visible')
  if (method) {
    cy.contains('h3', new RegExp(`^Page ${number}$`))
      .parent()
      .contains('span', method)
      .should('be.visible')
  }
  cy.contains('[role="region"]', text).should('be.visible')
}

export function singlePage(text: string | RegExp) {
  cy.contains('[role="region"][aria-label="Extracted text"]', text).should(
    'be.visible',
  )
}

export function navigate(label: string) {
  return cy.get(navigation).find(`button[aria-label="${label}"]`)
}

export function stubClipboard(win: Window) {
  cy.stub(win.navigator.clipboard, 'writeText').as('clipboard').resolves()
}

export function downloadText(name: 'ocr.txt' | 'international.txt') {
  cy.task('clearDownload', name)
  cy.contains('button', /^Download TXT$/).click()
  return cy.readFile(`${Cypress.config('downloadsFolder')}/${name}`, 'utf8', {
    timeout: 15_000,
  })
}

// Hold the real worker response so tests can act while OCR is initializing.
export function holdOcrWorker() {
  const { promise, resolve } = Promise.withResolvers<void>()
  cy.intercept(
    { method: 'GET', pathname: '/ocr/worker.min.js', times: 1 },
    (request) => {
      request.continue((response) => {
        // Keep this response out of the cache so later flows make a fresh request.
        response.headers['cache-control'] = 'no-store'
        return promise
      })
    },
  ).as('heldOcrWorker')
  return resolve
}
