import {
  completed,
  holdOcrWorker,
  navigate,
  page,
  selectPdf,
  singlePage,
} from '../support/pdf'

describe('PDF processing recovery', () => {
  let releaseWorker: (() => void) | undefined

  beforeEach(() => {
    releaseWorker = holdOcrWorker()
    cy.visit('/')
    selectPdf('mixed')
    cy.get('progress[aria-label="OCR initialization on page 2"]', {
      timeout: 15_000,
    }).should('be.visible')
  })

  afterEach(() => {
    releaseWorker?.()
    releaseWorker = undefined
  })

  it('cancels active OCR and retries the same document successfully', () => {
    cy.contains('button', /^Cancel$/).click()
    cy.contains('[role="status"]', 'PDF processing cancelled.').should(
      'be.visible',
    )
    cy.contains('h2', /^Extraction results$/).should('not.exist')
    cy.then(() => {
      releaseWorker?.()
    })
    cy.contains('button', /^Retry$/).click()
    completed()
    page(1, 'EMBEDDED QUARTZ LEDGER', 'Embedded text')
    navigate('Next page').click()
    page(2, /ORCHID HARBOR/i, 'OCR')
  })

  it('replaces an active document and keeps the replacement results', () => {
    cy.contains('button', /^Replace$/).should('be.visible')
    selectPdf('single', 'replacement.pdf')
    cy.then(() => {
      releaseWorker?.()
    })
    completed()
    cy.contains('summary', /^replacement\.pdf$/).should('be.visible')
    singlePage('First line')
    cy.contains('EMBEDDED QUARTZ LEDGER').should('not.exist')
    cy.contains('· 4 pages').should('not.exist')
  })
})
