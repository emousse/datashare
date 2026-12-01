import { defineConfig } from 'cypress'

// Tests E2E navigateur : front (npm run dev) + API isolée (backend : npm run start:e2e).
export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:5173',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    supportFile: 'cypress/support/e2e.ts',
    downloadsFolder: 'cypress/downloads',
    video: false,
    screenshotOnRunFailure: true,
  },
})
