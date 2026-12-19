import {
  completed,
  downloadText,
  navigate,
  navigation,
  page,
  selectPdf,
  stubClipboard,
} from '../support/pdf'

describe('PDF results and controls', () => {
  it('copies page and document text and downloads the entire international document from page two', () => {
    const first = 'Café München\nCrème brûlée'
    const second = 'Mañana en Zürich'
    const documentText = `--- Page 1 ---\n\n${first}\n\n--- Page 2 ---\n\n${second}`
    cy.visit('/', { onBeforeLoad: stubClipboard })
    selectPdf('international', 'international.PDF')
    completed()
    navigate('Next page').click()
    page(2, second)
    cy.get('button[aria-label="Copy page 2"]').click()
    cy.get('@clipboard').should('have.been.calledOnceWithExactly', second)
    cy.contains('[role="status"]', 'Copied to clipboard.').should('be.visible')
    cy.contains('button', /^Copy all$/).click()
    cy.get('@clipboard')
      .should('have.been.calledTwice')
      .its('secondCall.args.0')
      .should('equal', documentText)
    downloadText('international.txt').should('equal', documentText)
  })

  it('navigates a 100-page PDF, validates jumps, and resets after replacement', () => {
    cy.visit('/')
    selectPdf('large')
    completed()
    page(1, /^Ledger entry 1$/)
    navigate('First page').should('be.disabled')
    navigate('Previous page').should('be.disabled')
    navigate('Next page').click()
    page(2, /^Ledger entry 2$/)
    navigate('Previous page').click()
    page(1, /^Ledger entry 1$/)
    navigate('Last page').click()
    page(100, /^Ledger entry 100$/)
    navigate('Last page').should('be.disabled')
    navigate('Next page').should('be.disabled')
    cy.get(navigation).find('input').clear()
    cy.get(navigation).find('input').type('101{enter}')
    cy.get(navigation).find('input:invalid').should('have.value', '101')
    page(100, /^Ledger entry 100$/)
    cy.get(navigation).find('input').clear()
    cy.get(navigation).find('input').type('57{enter}')
    page(57, /^Ledger entry 57$/)
    navigate('First page').click()
    page(1, /^Ledger entry 1$/)
    navigate('Next page').click()
    page(2, /^Ledger entry 2$/)
    cy.contains('button', /^Replace$/).should('be.visible')
    selectPdf('multi')
    completed()
    page(1, 'First line')
    cy.get(navigation).contains('Page 1 of 2').should('be.visible')
  })

  for (const { name, width, height, sideBySide } of [
    { name: 'desktop', width: 1280, height: 900, sideBySide: true },
    { name: 'portrait tablet', width: 820, height: 1180, sideBySide: false },
    { name: 'mobile', width: 390, height: 844, sideBySide: false },
  ]) {
    it(`keeps upload, processing controls, and pagination usable on ${name}`, () => {
      cy.viewport(width, height)
      cy.visit('/')
      cy.contains('button', /^Browse files$/)
        .should('be.visible')
        .and('be.enabled')
      selectPdf('multi')
      completed()
      cy.contains('button', /^Replace$/)
        .should('be.visible')
        .and('be.enabled')
      navigate('Next page').click()
      page(2, /^7$/)
      cy.get('main').should(($main) => {
        const upload = $main.find('[role="group"]')[0].getBoundingClientRect()
        const results = $main
          .find('h2')
          .filter((_, heading) => heading.textContent === 'Extraction results')
          .closest('section')[0]
          .getBoundingClientRect()
        if (sideBySide) {
          expect(results.left).to.be.greaterThan(upload.right)
        } else {
          expect(results.top).to.be.greaterThan(upload.bottom)
        }
        const root = $main[0].ownerDocument.documentElement
        expect(root.scrollWidth, 'document scroll width').to.be.at.most(
          root.clientWidth,
        )
      })
    })
  }
})
