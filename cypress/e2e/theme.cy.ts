describe('Color theme', () => {
  const control = 'button[title="Change color theme"]'

  it('switches to the opposite of System on the first press and remembers the override', () => {
    cy.visit('/')
    cy.get(control).find('[data-theme-indicator="system"]').should('be.visible')
    cy.get('html').should('have.css', 'color-scheme', 'light dark')
    cy.get('body')
      .invoke('css', 'background-color')
      .as('systemBackground', { type: 'static' })

    cy.window().then((win) => {
      const prefersDark = win.matchMedia('(prefers-color-scheme: dark)').matches
      const systemTheme = prefersDark ? 'dark' : 'light'
      const oppositeTheme = prefersDark ? 'light' : 'dark'

      cy.get(control).click()
      cy.get('html').should('have.css', 'color-scheme', oppositeTheme)
      cy.get('body')
        .invoke('css', 'background-color')
        .then((background) => {
          cy.get('@systemBackground').should('not.equal', background)
          cy.reload()
          cy.get(control)
            .find(`[data-theme-indicator="${oppositeTheme}"]`)
            .should('be.visible')
          cy.get('body').should('have.css', 'background-color', background)
        })

      cy.get(control).click()
      cy.get('html').should('have.css', 'color-scheme', systemTheme)
    })

    cy.get(control).focus()
    cy.press(Cypress.Keyboard.Keys.SPACE)
    cy.get('html').should('have.css', 'color-scheme', 'light dark')
    cy.reload()
    cy.get(control).find('[data-theme-indicator="system"]').should('be.visible')
  })
})
