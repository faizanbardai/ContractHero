import {
  completed,
  dropZone,
  fileInput,
  selectPdf,
  singlePage,
  summary,
} from '../support/pdf'

describe('PDF upload and validation', () => {
  it('reads embedded text from a valid file without starting OCR', () => {
    const ocrRequests: string[] = []
    cy.intercept('**/ocr/**', (request) => {
      ocrRequests.push(request.url)
    })
    cy.visit('/')
    cy.contains('button', /^Browse files$/).should('be.visible')
    selectPdf('single')
    completed()
    cy.get('[role="group"][aria-label^="Selected file:"]')
      .should('contain.text', 'single.pdf')
      .and('contain.text', '· 1 page')
    singlePage(/First line\s+Second line/)
    summary('Embedded text', 1)
    summary('OCR', 0)
    cy.then(() => expect(ocrRequests, 'OCR asset requests').to.be.empty)
  })

  it('accepts a PDF dropped onto the upload area and clears it on removal', () => {
    cy.visit('/')
    selectPdf('multi', 'dropped.pdf', 'drag-drop')
    completed()
    cy.contains('summary', /^dropped\.pdf$/).should('be.visible')
    cy.contains('· 2 pages').should('be.visible')
    cy.get('button[aria-label="Remove selected file"]').click()
    cy.get(dropZone).should('be.visible')
    cy.contains('h2', /^Extraction results$/).should('not.exist')
  })

  for (const [fixture, error] of [
    ['invalidSignature', 'This file does not have a valid PDF signature.'],
    ['corrupt', 'This PDF appears to be damaged.'],
    ['locked', 'Choose an unlocked copy of this PDF.'],
  ] as const) {
    it(`rejects the ${fixture} PDF`, () => {
      cy.visit('/')
      selectPdf(fixture)
      cy.contains('[role="status"]', error).should('be.visible')
      cy.contains('h2', /^Extraction results$/).should('not.exist')
    })
  }

  it('rejects a non-PDF file and recovers when the user replaces it', () => {
    cy.visit('/')
    cy.get(fileInput).selectFile(
      {
        contents: Cypress.Buffer.from('Synthetic plain text'),
        fileName: 'notes.txt',
        mimeType: 'text/plain',
      },
      { force: true },
    )
    cy.contains(
      '[role="status"]',
      'Choose a file with a .pdf extension.',
    ).should('be.visible')
    cy.contains('button', /^Replace$/).should('be.visible')
    selectPdf('single')
    completed()
    singlePage('First line')
    cy.contains(
      '[role="status"]',
      'Choose a file with a .pdf extension.',
    ).should('not.exist')
  })
})
