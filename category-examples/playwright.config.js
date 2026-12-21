const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./testing",
  testMatch: "register.spec.js",
  use: {
    baseURL: "http://127.0.0.1:8765",
    channel: process.env.BROWSER_CHANNEL || "chrome",
  },
  webServer: {
    command: "python -m uvicorn app:app --host 127.0.0.1 --port 8765",
    url: "http://127.0.0.1:8765/health",
    reuseExistingServer: false,
  },
});
