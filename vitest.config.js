import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { exclude: ['old/**', 'e2e/**', '**/node_modules/**'], testTimeout: 20000 },
})
