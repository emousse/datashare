import { PASSWORD, uniqueEmail } from '../support/e2e'

// Scénario critique 1 — US03 + US04 : création de compte, déconnexion, reconnexion.
describe('Compte utilisateur', () => {
  it('crée un compte, se déconnecte puis se reconnecte', () => {
    const email = uniqueEmail('compte')

    cy.visit('/')
    cy.contains('a', 'Se connecter').click()
    cy.contains('a', 'Créer un compte').click()

    cy.findField('Email').type(email)
    cy.findField('Mot de passe').type(PASSWORD)
    cy.findField('Vérification du mot de passe').type(PASSWORD)
    cy.contains('button', 'Créer mon compte').click()

    // Connecté automatiquement : arrivée dans l'espace personnel.
    cy.location('pathname').should('eq', '/mon-espace')
    cy.contains('h1', 'Mes fichiers')
    cy.contains('Aucun fichier actif pour le moment.')

    cy.contains('button', 'Déconnexion').click()
    cy.location('pathname').should('eq', '/')
    cy.contains('a', 'Se connecter').click()

    // Mauvais mot de passe : message de l'API.
    cy.findField('Email').type(email)
    cy.findField('Mot de passe').type('mauvais-mdp')
    cy.contains('button', 'Connexion').click()
    cy.get('[role="alert"]').should('contain', 'Email ou mot de passe incorrect.')

    cy.findField('Mot de passe').clear().type(PASSWORD)
    cy.contains('button', 'Connexion').click()
    cy.location('pathname').should('eq', '/mon-espace')
  })
})
