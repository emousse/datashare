/// <reference types="cypress" />

export {}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /** Crée un compte par l'API et ouvre une session (JWT dans le navigateur). */
      signUpAndLogIn(email: string, password?: string): Chainable<void>
      /** Champ de formulaire trouvé par le texte exact de son libellé (comme un utilisateur). */
      findField(label: string): Chainable<JQuery<HTMLElement>>
    }
  }
}

/** Adresse email unique pour chaque exécution (les tests sont indépendants). */
export const uniqueEmail = (prefix: string) => `${prefix}-${Date.now()}@datashare.test`

export const PASSWORD = 'motdepasse123'

Cypress.Commands.add('findField', (label: string) =>
  cy
    .contains('label', new RegExp(`^${Cypress._.escapeRegExp(label)}$`))
    .invoke('attr', 'for')
    .then((id) => cy.get(`#${CSS.escape(id as string)}`)),
)

Cypress.Commands.add('signUpAndLogIn', (email: string, password = PASSWORD) => {
  cy.request('POST', '/api/auth/register', { email, password })
  cy.request('POST', '/api/auth/login', { email, password }).then(({ body }) => {
    window.localStorage.setItem('datashare.token', (body as { accessToken: string }).accessToken)
  })
})
