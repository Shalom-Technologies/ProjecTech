import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { exclude: ['old/**', '**/node_modules/**'], testTimeout: 20000 },
})
