import { uniqueEmail } from '../support/e2e'

// Scénario critique 3 — US05 + US06 : historique puis suppression confirmée.
describe('Historique et suppression', () => {
  it('retrouve le fichier envoyé puis le supprime définitivement', () => {
    cy.signUpAndLogIn(uniqueEmail('historique'))
    cy.visit('/')
    cy.get('input[type="file"]').selectFile(
      { contents: Cypress.Buffer.from('à supprimer'), fileName: 'notes.txt' },
      { force: true },
    )
    cy.contains('button', 'Téléverser').click()
    // Alias « statique » : garde la valeur lue maintenant (un alias de requête
    // serait réévalué plus tard, sur une autre page où le lien n'existe plus).
    cy.contains('a', '/download/').invoke('attr', 'href').as('link', { type: 'static' })

    cy.contains('a', 'Mon espace').click()

    cy.contains('li', 'notes.txt').within(() => {
      cy.contains('Expire dans 7 jours')
      cy.contains('a', 'Accéder')
    })

    // Confirmation obligatoire (window.confirm) : on vérifie le texte puis on accepte.
    cy.on('window:confirm', (text) => {
      expect(text).to.contain('« notes.txt »')
      expect(text).to.contain('irréversible')
      return true
    })
    cy.contains('li', 'notes.txt').contains('button', 'Supprimer').click()

    cy.contains('« notes.txt » a été supprimé.')
    cy.contains('li', 'notes.txt').should('not.exist')

    // Le lien ne fonctionne plus.
    cy.get<string>('@link').then((link) => {
      cy.visit(new URL(link).pathname)
      cy.get('[role="alert"]').should('contain', "Ce lien de téléchargement n'existe pas.")
    })
  })
})
