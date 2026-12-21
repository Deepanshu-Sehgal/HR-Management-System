const { defineConfig } = require("cypress");

module.exports = defineConfig({
  e2e: {
    baseUrl: "http://127.0.0.1:8765",
    specPattern: "testing/*.cy.js",
    supportFile: false,
  },
});
