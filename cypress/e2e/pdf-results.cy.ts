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

  it('keeps focused pagination visible after a keyboard page change in a short workspace', () => {
    cy.viewport(320, 240)
    cy.visit('/')
    selectPdf('large')
    completed()
    navigate('Next page').focus()
    cy.press(Cypress.Keyboard.Keys.SPACE)
    cy.get(navigation).contains('Page 2 of 100').should('be.visible')
    navigate('Next page').should(($button) => {
      const button = $button[0]
      const viewport = button.closest('main')!.getBoundingClientRect()
      const bounds = button.getBoundingClientRect()
      expect(button.ownerDocument.activeElement).to.equal(button)
      expect(bounds.top).to.be.at.least(viewport.top)
      expect(bounds.bottom).to.be.at.most(viewport.bottom)
    })
  })

  it('keeps mobile pagination above the page actions when the workspace scrolls', () => {
    cy.viewport(390, 320)
    cy.visit('/')
    selectPdf('longMulti')
    completed()
    cy.get(navigation).then(($navigation) => {
      const nav = $navigation[0]
      const workspace = nav.closest('main')!
      const bounds = nav.getBoundingClientRect()
      cy.wrap(workspace).scrollTo(
        0,
        workspace.scrollTop +
          bounds.top -
          workspace.getBoundingClientRect().top +
          bounds.height / 2,
      )
    })
    cy.get(navigation).should(($navigation) => {
      const bounds = $navigation[0].getBoundingClientRect()
      const copyPage = $navigation[0].ownerDocument.querySelector(
        'button[aria-label="Copy page 1"]',
      )!
      expect(bounds.bottom).to.be.at.most(copyPage.getBoundingClientRect().top)
    })
  })

  it('keeps three-digit summary counts inside their columns on a narrow landscape viewport', () => {
    cy.viewport(768, 520)
    cy.visit('/')
    selectPdf('large')
    completed()
    cy.contains('dt', 'Embedded text')
      .next('dd')
      .should(($count) => {
        const count = $count[0]
        expect(count.textContent).to.equal('100')
        expect(count.getBoundingClientRect().right).to.be.at.most(
          count.parentElement!.getBoundingClientRect().right,
        )
      })
  })

  for (const { width, height, scrollArea } of [
    { width: 1280, height: 720, scrollArea: '[aria-label="Extracted text"]' },
    { width: 390, height: 640, scrollArea: 'main' },
  ]) {
    it(`keeps the header and footer in view with long results at ${width} px`, () => {
      cy.viewport(width, height)
      cy.visit('/')
      selectPdf('longText')
      completed()
      cy.get('[aria-label="Extracted text"]').should(
        'contain.text',
        'End of page.',
      )

      cy.get(scrollArea).scrollTo('bottom')
      cy.get(scrollArea).should(($area) => {
        expect($area[0].scrollTop).to.be.greaterThan(0)
      })
      cy.document().should((document) => {
        const header = document.querySelector('header')!
        const footer = document.querySelector('footer')!
        expect(header.getBoundingClientRect().top).to.equal(0)
        expect(footer.getBoundingClientRect().bottom).to.equal(height)
        expect(document.scrollingElement?.scrollTop).to.equal(0)
      })
    })
  }
})
