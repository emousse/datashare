import { uniqueEmail } from '../support/e2e'

const FILE_NAME = 'rapport-été.txt'
const FILE_CONTENT = 'Rapport trimestriel DataShare'

// Scénario critique 2 — US01 + US02 : envoi d'un fichier protégé puis
// téléchargement par un destinataire sans compte.
describe('Partage d’un fichier', () => {
  it('envoie un fichier protégé et le télécharge via son lien', () => {
    cy.signUpAndLogIn(uniqueEmail('partage'))
    cy.visit('/')

    cy.get('input[type="file"]').selectFile(
      { contents: Cypress.Buffer.from(FILE_CONTENT), fileName: FILE_NAME },
      { force: true },
    )
    cy.contains('h1', 'Ajouter un fichier')
    cy.contains(FILE_NAME)
    cy.findField('Mot de passe').type('secret123')
    cy.findField('Expiration').select('3 jours')
    cy.contains('button', 'Téléverser').click()

    cy.contains('Félicitations, ton fichier sera conservé chez nous pendant 3 jours !')
    cy.contains('a', '/download/')
      .invoke('attr', 'href')
      .then((link) => {
        // Le destinataire n'a pas de compte : on efface la session.
        cy.clearLocalStorage()
        cy.visit(new URL(link as string).pathname)
      })

    cy.contains('h1', 'Télécharger un fichier')
    cy.contains(FILE_NAME)
    cy.contains('Ce fichier expirera dans 3 jours.')
    cy.contains('button', 'Télécharger').should('be.disabled')

    cy.findField('Mot de passe').type('faux-mdp')
    cy.contains('button', 'Télécharger').click()
    cy.contains('Mot de passe incorrect.')

    cy.findField('Mot de passe').clear().type('secret123')
    cy.contains('button', 'Télécharger').click()
    cy.readFile(`cypress/downloads/${FILE_NAME}`).should('eq', FILE_CONTENT)
  })

  it('refuse un type de fichier interdit avant l’envoi', () => {
    cy.signUpAndLogIn(uniqueEmail('interdit'))
    cy.visit('/')

    cy.get('input[type="file"]').selectFile(
      { contents: Cypress.Buffer.from('MZ'), fileName: 'installeur.exe' },
      { force: true },
    )
    cy.get('[role="alert"]').should('contain', 'Ce type de fichier n’est pas autorisé.')
    cy.contains('button', 'Téléverser').should('be.disabled')
  })
})
