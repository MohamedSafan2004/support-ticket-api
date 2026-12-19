import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      NODE_ENV: "test",
      // tests never open a database connection, so this URL only has to be valid
      DATABASE_URL: "postgresql://test:test@localhost:5434/support_tickets_test",
      JWT_SECRET: "test-secret-that-is-at-least-32-characters",
      CACHE_ENABLED: "false",
    },
  },
});
